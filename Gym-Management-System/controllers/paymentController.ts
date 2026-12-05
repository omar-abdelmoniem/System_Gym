import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Payment from '../models/Payment';
import Subscription from '../models/Subscription';
import Member from '../models/Member';
import Transaction from '../models/Transaction';
import { getShiftFilter, canAccessShift, AuthCashier } from '../middleware/auth';
import { getBusinessDayBounds, getBusinessMonthBounds, getCairoNow, toCairoUtc } from '../utils/businessDay';

const ARABIC_MONTHS = [
  '', 'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
];

// ─── Create Payment ──────────────────────────────────────────────────────────
export const createPayment = async (req: Request, res: Response): Promise<any> => {
  try {
    const cashier: AuthCashier = (req as any).cashier;
    const memberId = req.body.memberId || req.body.member;
    const { subscriptionId, amount, paymentMethod, paidAmount, notes } = req.body;

    if (!memberId || amount === undefined || paidAmount === undefined) {
      return res.status(400).json({ success: false, message: 'البيانات المطلوبة ناقصة' });
    }
    const numAmount = Number(amount);
    const numPaid = Number(paidAmount);
    if (isNaN(numAmount) || isNaN(numPaid)) {
      return res.status(400).json({ success: false, message: 'المبالغ يجب أن تكون أرقام صحيحة' });
    }
    if (!mongoose.Types.ObjectId.isValid(String(memberId))) {
      return res.status(400).json({ success: false, message: 'معرف العضو غير صالح' });
    }
    if (subscriptionId && !mongoose.Types.ObjectId.isValid(subscriptionId)) {
      return res.status(400).json({ success: false, message: 'معرف الاشتراك غير صالح' });
    }
    if (numAmount <= 0 || numPaid < 0) {
      return res.status(400).json({ success: false, message: 'المبالغ المالية لا يمكن أن تكون سالبة' });
    }
    if (numPaid > numAmount) {
      return res.status(400).json({ success: false, message: 'المبلغ المدفوع أكبر من المبلغ الإجمالي' });
    }
    const normalizedPM = (paymentMethod ? String(paymentMethod).toUpperCase() : 'CASH') as any;
    const VALID_PAYMENT_METHODS = ['CASH', 'CARD', 'BANK_TRANSFER', 'ONLINE', 'OTHER'];
    if (paymentMethod && !VALID_PAYMENT_METHODS.includes(normalizedPM)) {
      return res.status(400).json({ success: false, message: 'طريقة الدفع غير صالحة' });
    }

    const member = await Member.findById(memberId);
    if (!member) {
      return res.status(404).json({ success: false, message: 'العضو غير موجود' });
    }

    if (!canAccessShift(cashier, member.shiftType)) {
      return res.status(403).json({ success: false, message: 'هذا العضو لا ينتمي لشفتك' });
    }

    if (subscriptionId) {
      const sub = await Subscription.findById(subscriptionId);
      if (!sub) return res.status(404).json({ success: false, message: 'الاشتراك غير موجود' });
    }

    const remainingAmount = numAmount - numPaid;
    let status = 'PAID';
    if (remainingAmount > 0 && numPaid > 0) status = 'PARTIAL';
    else if (numPaid === 0) status = 'PENDING';

    const payment = await Payment.create({
      member: memberId,
      subscription: subscriptionId,
      amount: numAmount,
      paymentMethod: normalizedPM,
      status,
      paidAmount: numPaid,
      remainingAmount,
      notes,
      createdBy: (req as any).cashier.id || (req as any).cashier._id,
    });

    if (numPaid > 0) {
      await Transaction.create({
        type: 'income',
        category: subscriptionId ? 'subscription' : 'other',
        amount: numPaid,
        date: new Date(),
        memberId,
        shiftType: member.shiftType,
        subscriptionId: subscriptionId || undefined,
        paymentId: payment._id,
        paymentMethod: normalizedPM,
        createdBy: (req as any).cashier.id || (req as any).cashier._id,
        notes,
      });
    }

    res.status(201).json({ success: true, payment });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── Pay Remaining Balance ──────────────────────────────────────────────────
export const payRemaining = async (req: Request, res: Response): Promise<any> => {
  try {
    const cashier: AuthCashier = (req as any).cashier;
    const { amountPaid, paymentMethod } = req.body;
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(String(id))) {
      return res.status(400).json({ success: false, message: 'معرف الدفعة غير صالح' });
    }

    const numAmountPaid = Number(amountPaid);
    if (!amountPaid || isNaN(numAmountPaid) || numAmountPaid <= 0) {
      return res.status(400).json({ success: false, message: 'مبلغ الدفع يجب أن يكون رقماً أكبر من الصفر' });
    }
    const normalizedPM = (paymentMethod ? String(paymentMethod).toUpperCase() : undefined) as any;
    if (normalizedPM && !['CASH', 'CARD', 'BANK_TRANSFER', 'ONLINE', 'OTHER'].includes(normalizedPM)) {
      return res.status(400).json({ success: false, message: 'طريقة الدفع غير صالحة' });
    }

    const payment = await Payment.findById(id).populate('member');
    if (!payment) {
      return res.status(404).json({ success: false, message: 'الدفعة غير موجودة' });
    }

    const member = await Member.findById(payment.member);
    if (member && !canAccessShift(cashier, member.shiftType)) {
      return res.status(403).json({ success: false, message: 'هذا العضو لا ينتمي لشفتك' });
    }

    if (payment.status === 'PAID' || payment.remainingAmount <= 0) {
      return res.status(400).json({ success: false, message: 'الدفعة مسددة بالكامل بالفعل' });
    }

    if (numAmountPaid > payment.remainingAmount) {
      return res.status(400).json({ success: false, message: 'المبلغ المدفوع أكبر من المتبقي' });
    }

    payment.paidAmount = Number(payment.paidAmount) + numAmountPaid;
    payment.remainingAmount = Number(payment.remainingAmount) < numAmountPaid ? 0 : Number(payment.remainingAmount) - numAmountPaid;
    payment.status = payment.remainingAmount === 0 ? 'PAID' : 'PARTIAL';
    payment.paymentDate = new Date();
    if (normalizedPM) payment.paymentMethod = normalizedPM;
    await payment.save();

    await Transaction.create({
      type: 'income',
      category: payment.subscription ? 'subscription' : 'other',
      amount: numAmountPaid,
      date: new Date(),
      memberId: payment.member,
      shiftType: member?.shiftType,
      subscriptionId: payment.subscription || undefined,
      paymentId: payment._id,
      paymentMethod: normalizedPM || payment.paymentMethod,
      createdBy: (req as any).cashier.id || (req as any).cashier._id,
      notes: 'سداد جزء متبقي من الدفعة',
    });

    res.status(200).json({ success: true, payment });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── Revenue Dashboard — scoped by shift ─────────────────────────────────────
export const getRevenueDashboard = async (req: Request, res: Response): Promise<any> => {
  try {
    const cashier: AuthCashier = (req as any).cashier;
    const dayBounds = getBusinessDayBounds();
    const monthBounds = getBusinessMonthBounds();

    const cairoDate = getCairoNow();
    const startOfWeek = new Date(cairoDate);
    startOfWeek.setDate(cairoDate.getDate() - cairoDate.getDay());
    const weekBounds = getBusinessDayBounds(`${startOfWeek.getFullYear()}-${String(startOfWeek.getMonth() + 1).padStart(2, '0')}-${String(startOfWeek.getDate()).padStart(2, '0')}`);

    const startOfTodayUtc = dayBounds.startUtc;
    const startOfWeekUtc  = weekBounds.startUtc;
    const startOfMonthUtc = monthBounds.startUtc;

    const memberShiftFilter = getShiftFilter(cashier);
    let memberIds: any[] = [];
    let hasMemberFilter = false;

    if (Object.keys(memberShiftFilter).length > 0) {
      hasMemberFilter = true;
      const shiftMembers = await Member.find({ ...memberShiftFilter }).select('_id');
      memberIds = shiftMembers.map(m => m._id);
    }

    const buildTxMatch = (dateFilter: any, type: 'income' | 'expense' = 'income') => {
      const match: any = { ...dateFilter, type };
      if (hasMemberFilter) {
        match.$or = [
          { memberId: { $in: memberIds } },
          { shiftType: cashier.shiftType },
          ...(cashier?.id ? [{ createdBy: cashier.id }] : []),
        ];
      }
      return match;
    };

    const aggregateTotal = async (matchQuery: any) => {
      const result = await Transaction.aggregate([
        { $match: matchQuery },
        { $group: { _id: null, total: { $sum: '$amount' } } }
      ]);
      return result.length > 0 ? result[0].total : 0;
    };

    const paymentMemberFilter = hasMemberFilter ? { member: { $in: memberIds } } : {};

    const [
      todayRev,
      weekRev,
      monthRev,
      totalRev,
      monthExp,
      totalExp,
      outstandingResult,
      pendingPayments,
      txCount,
      monthTxList,
      recentTransactions,
    ] = await Promise.all([
      aggregateTotal(buildTxMatch({ date: { $gte: startOfTodayUtc } }, 'income')),
      aggregateTotal(buildTxMatch({ date: { $gte: startOfWeekUtc } }, 'income')),
      aggregateTotal(buildTxMatch({ date: { $gte: startOfMonthUtc } }, 'income')),
      aggregateTotal(buildTxMatch({}, 'income')),
      aggregateTotal(buildTxMatch({ date: { $gte: startOfMonthUtc } }, 'expense')),
      aggregateTotal(buildTxMatch({}, 'expense')),
      Payment.aggregate([
        { $match: { remainingAmount: { $gt: 0 }, ...paymentMemberFilter } },
        { $group: { _id: null, total: { $sum: '$remainingAmount' } } }
      ]),
      Payment.countDocuments({ status: 'PENDING', ...paymentMemberFilter }),
      Transaction.countDocuments({ type: 'income', ...(hasMemberFilter ? { memberId: { $in: memberIds } } : {}) }),
      Transaction.find({
        date: { $gte: startOfMonthUtc },
        ...(hasMemberFilter ? { $or: [{ memberId: { $in: memberIds } }, { shiftType: cashier.shiftType }] } : {}),
      }).select('type amount paymentMethod date').lean(),
      Transaction.find(hasMemberFilter ? { $or: [{ memberId: { $in: memberIds } }, { shiftType: cashier.shiftType }] } : {})
        .populate('memberId', 'name')
        .populate('coachId', 'name')
        .sort({ date: -1 })
        .limit(8)
        .lean(),
    ]);

    const outstanding = outstandingResult.length > 0 ? outstandingResult[0].total : 0;
    const monthNetProfit = monthRev - monthExp;
    const treasuryBalance = totalRev - totalExp;

    // Collection method breakdown for current month
    let cashTotal = 0;
    let cardTotal = 0;
    let walletTotal = 0;
    monthTxList.filter((t: any) => t.type === 'income').forEach((t: any) => {
      const m = (t.paymentMethod || 'CASH').toUpperCase();
      if (m === 'CARD') cardTotal += t.amount || 0;
      else if (m === 'ONLINE' || m === 'BANK_TRANSFER' || m === 'WALLET') walletTotal += t.amount || 0;
      else cashTotal += t.amount || 0;
    });

    // 6-period comparison within current month (1-5, 6-10, 11-15, 16-20, 21-25, 26-31)
    const daysInMonth = new Date(cairoDate.getFullYear(), cairoDate.getMonth() + 1, 0).getDate();
    const buckets = [
      { label: '01-05', start: 1, end: 5 },
      { label: '06-10', start: 6, end: 10 },
      { label: '11-15', start: 11, end: 15 },
      { label: '16-20', start: 16, end: 20 },
      { label: '21-25', start: 21, end: 25 },
      { label: `26-${daysInMonth}`, start: 26, end: daysInMonth },
    ];

    const periodComparison = buckets.map((b) => {
      const bStart = toCairoUtc(new Date(cairoDate.getFullYear(), cairoDate.getMonth(), b.start, 0, 0, 0, 0));
      const bEnd = toCairoUtc(new Date(cairoDate.getFullYear(), cairoDate.getMonth(), b.end, 23, 59, 59, 999));
      let income = 0;
      let expense = 0;
      monthTxList.forEach((t: any) => {
        const dt = new Date(t.date);
        if (dt >= bStart && dt <= bEnd) {
          if (t.type === 'income') income += t.amount || 0;
          else if (t.type === 'expense') expense += t.amount || 0;
        }
      });
      return { label: b.label, income, expense };
    });

    res.status(200).json({
      success: true,
      data: {
        todayRevenue: todayRev,
        thisWeekRevenue: weekRev,
        thisMonthRevenue: monthRev,
        totalRevenue: totalRev,
        thisMonthExpenses: monthExp,
        totalExpenses: totalExp,
        monthNetProfit,
        treasuryBalance,
        outstandingAmount: outstanding,
        pendingPayments,
        transactionsCount: txCount,
        currentMonthLabel: `${ARABIC_MONTHS[cairoDate.getMonth() + 1]} ${cairoDate.getFullYear()}`,
        methodBreakdown: {
          cash: cashTotal,
          card: cardTotal,
          wallet: walletTotal,
        },
        periodComparison,
        recentTransactions,
      }
    });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── Get Payments — scoped by shift ──────────────────────────────────────────
export const getPayments = async (req: Request, res: Response): Promise<any> => {
  try {
    const cashier: AuthCashier = (req as any).cashier;
    const { startDate, endDate, method, status, memberId } = req.query;
    const query: any = {};

    if (startDate || endDate) {
      query.paymentDate = {};
      if (startDate) query.paymentDate.$gte = new Date(startDate as string);
      if (endDate) query.paymentDate.$lte = new Date(endDate as string);
    }
    if (method) query.paymentMethod = method;
    if (status) query.status = status;
    if (memberId) {
      const member = await Member.findById(memberId as string);
      if (member && !canAccessShift(cashier, member.shiftType)) {
        return res.status(403).json({ success: false, message: 'هذا العضو لا ينتمي لشفتك' });
      }
      query.member = memberId;
    } else {
      const memberShiftFilter = getShiftFilter(cashier);
      if (Object.keys(memberShiftFilter).length > 0) {
        const shiftMembers = await Member.find({ ...memberShiftFilter }).select('_id');
        query.member = { $in: shiftMembers.map(m => m._id) };
      }
    }

    const payments = await Payment.find(query)
      .populate('member', 'name phone')
      .populate('createdBy', 'name')
      .sort({ paymentDate: -1 });

    res.status(200).json({ success: true, data: payments });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};
