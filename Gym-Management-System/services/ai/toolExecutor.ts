// ============================================================
// Tool Executor — runs validated read-only Mongoose aggregations
// Every tool validates all parameters before touching MongoDB.
// ============================================================
import Sale from '../../models/Sale';
import Attendance from '../../models/Attendance';
import Member from '../../models/Member';
import Subscription from '../../models/Subscription';
import '../../models/SubscriptionPlan';
import Transaction from '../../models/Transaction';
import { getCairoNow, toCairoUtc } from '../../utils/businessDay';

const MAX_DATE_RANGE_DAYS = 366;
const CAIRO_TZ = 'Africa/Cairo';

// ── Date validation helpers ───────────────────────────────────
function parseStrictYmd(raw: unknown, fieldName: string): { year: number; month: number; day: number; str: string } {
  if (typeof raw !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    throw new Error(`${fieldName} يجب أن يكون بصيغة YYYY-MM-DD`);
  }
  const str = raw.trim();
  const [y, m, d] = str.split('-').map(Number);
  const utcCheck = new Date(Date.UTC(y, m - 1, d));
  // Guard against calendar rollover like 2026-02-31
  if (
    utcCheck.getUTCFullYear() !== y ||
    utcCheck.getUTCMonth() !== m - 1 ||
    utcCheck.getUTCDate() !== d
  ) {
    throw new Error(`${fieldName} تاريخ غير صالح (${str})`);
  }
  return { year: y, month: m, day: d, str };
}

function parseCairoRange(fromRaw: unknown, toRaw: unknown, prefix = ''): {
  fromStr: string;
  toStr: string;
  startUtc: Date;
  endUtc: Date;
} {
  const fromField = prefix ? `${prefix}_from` : 'from';
  const toField = prefix ? `${prefix}_to` : 'to';
  const f = parseStrictYmd(fromRaw, fromField);
  const t = parseStrictYmd(toRaw, toField);

  const startUtc = toCairoUtc(new Date(f.year, f.month - 1, f.day, 0, 0, 0, 0));
  const endUtc = toCairoUtc(new Date(t.year, t.month - 1, t.day, 23, 59, 59, 999));

  if (startUtc > endUtc) {
    throw new Error(`${fromField} (${f.str}) لا يمكن أن يكون بعد ${toField} (${t.str})`);
  }
  const spanDays = (endUtc.getTime() - startUtc.getTime()) / (1000 * 60 * 60 * 24);
  if (spanDays > MAX_DATE_RANGE_DAYS) {
    throw new Error(`المدى الزمني لا يمكن أن يتجاوز ${MAX_DATE_RANGE_DAYS} يوماً`);
  }

  return { fromStr: f.str, toStr: t.str, startUtc, endUtc };
}

