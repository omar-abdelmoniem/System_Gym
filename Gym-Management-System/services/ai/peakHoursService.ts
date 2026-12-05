// ============================================================
// Peak Hours & 7-Day Attendance Forecast Service
// Aggregates check-ins by weekday & hour in Africa/Cairo timezone,
// identifies busiest/quietest slots, and forecasts the next 7 days
// using a 4-week same-weekday moving average.
// ============================================================
import Attendance from '../../models/Attendance';
import { getCairoNow, toCairoUtc } from '../../utils/businessDay';

const CAIRO_TZ = 'Africa/Cairo';

// MongoDB $dayOfWeek returns 1=Sunday .. 7=Saturday
const DAY_NAMES_AR: Record<number, string> = {
  1: 'الأحد',
  2: 'الإثنين',
  3: 'الثلاثاء',
  4: 'الأربعاء',
  5: 'الخميس',
  6: 'الجمعة',
  7: 'السبت',
};

// Display order starting Saturday (Arabic gym week)
const ORDERED_WEEKDAYS = [7, 1, 2, 3, 4, 5, 6];

function formatHourAr(hour24: number): string {
  const h = ((hour24 % 24) + 24) % 24;
  const period = h >= 12 ? 'م' : 'ص';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12} ${period}`;
}

function formatYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface PeakHoursSlot {
  dayOfWeek: number;
  dayName: string;
  hour: number;
  hourLabel: string;
  totalVisits: number;
  avgVisits: number;
}

export interface HourlySummaryItem {
  hour: number;
  hourLabel: string;
  totalVisits: number;
  avgVisitsPerDay: number;
}

export interface DailyForecastItem {
  date: string;
  dayName: string;
  predictedVisits: number;
  historicalSamples: number;
  method: string;
}

export interface PeakHoursResponse {
  period: {
    from: string;
    to: string;
    lookbackDays: number;
    totalAnalyzedVisits: number;
    operatingHours: { startHour: number; endHour: number };
  };
  hourlySummary: HourlySummaryItem[];
  heatmap: PeakHoursSlot[];
  busiestSlots: PeakHoursSlot[];
  quietestSlots: PeakHoursSlot[];
  forecast: DailyForecastItem[];
}

export async function getPeakHoursAnalysis(options?: {
  days?: number;
  shiftFilter?: Record<string, unknown>;
}): Promise<PeakHoursResponse> {
  const lookbackDays = Math.min(Math.max(Number(options?.days) || 60, 14), 180);
  const cairoNow = getCairoNow();

  const endLocal = new Date(
    cairoNow.getFullYear(),
    cairoNow.getMonth(),
    cairoNow.getDate(),
    23,
    59,
    59,
    999
  );
  const startLocal = new Date(
    cairoNow.getFullYear(),
    cairoNow.getMonth(),
    cairoNow.getDate() - lookbackDays + 1,
    0,
    0,
    0,
    0
  );

  const startUtc = toCairoUtc(startLocal);
  const endUtc = toCairoUtc(endLocal);

  // For moving-average forecast: examine last 28 completed days (4 full weeks)
  const forecastBaseStartLocal = new Date(
    cairoNow.getFullYear(),
    cairoNow.getMonth(),
    cairoNow.getDate() - 28,
    0,
    0,
    0,
    0
  );
  const forecastBaseEndLocal = new Date(
    cairoNow.getFullYear(),
    cairoNow.getMonth(),
    cairoNow.getDate() - 1,
    23,
    59,
    59,
    999
  );
  const forecastStartUtc = toCairoUtc(forecastBaseStartLocal);
  const forecastEndUtc = toCairoUtc(forecastBaseEndLocal);

  const baseMatch = options?.shiftFilter && Object.keys(options.shiftFilter).length > 0
    ? { ...options.shiftFilter }
    : {};

  const [slotAgg, dailyHistoryAgg] = await Promise.all([
    Attendance.aggregate([
      { $match: { ...baseMatch, checkInTime: { $gte: startUtc, $lte: endUtc } } },
      {
        $group: {
          _id: {
            dayOfWeek: { $dayOfWeek: { date: '$checkInTime', timezone: CAIRO_TZ } },
            hour: { $hour: { date: '$checkInTime', timezone: CAIRO_TZ } },
          },
          totalVisits: { $sum: 1 },
        },
      },
    ]),
    Attendance.aggregate([
      { $match: { ...baseMatch, checkInTime: { $gte: forecastStartUtc, $lte: forecastEndUtc } } },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%d', date: '$checkInTime', timezone: CAIRO_TZ } },
            dayOfWeek: { $dayOfWeek: { date: '$checkInTime', timezone: CAIRO_TZ } },
          },
          visits: { $sum: 1 },
        },
      },
    ]),
  ]);

  // Map raw slot counts
  const slotCountMap = new Map<string, number>();
  const hourTotals = new Array<number>(24).fill(0);
  let totalAnalyzedVisits = 0;

  for (const row of slotAgg) {
    const dow: number = row._id.dayOfWeek;
    const hr: number = row._id.hour;
    const count: number = row.totalVisits || 0;
    slotCountMap.set(`${dow}-${hr}`, count);
    hourTotals[hr] += count;
    totalAnalyzedVisits += count;
  }

  // Determine gym operating window dynamically from actual activity (default 8 AM - 11 PM)
  const activeHours = hourTotals
    .map((count, hr) => ({ hr, count }))
    .filter((x) => x.count > 0)
    .map((x) => x.hr);
  const minActiveHour = activeHours.length > 0 ? Math.min(...activeHours) : 9;
  const maxActiveHour = activeHours.length > 0 ? Math.max(...activeHours) : 23;
  const startHour = activeHours.length > 0 ? Math.min(9, minActiveHour) : 8;
  const endHour = activeHours.length > 0 ? Math.max(23, maxActiveHour) : 23;

  const weeksInWindow = Math.max(1, lookbackDays / 7);

  // Build hourly summary across operating window
  const hourlySummary: HourlySummaryItem[] = [];
  for (let h = startHour; h <= endHour; h++) {
    hourlySummary.push({
      hour: h,
      hourLabel: formatHourAr(h),
      totalVisits: hourTotals[h],
      avgVisitsPerDay: Number((hourTotals[h] / lookbackDays).toFixed(1)),
    });
  }

  // Build full weekday x operating-hour grid
  const heatmap: PeakHoursSlot[] = [];
  for (const dow of ORDERED_WEEKDAYS) {
    for (let h = startHour; h <= endHour; h++) {
      const totalVisits = slotCountMap.get(`${dow}-${h}`) || 0;
      heatmap.push({
        dayOfWeek: dow,
        dayName: DAY_NAMES_AR[dow],
        hour: h,
        hourLabel: formatHourAr(h),
        totalVisits,
        avgVisits: Number((totalVisits / weeksInWindow).toFixed(1)),
      });
    }
  }

  // Busiest slots (strictly > 0 visits)
  const nonZeroSlots = heatmap.filter((s) => s.totalVisits > 0);
  const busiestSlots = [...nonZeroSlots]
    .sort((a, b) => b.totalVisits - a.totalVisits)
    .slice(0, 5);

  // Quietest slots within observed operating hours [minActiveHour .. maxActiveHour]
  const operatingPool = activeHours.length > 0
    ? heatmap.filter((s) => s.hour >= minActiveHour && s.hour <= maxActiveHour)
    : heatmap;

  const quietestSlots = [...operatingPool]
    .sort((a, b) => a.totalVisits - b.totalVisits)
    .slice(0, 5);

  // Build 7-day forecast using 4-week same-weekday moving average
  const weekdaySamples = new Map<number, number[]>();
  for (let i = 1; i <= 28; i++) {
    const d = new Date(
      cairoNow.getFullYear(),
      cairoNow.getMonth(),
      cairoNow.getDate() - i
    );
    const ymd = formatYmd(d);
    // JS getDay(): 0=Sun..6=Sat -> MongoDB $dayOfWeek: 1=Sun..7=Sat
    const mongoDow = d.getDay() + 1;
    const found = dailyHistoryAgg.find((r) => r._id.date === ymd);
    const list = weekdaySamples.get(mongoDow) || [];
    list.push(found ? found.visits : 0);
    weekdaySamples.set(mongoDow, list);
  }

  const forecast: DailyForecastItem[] = [];
  for (let offset = 1; offset <= 7; offset++) {
    const targetDate = new Date(
      cairoNow.getFullYear(),
      cairoNow.getMonth(),
      cairoNow.getDate() + offset
    );
    const mongoDow = targetDate.getDay() + 1;
    const samples = weekdaySamples.get(mongoDow) || [0];
    const sum = samples.reduce((acc, v) => acc + v, 0);
    const avg = Math.round(sum / samples.length);

    forecast.push({
      date: formatYmd(targetDate),
      dayName: DAY_NAMES_AR[mongoDow],
      predictedVisits: avg,
      historicalSamples: samples.length,
      method: 'متوسط متحرك لآخر 4 أسابيع',
    });
  }

  return {
    period: {
      from: formatYmd(startLocal),
      to: formatYmd(endLocal),
      lookbackDays,
      totalAnalyzedVisits,
      operatingHours: { startHour, endHour },
    },
    hourlySummary,
    heatmap,
    busiestSlots,
    quietestSlots,
    forecast,
  };
}
