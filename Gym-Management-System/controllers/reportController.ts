import { Request, Response } from 'express';
import Sale from '../models/Sale';
import Member from '../models/Member';
import Subscription from '../models/Subscription';
import SubscriptionPlan from '../models/SubscriptionPlan';
import Attendance from '../models/Attendance';
import Expense from '../models/Expense';
import CoachSalary from '../models/CoachSalary';
import Transaction from '../models/Transaction';
import Payment from '../models/Payment';
import SingleVisit from '../models/SingleVisit';
import { getShiftFilter, AuthCashier } from '../middleware/auth';
import { getBusinessDayBounds, getCairoNow, toCairoUtc } from '../utils/businessDay';

const ARABIC_WEEK_DAYS = ['سبت', 'أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة'];
const ARABIC_MONTHS = [
  '', 'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

const buildDateRange = (from?: string, to?: string) => {
  const range: any = {};
  if (from) range.$gte = new Date(from);
  if (to) {
    const toDate = new Date(to);
    toDate.setHours(23, 59, 59, 999);
    range.$lte = toDate;
  }
  return range;
};

const cleanupOrphanedFinancials = async () => {
  try {
    const existingSubIds = await Subscription.distinct('_id');
    await Promise.all([
      Transaction.deleteMany({
        subscriptionId: { $exists: true, $ne: null, $nin: existingSubIds }
      }),
      Payment.deleteMany({
        subscription: { $exists: true, $ne: null, $nin: existingSubIds }
      })
    ]);
  } catch (err) {
    console.error('Failed to cleanup orphaned financials:', err);
  }
};

const formatHour12 = (h24: number) => {
  const normalized = ((h24 % 24) + 24) % 24;
  const suffix = normalized >= 12 ? 'م' : 'ص';
  const h12 = normalized % 12 === 0 ? 12 : normalized % 12;
  return `${h12} ${suffix}`;
};

const computeMonthlyDailyIncome = async (
  year: number,
  month: number,
  activeShift: string | null,
  shiftMemberIds: any[] | null,
  cashierId?: string
) => {
  const startLocal = new Date(year, month - 1, 1, 0, 0, 0, 0);
  const endLocal = new Date(year, month, 0, 23, 59, 59, 999);
  const startUtc = toCairoUtc(startLocal);
  const endUtc = toCairoUtc(endLocal);
  const daysInMonth = endLocal.getDate();

  const txMatch: any = { date: { $gte: startUtc, $lte: endUtc } };
  const saleMatch: any = { createdAt: { $gte: startUtc, $lte: endUtc } };

  if (shiftMemberIds) {
    txMatch.$or = [{ memberId: { $in: shiftMemberIds } }, { shiftType: activeShift }];
  }
  if (activeShift && (activeShift === 'GIRLS' || activeShift === 'BOYS')) {
    saleMatch.shiftType = activeShift;
  }
  if (cashierId) {
    txMatch.createdBy = cashierId;
    saleMatch.cashier = cashierId;
  }

  const [transactions, sales] = await Promise.all([
    Transaction.find(txMatch).select('type category amount date').lean(),
    Sale.find(saleMatch).select('total createdAt').lean(),
  ]);

  let totalIncome = 0;
  let runningCumulative = 0;
  const daily: { day: number; income: number; expense: number; cumulative: number }[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dayStartUtc = toCairoUtc(new Date(year, month - 1, d, 0, 0, 0, 0));
    const dayEndUtc = toCairoUtc(new Date(year, month - 1, d, 23, 59, 59, 999));

    const daySales = sales
      .filter((s: any) => s.createdAt >= dayStartUtc && s.createdAt <= dayEndUtc)
      .reduce((sum: number, s: any) => sum + (s.total || 0), 0);

    const dayStoreTx = transactions
      .filter((t: any) => t.type === 'income' && (t.category === 'store' || t.category === 'sales') && t.date >= dayStartUtc && t.date <= dayEndUtc)
      .reduce((sum: number, t: any) => sum + (t.amount || 0), 0);

    const dayInc =
      transactions
        .filter((t: any) => t.type === 'income' && t.date >= dayStartUtc && t.date <= dayEndUtc)
        .reduce((sum: number, t: any) => sum + (t.amount || 0), 0) +
      Math.max(0, daySales - dayStoreTx);

    const dayExp = transactions
      .filter((t: any) => t.type === 'expense' && t.date >= dayStartUtc && t.date <= dayEndUtc)
      .reduce((sum: number, t: any) => sum + (t.amount || 0), 0);

    totalIncome += dayInc;
    runningCumulative += dayInc;
    daily.push({ day: d, income: dayInc, expense: dayExp, cumulative: runningCumulative });
  }

  return { totalIncome, daily, daysInMonth, startUtc, endUtc };
};

export const getDashboard = async (req: Request, res: Response): Promise<any> => {
  try {
    const cashier: AuthCashier = (req as any).cashier;
    const { startUtc, endUtc } = getBusinessDayBounds();
    const cairoNow = getCairoNow();
    const currYear = cairoNow.getFullYear();
    const currMonth = cairoNow.getMonth() + 1;
    const prevMonth = currMonth === 1 ? 12 : currMonth - 1;
    const prevYear = currMonth === 1 ? currYear - 1 : currYear;

    const now = new Date();
    const soon7 = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const soon48h = new Date(now.getTime() + 48 * 60 * 60 * 1000);
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);

    const shiftFilter = getShiftFilter(cashier);
    const activeShift = cashier?.role === 'admin' ? null : (cashier?.shiftType || null);

    let memberIds: any[] | null = null;
    let memberFilter: any = {};
    if (Object.keys(shiftFilter).length > 0) {
      const shiftMembers = await Member.find({ ...shiftFilter }).select('_id');
      memberIds = shiftMembers.map(m => m._id);
      memberFilter = { member: { $in: memberIds } };
    }

    const visitShiftFilter = cashier?.role !== 'admin' && cashier?.shiftType ? { shiftType: cashier.shiftType } : {};

    const currMonthStartUtc = toCairoUtc(new Date(currYear, currMonth - 1, 1, 0, 0, 0, 0));
    const prevMonthStartUtc = toCairoUtc(new Date(prevYear, prevMonth - 1, 1, 0, 0, 0, 0));
    const prevMonthEndUtc = toCairoUtc(new Date(prevYear, prevMonth, 0, 23, 59, 59, 999));

    const [
      todaySales,
      totalMembers,
      newMembersCurrMonth,
      newMembersPrevMonth,
      activeSubscriptions,
      subsCurrMonth,
      subsPrevMonth,
      expiringSoon,
      expiringIn48h,
      todayAttendance,
      activeNowCount,
      todaySingleVisits,
      currMonthFinance,
      prevMonthFinance,
      recentMembersRaw,
      recentSubs,
      recentTx,
      recentAtt,
    ] = await Promise.all([
      Sale.find({ createdAt: { $gte: startUtc, $lte: endUtc }, ...(cashier?.role !== 'admin' && cashier?.id ? { cashier: cashier.id } : {}) }),
      Member.countDocuments({ active: { $ne: false }, ...shiftFilter }),
      Member.countDocuments({ active: { $ne: false }, ...shiftFilter, createdAt: { $gte: currMonthStartUtc } }),
      Member.countDocuments({ active: { $ne: false }, ...shiftFilter, createdAt: { $gte: prevMonthStartUtc, $lte: prevMonthEndUtc } }),
      Subscription.countDocuments({ status: 'active', endDate: { $gte: now }, ...memberFilter }),
      Subscription.countDocuments({ createdAt: { $gte: currMonthStartUtc }, ...memberFilter }),
      Subscription.countDocuments({ createdAt: { $gte: prevMonthStartUtc, $lte: prevMonthEndUtc }, ...memberFilter }),
      Subscription.countDocuments({ status: 'active', endDate: { $gte: now, $lte: soon7 }, ...memberFilter }),
      Subscription.countDocuments({ status: 'active', endDate: { $gte: now, $lte: soon48h }, ...memberFilter }),
      Attendance.countDocuments({ checkInTime: { $gte: startUtc, $lte: endUtc }, ...shiftFilter }),
      Attendance.countDocuments({
        checkInTime: { $gte: twoHoursAgo, $lte: now },
        checkOutTime: { $exists: false },
        ...shiftFilter,
      }),
      SingleVisit.find({ visitedAt: { $gte: startUtc, $lte: endUtc }, ...visitShiftFilter }),
      computeMonthlyDailyIncome(currYear, currMonth, activeShift, memberIds),
      computeMonthlyDailyIncome(prevYear, prevMonth, activeShift, memberIds),
      Member.find({ active: { $ne: false }, ...shiftFilter }).sort({ createdAt: -1 }).limit(5).lean(),
      Subscription.find(memberFilter).populate('member', 'name').populate('plan', 'name').sort({ createdAt: -1 }).limit(4).lean(),
      Transaction.find(memberIds ? { $or: [{ memberId: { $in: memberIds } }, { shiftType: activeShift }], type: 'income' } : { type: 'income' })
        .populate('memberId', 'name')
        .sort({ date: -1 })
        .limit(4)
        .lean(),
      Attendance.find(shiftFilter).populate('member', 'name').sort({ checkInTime: -1 }).limit(4).lean(),
    ]);

    const todayRevenue = todaySales.reduce((sum, s) => sum + s.total, 0);
    const todaySingleVisitsRevenue = todaySingleVisits.reduce((sum, v) => sum + (v.amount || 0), 0);

    const calcPct = (curr: number, prev: number) => {
      if (prev <= 0) return curr > 0 ? 100 : 0;
      return Number((((curr - prev) / prev) * 100).toFixed(1));
    };

    // Map recent members with their latest subscription
    const recentMemberIds = recentMembersRaw.map((m: any) => m._id);
    const memberSubs = await Subscription.find({ member: { $in: recentMemberIds } })
      .populate('plan', 'name')
      .sort({ endDate: -1 })
      .lean();

    const subByMember = new Map<string, any>();
    memberSubs.forEach((s: any) => {
      const mId = String(s.member);
      if (!subByMember.has(mId)) subByMember.set(mId, s);
    });

    const recentMembers = recentMembersRaw.map((m: any) => {
      const s = subByMember.get(String(m._id));
      const isSubActive = s && s.status === 'active' && new Date(s.endDate) >= now;
      return {
        _id: m._id,
        name: m.name,
        planName: s?.plan?.name || 'بدون باقة',
        joinedAt: m.createdAt,
        status: isSubActive ? 'نشط' : s?.status === 'frozen' ? 'مجمد' : s ? 'منتهي' : 'جديد',
        isActive: isSubActive,
      };
    });

    // Build combined recent activities feed sorted by timestamp desc
    const activities: { title: string; subtitle: string; timestamp: Date; accent: string }[] = [];
    recentSubs.forEach((s: any) => {
      activities.push({
        title: 'اشتراك جديد',
        subtitle: `${s.member?.name || 'عضو'} · ${s.plan?.name || 'باقة'}`,
        timestamp: new Date(s.createdAt),
        accent: '#818cf8',
      });
    });
    recentTx.forEach((t: any) => {
      activities.push({
        title: 'دفعة مستلمة',
        subtitle: `${(t.amount || 0).toLocaleString()} ج.م · ${t.paymentMethod === 'CARD' ? 'بطاقة' : 'نقدي'}${t.memberId?.name ? ` · ${t.memberId.name}` : ''}`,
        timestamp: new Date(t.date || t.createdAt),
        accent: '#00d4ff',
      });
    });
    recentAtt.forEach((a: any) => {
      activities.push({
        title: 'تسجيل حضور',
        subtitle: `${a.member?.name || 'عضو'} · ${a.method === 'QR' ? 'مسح QR' : 'يدوي'}`,
        timestamp: new Date(a.checkInTime || a.createdAt),
        accent: '#22c55e',
      });
    });

    activities.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

    // Build cumulative chart data up to current day (or full month)
    const todayDay = Math.max(cairoNow.getDate(), 1);
    const maxLen = currMonthFinance.daily.length;
    const cumulativeChart = currMonthFinance.daily.slice(0, Math.min(maxLen, todayDay)).map((d, idx) => ({
      day: d.day,
      label: `${String(d.day).padStart(2, '0')} ${ARABIC_MONTHS[currMonth]}`,
      currentCumulative: d.cumulative,
      prevCumulative: prevMonthFinance.daily[idx]?.cumulative ?? (prevMonthFinance.daily[prevMonthFinance.daily.length - 1]?.cumulative || 0),
    }));

    res.json({
      todayRevenue,
      todaySalesCount: todaySales.length,
      todaySingleVisitsCount: todaySingleVisits.length,
      todaySingleVisitsRevenue,
      totalMembers,
      membersGrowthPct: calcPct(newMembersCurrMonth, newMembersPrevMonth),
      activeSubscriptions,
      subsGrowthPct: calcPct(subsCurrMonth, subsPrevMonth),
      thisMonthRevenue: currMonthFinance.totalIncome,
      prevMonthRevenue: prevMonthFinance.totalIncome,
      revenueGrowthPct: calcPct(currMonthFinance.totalIncome, prevMonthFinance.totalIncome),
      expiringSoon,
      expiringIn48h,
      todayAttendance,
      activeNow: activeNowCount,
      currentMonthLabel: `${ARABIC_MONTHS[currMonth]} ${currYear}`,
      prevMonthLabel: `${ARABIC_MONTHS[prevMonth]} ${prevYear}`,
      cumulativeChart,
      recentMembers,
      recentActivities: activities.slice(0, 5),
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

export const getSalesReport = async (req: Request, res: Response): Promise<any> => {
  try {
    const { from, to } = req.query;
    const query: any = {};
    if (from || to) query.createdAt = buildDateRange(from as string, to as string);

    const sales = await Sale.find(query).populate('cashier', 'name');
    const totalRevenue = sales.reduce((sum, s) => sum + s.total, 0);

    const productCounts: Record<string, { qty: number; revenue: number }> = {};
    sales.forEach((sale) => {
      sale.items.forEach((item) => {
        if (!productCounts[item.name]) {
          productCounts[item.name] = { qty: 0, revenue: 0 };
        }
        productCounts[item.name].qty += item.quantity;
        productCounts[item.name].revenue += item.price * item.quantity;
      });
    });

    const topProducts = Object.entries(productCounts)
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 10);

    const paymentBreakdown = sales.reduce((acc: any, s) => {
      acc[s.paymentMethod] = (acc[s.paymentMethod] || 0) + s.total;
      return acc;
    }, {});

    res.json({
      totalRevenue,
      salesCount: sales.length,
      topProducts,
      paymentBreakdown,
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

export const getSubscriptionsReport = async (req: Request, res: Response): Promise<any> => {
  try {
    const { from, to } = req.query;
    const query: any = {};
    if (from || to) query.createdAt = buildDateRange(from as string, to as string);

    const subscriptions = await Subscription.find(query)
      .populate('member', 'name phone')
      .populate('plan', 'name price');

    const totalRevenue = subscriptions.reduce((sum, s) => sum + s.pricePaid, 0);

    const statusBreakdown = subscriptions.reduce((acc: any, s) => {
      acc[s.status] = (acc[s.status] || 0) + 1;
      return acc;
    }, {});

    res.json({
      totalRevenue,
      count: subscriptions.length,
      statusBreakdown,
      subscriptions,
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

export const getAttendanceReport = async (req: Request, res: Response): Promise<any> => {
  try {
    const { from, to } = req.query;
    const query: any = {};
    if (from || to) query.checkInTime = buildDateRange(from as string, to as string);

    const records = await Attendance.find(query).populate('member', 'name phone');

    const totalVisits = records.length;
    const uniqueMembers = new Set(records.map((r) => String((r.member as any)?._id))).size;

    const completed = records.filter((r) => r.checkOutTime);
    const avgDuration =
      completed.length > 0
        ? Math.round(
            completed.reduce(
              (sum, r) => sum + (r.checkOutTime!.getTime() - r.checkInTime.getTime()) / 1000 / 60,
              0
            ) / completed.length
          )
        : null;

    res.json({
      totalVisits,
      uniqueMembers,
      avgDurationMinutes: avgDuration,
      completedSessions: completed.length,
      openSessions: totalVisits - completed.length,
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

export const getDailyFinancialReport = async (req: Request, res: Response): Promise<any> => {
  try {
    const { date } = req.query;
    let targetDate = new Date();
    if (date) targetDate = new Date(date as string);

    targetDate.setHours(0, 0, 0, 0);
    const nextDay = new Date(targetDate);
    nextDay.setDate(nextDay.getDate() + 1);

    const query = { createdAt: { $gte: targetDate, $lt: nextDay } };

    const [subscriptions, sales] = await Promise.all([
      Subscription.find(query).populate('plan', 'name'),
      Sale.find(query).populate('items.product', 'category')
    ]);

    let subscriptionsRevenue = 0;
    let sessionsRevenue = 0;

    subscriptions.forEach(sub => {
      const plan = sub.plan as any;
      if (plan && plan.name && (plan.name.includes('حصة') || plan.name.includes('حصه'))) {
        sessionsRevenue += sub.pricePaid;
      } else {
        subscriptionsRevenue += sub.pricePaid;
      }
    });

    let salesRevenue = 0;
    sales.forEach(sale => {
      sale.items.forEach(item => {
        const product = item.product as any;
        const itemTotal = item.price * item.quantity;
        if (product && (product.category === 'حصص' || product.category === 'sessions' || product.category === 'حصة')) {
          sessionsRevenue += itemTotal;
        } else {
          salesRevenue += itemTotal;
        }
      });
    });

    const totalRevenue = subscriptionsRevenue + salesRevenue + sessionsRevenue;
    res.json({
      subscriptionsRevenue,
      salesRevenue,
      sessionsRevenue,
      totalRevenue,
      date: targetDate.toISOString().split('T')[0]
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
};

// ─── Monthly Report ───────────────────────────────────────────────────────────
export const getMonthlyReport = async (req: Request, res: Response): Promise<any> => {
  try {
    await cleanupOrphanedFinancials();
    const cashier: AuthCashier = (req as any).cashier;
    const activeShift = cashier?.role === 'admin'
      ? (req.query.shiftType as string) || null
      : (cashier?.shiftType || null);

    const cairoNow = getCairoNow();
    const year = parseInt(req.query.year as string) || cairoNow.getFullYear();
    const month = parseInt(req.query.month as string) || (cairoNow.getMonth() + 1);

    const prevMonth = month === 1 ? 12 : month - 1;
    const prevYear = month === 1 ? year - 1 : year;

    const startLocal = new Date(year, month - 1, 1, 0, 0, 0, 0);
    const endLocal = new Date(year, month, 0, 23, 59, 59, 999);
    const startUtc = toCairoUtc(startLocal);
    const endUtc = toCairoUtc(endLocal);
    const daysInMonth = endLocal.getDate();

    const monthStr = `${year}-${String(month).padStart(2, '0')}`;
    const cashierId = req.query.cashierId as string;

    let shiftMemberIds: any[] | null = null;
    if (activeShift && (activeShift === 'GIRLS' || activeShift === 'BOYS')) {
      const shiftMembers = await Member.find({ shiftType: activeShift }).select('_id');
      shiftMemberIds = shiftMembers.map(m => m._id);
    }

    const txMatch: any = { date: { $gte: startUtc, $lte: endUtc } };
    const subMatch: any = { createdAt: { $gte: startUtc, $lte: endUtc } };
    const saleMatch: any = { createdAt: { $gte: startUtc, $lte: endUtc } };
    const attendanceMatch: any = { checkInTime: { $gte: startUtc, $lte: endUtc } };
    const memberMatch: any = { createdAt: { $gte: startUtc, $lte: endUtc } };
    const singleVisitMatch: any = { visitedAt: { $gte: startUtc, $lte: endUtc } };
    const subMemberFilter: any = shiftMemberIds ? { member: { $in: shiftMemberIds } } : {};

    if (shiftMemberIds) {
      txMatch.$or = [{ memberId: { $in: shiftMemberIds } }, { shiftType: activeShift }];
      subMatch.member = { $in: shiftMemberIds };
    }
    if (activeShift && (activeShift === 'GIRLS' || activeShift === 'BOYS')) {
      attendanceMatch.shiftType = activeShift;
      memberMatch.shiftType = activeShift;
      singleVisitMatch.shiftType = activeShift;
      saleMatch.shiftType = activeShift;
    }
    if (cashierId) {
      txMatch.createdBy = cashierId;
      subMatch.createdBy = cashierId;
      saleMatch.cashier = cashierId;
      singleVisitMatch.createdBy = cashierId;
    }

    const now = new Date();
    const soon7 = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const [
      transactions,
      subscriptions,
      newMembers,
      attendanceRecords,
      expenses,
      coachSalaries,
      sales,
      singleVisits,
      prevMonthFinance,
      allPlans,
      activeSubsCount,
      expiringNext7Days,
      expiredThisMonthCount,
    ] = await Promise.all([
      Transaction.find(txMatch).populate('memberId', 'name').populate('coachId', 'name').sort({ date: 1 }),
      Subscription.find(subMatch).populate('member', 'name phone').populate('plan', 'name price'),
      Member.find(memberMatch).select('name phone createdAt'),
      Attendance.find(attendanceMatch).populate('member', 'name phone').sort({ checkInTime: 1 }),
      Expense.find(txMatch.createdBy ? { createdBy: cashierId, date: { $gte: startUtc, $lte: endUtc } } : { date: { $gte: startUtc, $lte: endUtc } }),
      CoachSalary.find({ month: monthStr }).populate('coach', 'name'),
      Sale.find(saleMatch).populate('cashier', 'name username role shiftType').populate('member', 'name phone').populate('items.product', 'name category price').sort({ createdAt: -1 }),
      SingleVisit.find(singleVisitMatch).populate('createdBy', 'name'),
      computeMonthlyDailyIncome(prevYear, prevMonth, activeShift, shiftMemberIds, cashierId),
      SubscriptionPlan.find({ active: true }).lean(),
      Subscription.countDocuments({ status: 'active', endDate: { $gte: now }, ...subMemberFilter }),
      Subscription.countDocuments({ status: 'active', endDate: { $gte: now, $lte: soon7 }, ...subMemberFilter }),
      Subscription.countDocuments({ endDate: { $gte: startUtc, $lte: endUtc }, status: 'expired', ...subMemberFilter }),
    ]);

    const salesRevenue = sales.reduce((s, sale) => s + sale.total, 0);
    const storeTxTotal = transactions.filter((t: any) => t.type === 'income' && (t.category === 'store' || t.category === 'sales')).reduce((s: number, t: any) => s + t.amount, 0);
    let totalIncome = transactions.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const totalExpense = transactions.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

    const incomeByCategory: Record<string, number> = {};
    transactions.filter(t => t.type === 'income').forEach(t => {
      incomeByCategory[t.category] = (incomeByCategory[t.category] || 0) + t.amount;
    });

    if (storeTxTotal < salesRevenue) {
      const diff = salesRevenue - storeTxTotal;
      totalIncome += diff;
      incomeByCategory['store'] = (incomeByCategory['store'] || 0) + diff;
    }

    const netProfit = totalIncome - totalExpense;

    const expenseByCategory: Record<string, number> = {};
    transactions.filter(t => t.type === 'expense').forEach(t => {
      expenseByCategory[t.category] = (expenseByCategory[t.category] || 0) + t.amount;
    });
    expenses.forEach(e => {
      const key = e.category.toLowerCase();
      expenseByCategory[key] = (expenseByCategory[key] || 0) + e.amount;
    });

    // Daily income & cumulative comparison
    const dailyIncome: { day: number; income: number; expense: number }[] = [];
    const cumulativeComparison: { day: number; label: string; currentCumulative: number; prevCumulative: number }[] = [];
    let runningCurr = 0;

    for (let d = 1; d <= daysInMonth; d++) {
      const dayStartUtc = toCairoUtc(new Date(year, month - 1, d, 0, 0, 0, 0));
      const dayEndUtc = toCairoUtc(new Date(year, month - 1, d, 23, 59, 59, 999));

      const daySales = sales
        .filter(s => s.createdAt >= dayStartUtc && s.createdAt <= dayEndUtc)
        .reduce((s, sale) => s + sale.total, 0);
      const dayStoreTx = transactions
        .filter(t => t.type === 'income' && (t.category === 'store' || t.category === 'sales') && t.date >= dayStartUtc && t.date <= dayEndUtc)
        .reduce((s, t) => s + t.amount, 0);

      const dayInc = transactions
        .filter(t => t.type === 'income' && t.date >= dayStartUtc && t.date <= dayEndUtc)
        .reduce((s, t) => s + t.amount, 0) + Math.max(0, daySales - dayStoreTx);

      const dayExp = transactions
        .filter(t => t.type === 'expense' && t.date >= dayStartUtc && t.date <= dayEndUtc)
        .reduce((s, t) => s + t.amount, 0);

      dailyIncome.push({ day: d, income: dayInc, expense: dayExp });
      runningCurr += dayInc;
      const prevCum = prevMonthFinance.daily[d - 1]?.cumulative ?? (prevMonthFinance.daily[prevMonthFinance.daily.length - 1]?.cumulative || 0);
      cumulativeComparison.push({
        day: d,
        label: `${String(d).padStart(2, '0')} ${ARABIC_MONTHS[month]}`,
        currentCumulative: runningCurr,
        prevCumulative: prevCum,
      });
    }

    const subscriptionRevenue = subscriptions.reduce((s, sub) => s + sub.pricePaid, 0);
    const subStatusBreakdown = subscriptions.reduce((acc: any, s) => {
      acc[s.status] = (acc[s.status] || 0) + 1;
      return acc;
    }, {});

    // Attendance analytics (weekly distribution + peak hour range)
    const totalVisits = attendanceRecords.length;
    const uniqueVisitors = new Set(attendanceRecords.map(r => String((r.member as any)?._id))).size;
    const avgDailyVisits = daysInMonth > 0 ? Math.round(totalVisits / daysInMonth) : 0;

    const weekCounts = [0, 0, 0, 0, 0, 0, 0];
    const hourCounts = new Array(24).fill(0);
    attendanceRecords.forEach((rec) => {
      const cairoDate = new Date(new Date(rec.checkInTime).toLocaleString('en-US', { timeZone: 'Africa/Cairo' }));
      const dayIdx = (cairoDate.getDay() + 1) % 7; // Sat=0 .. Fri=6
      weekCounts[dayIdx] += 1;
      hourCounts[cairoDate.getHours()] += 1;
    });

    const weeklyAttendance = ARABIC_WEEK_DAYS.map((day, idx) => ({
      day,
      visits: weekCounts[idx],
    }));

    // Peak 3-hour window
    let peakStartHour = 17;
    let maxWindowSum = -1;
    for (let h = 6; h <= 21; h++) {
      const sum = hourCounts[h] + (hourCounts[h + 1] || 0) + (hourCounts[h + 2] || 0);
      if (sum > maxWindowSum) {
        maxWindowSum = sum;
        peakStartHour = h;
      }
    }
    const peakHourRange = totalVisits > 0
      ? `الفترة من ${formatHour12(peakStartHour)} إلى ${formatHour12(peakStartHour + 3)} هي الأكثر نشاطاً (${maxWindowSum} زيارة)`
      : 'لا توجد زيارات مسجلة في هذا الشهر بعد';

    // Plan performance (actual revenue per plan in this month)
    const planStatsMap = new Map<string, { name: string; revenue: number; count: number }>();
    allPlans.forEach((p: any) => {
      planStatsMap.set(String(p._id), { name: p.name, revenue: 0, count: 0 });
    });
    subscriptions.forEach((sub: any) => {
      const planObj = sub.plan as any;
      const pId = String(planObj?._id || sub.plan || 'unknown');
      const existing = planStatsMap.get(pId) || { name: planObj?.name || 'خطة غير معروفة', revenue: 0, count: 0 };
      existing.revenue += sub.pricePaid || 0;
      existing.count += 1;
      planStatsMap.set(pId, existing);
    });
    const planPerformance = Array.from(planStatsMap.values()).sort((a, b) => b.revenue - a.revenue);

    // Renewal rate & member revenue
    const renewalDenom = subscriptions.length + expiredThisMonthCount;
    const renewalRate = renewalDenom > 0 ? Math.round((subscriptions.length / renewalDenom) * 100) : (activeSubsCount > 0 ? 100 : 0);
    const avgMemberRevenue = activeSubsCount > 0 ? Number((totalIncome / activeSubsCount).toFixed(2)) : 0;
    const revenueGrowthPct = prevMonthFinance.totalIncome > 0
      ? Number((((totalIncome - prevMonthFinance.totalIncome) / prevMonthFinance.totalIncome) * 100).toFixed(1))
      : (totalIncome > 0 ? 100 : 0);

    const totalSalariesDue = coachSalaries.reduce((s, cs) => s + cs.salaryAmount, 0);
    const totalSalariesPaid = coachSalaries.reduce((s, cs) => s + cs.paidAmount, 0);

    res.status(200).json({
      success: true,
      data: {
        period: { year, month, monthStr, daysInMonth },
        shiftType: activeShift,
        financial: { totalIncome, totalExpense, netProfit, salesRevenue, subscriptionRevenue },
        prevFinancial: {
          totalIncome: prevMonthFinance.totalIncome,
          revenueGrowthPct,
        },
        cumulativeComparison,
        analytics: {
          renewalRate,
          avgMemberRevenue,
          activeSubscriptionsCount: activeSubsCount,
          expiringNext7Days,
          peakHourRange,
          weeklyAttendance,
          planPerformance,
        },
        incomeByCategory,
        expenseByCategory,
        dailyChart: dailyIncome,
        sales: {
          count: sales.length,
          revenue: salesRevenue,
          list: sales,
        },
        subscriptions: {
          count: subscriptions.length,
          revenue: subscriptionRevenue,
          statusBreakdown: subStatusBreakdown,
          list: subscriptions,
        },
        singleVisits: {
          count: singleVisits.length,
          revenue: singleVisits.reduce((acc, v) => acc + (v.amount || 0), 0),
          list: singleVisits,
        },
        members: {
          newCount: newMembers.length,
          list: newMembers,
        },
        attendance: {
          totalVisits,
          uniqueVisitors,
          avgDailyVisits,
        },
        coachSalaries: {
          totalDue: totalSalariesDue,
          totalPaid: totalSalariesPaid,
          list: coachSalaries,
        },
      }
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── Daily Report ──────────────────────────────────────────────────────────────
export const getDailyReport = async (req: Request, res: Response): Promise<any> => {
  try {
    await cleanupOrphanedFinancials();
    const cashier: AuthCashier = (req as any).cashier;
    const activeShift = cashier?.role === 'admin'
      ? (req.query.shiftType as string) || null
      : (cashier?.shiftType || null);

    const dateParam = req.query.date as string;
    const { startUtc, endUtc, dateStr } = getBusinessDayBounds(dateParam);
    const cashierId = req.query.cashierId as string;

    let shiftMemberIds: any[] | null = null;
    if (activeShift && (activeShift === 'GIRLS' || activeShift === 'BOYS')) {
      const shiftMembers = await Member.find({ shiftType: activeShift }).select('_id');
      shiftMemberIds = shiftMembers.map(m => m._id);
    }

    const txMatch: any = { date: { $gte: startUtc, $lte: endUtc } };
    const paymentMatch: any = { paymentDate: { $gte: startUtc, $lte: endUtc } };
    const subMatch: any = {
      $or: [
        { startDate: { $gte: startUtc, $lte: endUtc } },
        { createdAt: { $gte: startUtc, $lte: endUtc } },
      ],
    };
    const saleMatch: any = { createdAt: { $gte: startUtc, $lte: endUtc } };
    const attendanceMatch: any = { checkInTime: { $gte: startUtc, $lte: endUtc } };
    const memberMatch: any = { createdAt: { $gte: startUtc, $lte: endUtc } };
    const singleVisitMatch: any = { visitedAt: { $gte: startUtc, $lte: endUtc } };

    if (shiftMemberIds) {
      txMatch.$or = [{ memberId: { $in: shiftMemberIds } }, { shiftType: activeShift }];
      subMatch.member = { $in: shiftMemberIds };
      paymentMatch.member = { $in: shiftMemberIds };
    }
    if (activeShift && (activeShift === 'GIRLS' || activeShift === 'BOYS')) {
      attendanceMatch.shiftType = activeShift;
      memberMatch.shiftType = activeShift;
      singleVisitMatch.shiftType = activeShift;
      saleMatch.shiftType = activeShift;
    }
    if (cashierId) {
      txMatch.createdBy = cashierId;
      paymentMatch.createdBy = cashierId;
      subMatch.createdBy = cashierId;
      singleVisitMatch.createdBy = cashierId;
      saleMatch.cashier = cashierId;
    }

    const [
      transactions,
      subscriptions,
      attendanceRecords,
      newMembers,
      settledPayments,
      singleVisits,
      sales,
    ] = await Promise.all([
      Transaction.find(txMatch).populate('memberId', 'name phone').populate('coachId', 'name').populate('createdBy', 'name').sort({ date: -1 }),
      Subscription.find(subMatch).populate('member', 'name phone').populate('plan', 'name price'),
      Attendance.find(attendanceMatch).populate('member', 'name phone').sort({ checkInTime: -1 }),
      Member.find(memberMatch).select('name phone'),
      Payment.find(paymentMatch).populate('member', 'name phone').populate('createdBy', 'name').sort({ paymentDate: -1 }),
      SingleVisit.find(singleVisitMatch).populate('createdBy', 'name').sort({ visitedAt: -1 }),
      Sale.find(saleMatch).populate('cashier', 'name username role shiftType').populate('member', 'name phone').populate('items.product', 'name category price').sort({ createdAt: -1 }),
    ]);

    const salesRevenue = sales.reduce((sum, s) => sum + s.total, 0);
    const storeTxTotal = transactions.filter((t: any) => t.type === 'income' && (t.category === 'store' || t.category === 'sales')).reduce((s: number, t: any) => s + t.amount, 0);
    let totalIncome = transactions.filter((t: any) => t.type === 'income').reduce((s: number, t: any) => s + t.amount, 0);
    const totalExpense = transactions.filter((t: any) => t.type === 'expense').reduce((s: number, t: any) => s + t.amount, 0);
    const singleVisitsRevenue = singleVisits.reduce((sum, v) => sum + (v.amount || 0), 0);

    const incomeByCategory: Record<string, number> = {};
    transactions.filter((t: any) => t.type === 'income').forEach((t: any) => {
      incomeByCategory[t.category] = (incomeByCategory[t.category] || 0) + t.amount;
    });

    if (storeTxTotal < salesRevenue) {
      const diff = salesRevenue - storeTxTotal;
      totalIncome += diff;
      incomeByCategory['store'] = (incomeByCategory['store'] || 0) + diff;
    }

    const netProfit = totalIncome - totalExpense;
    const expenseByCategory: Record<string, number> = {};
    transactions.filter((t: any) => t.type === 'expense').forEach((t: any) => {
      expenseByCategory[t.category] = (expenseByCategory[t.category] || 0) + t.amount;
    });

    const uniqueVisitors = new Set(attendanceRecords.map((r: any) => String(r.member?._id))).size;
    const paidOffToday = settledPayments.filter((p: any) => p.paidAmount > 0);

    res.status(200).json({
      success: true,
      data: {
        date: dateStr,
        shiftType: activeShift,
        financial: { totalIncome, totalExpense, netProfit, singleVisitsRevenue, salesRevenue },
        incomeByCategory,
        expenseByCategory,
        transactions,
        sales: { count: sales.length, revenue: salesRevenue, list: sales },
        subscriptions: { count: subscriptions.length, list: subscriptions },
        singleVisits: { count: singleVisits.length, revenue: singleVisitsRevenue, list: singleVisits },
        attendance: { totalVisits: attendanceRecords.length, uniqueVisitors, list: attendanceRecords },
        newMembers: { count: newMembers.length, list: newMembers },
        settledPayments: { count: paidOffToday.length, list: paidOffToday },
      }
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};