// ── 1. getSalesSummary ────────────────────────────────────────
export async function getSalesSummary(input: Record<string, unknown>) {
  const { fromStr, toStr, startUtc, endUtc } = parseCairoRange(input?.from, input?.to);
  const groupBy = String(input?.groupBy || 'day');

  if (!['day', 'week', 'month'].includes(groupBy)) {
    throw new Error('groupBy يجب أن يكون day أو week أو month');
  }

  const formatMap: Record<string, string> = {
    day: '%Y-%m-%d',
    week: '%Y-W%V',
    month: '%Y-%m',
  };

  const breakdown = await Sale.aggregate([
    { $match: { createdAt: { $gte: startUtc, $lte: endUtc } } },
    {
      $group: {
        _id: {
          $dateToString: {
            format: formatMap[groupBy],
            date: '$createdAt',
            timezone: CAIRO_TZ,
          },
        },
        totalRevenue: { $sum: '$total' },
        salesCount: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
    { $project: { _id: 0, period: '$_id', totalRevenue: 1, salesCount: 1 } },
  ]);

  const totals = breakdown.reduce(
    (acc, row) => ({
      totalRevenue: acc.totalRevenue + (row.totalRevenue || 0),
      totalOrders: acc.totalOrders + (row.salesCount || 0),
    }),
    { totalRevenue: 0, totalOrders: 0 }
  );

  return {
    groupBy,
    from: fromStr,
    to: toStr,
    currency: 'EGP',
    summary: totals,
    breakdown,
  };
}

// ── 2. getTopProducts ─────────────────────────────────────────
export async function getTopProducts(input: Record<string, unknown>) {
  const { fromStr, toStr, startUtc, endUtc } = parseCairoRange(input?.from, input?.to);
  const rawLimit = input?.limit !== undefined ? Number(input.limit) : 5;
  if (!Number.isFinite(rawLimit) || rawLimit < 1) {
    throw new Error('limit يجب أن يكون رقماً موجباً بين 1 و 20');
  }
  const limit = Math.min(Math.floor(rawLimit), 20);

  const products = await Sale.aggregate([
    { $match: { createdAt: { $gte: startUtc, $lte: endUtc } } },
    { $unwind: '$items' },
    {
      $group: {
        _id: '$items.name',
        totalQuantity: { $sum: '$items.quantity' },
        totalRevenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
        ordersCount: { $sum: 1 },
      },
    },
    { $sort: { totalQuantity: -1, totalRevenue: -1 } },
    { $limit: limit },
    {
      $project: {
        _id: 0,
        productName: '$_id',
        totalQuantity: 1,
        totalRevenue: 1,
        ordersCount: 1,
      },
    },
  ]);

  return { from: fromStr, to: toStr, limit, currency: 'EGP', products };
}

// ── 3. getAttendanceStats ─────────────────────────────────────
export async function getAttendanceStats(input: Record<string, unknown>) {
  const { fromStr, toStr, startUtc, endUtc } = parseCairoRange(input?.from, input?.to);

  const [overall, byShift, byMethod] = await Promise.all([
    Attendance.aggregate([
      { $match: { checkInTime: { $gte: startUtc, $lte: endUtc } } },
      {
        $group: {
          _id: null,
          totalVisits: { $sum: 1 },
          uniqueMembers: { $addToSet: '$member' },
        },
      },
      {
        $project: {
          _id: 0,
          totalVisits: 1,
          uniqueMembers: { $size: '$uniqueMembers' },
        },
      },
    ]),
    Attendance.aggregate([
      { $match: { checkInTime: { $gte: startUtc, $lte: endUtc } } },
      { $group: { _id: '$shiftType', visits: { $sum: 1 } } },
      { $project: { _id: 0, shiftType: '$_id', visits: 1 } },
    ]),
    Attendance.aggregate([
      { $match: { checkInTime: { $gte: startUtc, $lte: endUtc } } },
      { $group: { _id: '$method', visits: { $sum: 1 } } },
      { $project: { _id: 0, method: '$_id', visits: 1 } },
    ]),
  ]);

  return {
    from: fromStr,
    to: toStr,
    overall: overall[0] || { totalVisits: 0, uniqueMembers: 0 },
    byShift,
    byMethod,
  };
}

// ── 4. getExpiringSubscriptions ───────────────────────────────
export async function getExpiringSubscriptions(input: Record<string, unknown>) {
  const rawDays = Number(input?.days);
  if (!Number.isFinite(rawDays) || rawDays < 0 || rawDays > 30) {
    throw new Error('days يجب أن يكون رقماً بين 0 و 30');
  }
  const days = Math.floor(rawDays);

  const now = new Date();
  let future: Date;
  if (days === 0) {
    const cairoNow = getCairoNow();
    future = toCairoUtc(
      new Date(cairoNow.getFullYear(), cairoNow.getMonth(), cairoNow.getDate(), 23, 59, 59, 999)
    );
  } else {
    future = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  }
  const query = {
    status: 'active',
    endDate: { $gte: now, $lte: future },
  };

  // Count ALL matching subscriptions separately so totalCount is never capped by preview limit
  const [totalCount, subs] = await Promise.all([
    Subscription.countDocuments(query),
    Subscription.find(query)
      .populate('member', 'name shiftType')
      .populate('plan', 'name')
      .sort({ endDate: 1 })
      .limit(30)
      .lean(),
  ]);

  return {
    days,
    totalCount,
    showingCount: subs.length,
    subscriptions: subs.map((s: any) => {
      const endDate = new Date(s.endDate);
      const daysLeft = Math.max(0, Math.ceil((endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)));
      return {
        memberName: s.member?.name || 'غير معروف',
        shiftType: s.member?.shiftType || 'unassigned',
        planName: s.plan?.name || 'باقة غير محددة',
        endDate: endDate.toISOString().split('T')[0],
        daysLeft,
      };
    }),
  };
}

// ── 5. getNewMembers ──────────────────────────────────────────
export async function getNewMembers(input: Record<string, unknown>) {
  const rawLimit = input?.limit !== undefined ? Number(input.limit) : 10;
  if (!Number.isFinite(rawLimit) || rawLimit < 1) {
    throw new Error('limit يجب أن يكون رقماً بين 1 و 20');
  }
  const limit = Math.min(Math.floor(rawLimit), 20);

  let fromStr: string | null = null;
  let toStr: string | null = null;
  const matchQuery: Record<string, unknown> = {
    active: { $ne: false },
  };

  if (input?.from !== undefined || input?.to !== undefined) {
    const cairoNow = getCairoNow();
    const todayStr = `${cairoNow.getFullYear()}-${String(cairoNow.getMonth() + 1).padStart(2, '0')}-${String(cairoNow.getDate()).padStart(2, '0')}`;
    const thirtyDaysAgo = new Date(cairoNow.getFullYear(), cairoNow.getMonth(), cairoNow.getDate() - 30);
    const defaultFromStr = `${thirtyDaysAgo.getFullYear()}-${String(thirtyDaysAgo.getMonth() + 1).padStart(2, '0')}-${String(thirtyDaysAgo.getDate()).padStart(2, '0')}`;
    const range = parseCairoRange(input?.from ?? defaultFromStr, input?.to ?? todayStr);
    fromStr = range.fromStr;
    toStr = range.toStr;
    matchQuery.createdAt = { $gte: range.startUtc, $lte: range.endUtc };
  }

  const [totalCount, byShift, byGender, recentMembers] = await Promise.all([
    Member.countDocuments(matchQuery),
    Member.aggregate([
      { $match: matchQuery },
      { $group: { _id: '$shiftType', count: { $sum: 1 } } },
      { $project: { _id: 0, shiftType: '$_id', count: 1 } },
    ]),
    Member.aggregate([
      { $match: matchQuery },
      { $group: { _id: '$gender', count: { $sum: 1 } } },
      { $project: { _id: 0, gender: '$_id', count: 1 } },
    ]),
    Member.find(matchQuery)
      .select('name shiftType gender createdAt')
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean(),
  ]);

  return {
    from: fromStr,
    to: toStr,
    newMembersCount: totalCount,
    byShift,
    byGender,
    recentMembers: recentMembers.map((m: any) => ({
      name: m.name,
      shiftType: m.shiftType || 'unassigned',
      gender: m.gender,
      joinedAt: m.createdAt ? new Date(m.createdAt).toISOString().split('T')[0] : null,
    })),
  };
}

// ── 6. getRevenueComparison ───────────────────────────────────
async function computePeriodFinancials(startUtc: Date, endUtc: Date) {
  // Mirrors reportController.ts: combines Transaction income + any unlinked Sale surplus
  const [txAgg, salesAgg] = await Promise.all([
    Transaction.aggregate([
      { $match: { date: { $gte: startUtc, $lte: endUtc } } },
      {
        $group: {
          _id: { type: '$type', category: '$category' },
          total: { $sum: '$amount' },
        },
      },
    ]),
    Sale.aggregate([
      { $match: { createdAt: { $gte: startUtc, $lte: endUtc } } },
      { $group: { _id: null, total: { $sum: '$total' }, orders: { $sum: 1 } } },
    ]),
  ]);

  let txIncome = 0;
  let storeTxIncome = 0;
  let subscriptionIncome = 0;
  let singleVisitIncome = 0;
  let totalExpenses = 0;

  for (const row of txAgg) {
    const type = row._id?.type;
    const category = row._id?.category;
    const val = row.total || 0;

    if (type === 'income') {
      txIncome += val;
      if (category === 'store' || category === 'sales') storeTxIncome += val;
      else if (category === 'subscription' || category === 'renewal') subscriptionIncome += val;
      else if (category === 'single_visit') singleVisitIncome += val;
    } else if (type === 'expense') {
      totalExpenses += val;
    }
  }

  const storeSalesTotal = salesAgg[0]?.total || 0;
  const totalRevenue = txIncome + Math.max(0, storeSalesTotal - storeTxIncome);
  const netProfit = totalRevenue - totalExpenses;

  return {
    totalRevenue,
    subscriptionIncome,
    storeSales: Math.max(storeSalesTotal, storeTxIncome),
    singleVisitIncome,
    totalExpenses,
    netProfit,
  };
}

export async function getRevenueComparison(input: Record<string, unknown>) {
  const periodA = parseCairoRange(input?.periodA_from, input?.periodA_to, 'periodA');
  const periodB = parseCairoRange(input?.periodB_from, input?.periodB_to, 'periodB');

  const [finA, finB] = await Promise.all([
    computePeriodFinancials(periodA.startUtc, periodA.endUtc),
    computePeriodFinancials(periodB.startUtc, periodB.endUtc),
  ]);

  const diff = finA.totalRevenue - finB.totalRevenue;
  const pct =
    finB.totalRevenue > 0
      ? Number(((diff / finB.totalRevenue) * 100).toFixed(1))
      : finA.totalRevenue > 0
      ? 100
      : 0;

  return {
    currency: 'EGP',
    periodA: { from: periodA.fromStr, to: periodA.toStr, ...finA },
    periodB: { from: periodB.fromStr, to: periodB.toStr, ...finB },
    difference: diff,
    changePercent: pct,
    trend: diff > 0 ? 'ارتفاع' : diff < 0 ? 'انخفاض' : 'ثابت',
  };
}

// ── Dispatcher ────────────────────────────────────────────────
export async function executeTool(name: string, input: Record<string, unknown>): Promise<unknown> {
  switch (name) {
    case 'getSalesSummary':
      return getSalesSummary(input);
    case 'getTopProducts':
      return getTopProducts(input);
    case 'getAttendanceStats':
      return getAttendanceStats(input);
    case 'getExpiringSubscriptions':
      return getExpiringSubscriptions(input);
    case 'getNewMembers':
      return getNewMembers(input);
    case 'getRevenueComparison':
      return getRevenueComparison(input);
    default:
      throw new Error(`أداة غير معروفة: ${name}`);
  }
}
