import { Request, Response } from 'express';
import mongoose from 'mongoose';
import Coach from '../models/Coach';
import CoachSalary from '../models/CoachSalary';
import Transaction from '../models/Transaction';

// ─── Coaches CRUD ─────────────────────────────────────────────────────────────
export const getCoaches = async (req: Request, res: Response): Promise<any> => {
  try {
    const coaches = await Coach.find({ active: true }).sort({ name: 1 });
    res.status(200).json({ success: true, data: coaches });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

export const createCoach = async (req: Request, res: Response): Promise<any> => {
  try {
    const { name, salary, specialty, schedule, phone } = req.body;
    if (!name || salary === undefined) {
      return res.status(400).json({ success: false, message: 'الاسم والراتب مطلوبين' });
    }

    if (typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ success: false, message: 'الاسم لا يمكن أن يكون فارغاً' });
    }

    const numSalary = Number(salary);
    if (isNaN(numSalary) || numSalary < 0) {
      return res.status(400).json({ success: false, message: 'الراتب يجب أن يكون رقماً موجباً أو صفراً' });
    }

    if (phone) {
      const phoneRegex = /^01[0125]\d{8}$/;
      if (!phoneRegex.test(phone.trim())) {
        return res.status(400).json({ success: false, message: 'رقم الموبايل غير صحيح' });
      }
    }

    const coach = await Coach.create({ name: name.trim(), salary: numSalary, specialty, schedule, phone });
    res.status(201).json({ success: true, data: coach });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

export const updateCoach = async (req: Request, res: Response): Promise<any> => {
  try {
    if (!mongoose.Types.ObjectId.isValid(String(req.params.id))) {
      return res.status(400).json({ success: false, message: 'معرف الكابتن غير صالح' });
    }
    const { name, salary, phone } = req.body;
    const updates: any = { ...req.body };

    if (name !== undefined) {
      if (typeof name !== 'string' || !name.trim()) {
        return res.status(400).json({ success: false, message: 'الاسم لا يمكن أن يكون فارغاً' });
      }
      updates.name = name.trim();
    }
    if (salary !== undefined) {
      const numSalary = Number(salary);
      if (isNaN(numSalary) || numSalary < 0) {
        return res.status(400).json({ success: false, message: 'الراتب يجب أن يكون رقماً موجباً أو صفراً' });
      }
      updates.salary = numSalary;
    }
    if (phone !== undefined && phone !== '') {
      const phoneRegex = /^01[0125]\d{8}$/;
      if (!phoneRegex.test(String(phone).trim())) {
        return res.status(400).json({ success: false, message: 'رقم الموبايل غير صحيح' });
      }
      updates.phone = String(phone).trim();
    }

    const coach = await Coach.findByIdAndUpdate(req.params.id, updates, { new: true });
    if (!coach) return res.status(404).json({ success: false, message: 'الكابتن غير موجود' });
    res.status(200).json({ success: true, data: coach });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteCoach = async (req: Request, res: Response): Promise<any> => {
  try {
    if (!mongoose.Types.ObjectId.isValid(String(req.params.id))) {
      return res.status(400).json({ success: false, message: 'معرف الكابتن غير صالح' });
    }
    const coach = await Coach.findByIdAndUpdate(req.params.id, { active: false }, { new: true });
    if (!coach) return res.status(404).json({ success: false, message: 'الكابتن غير موجود' });
    res.status(200).json({ success: true, message: 'تم إيقاف تفعيل الكابتن بنجاح' });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── Coach Salaries API ──────────────────────────────────────────────────────
export const getSalaries = async (req: Request, res: Response): Promise<any> => {
  try {
    const { month, coachId } = req.query;
    const query: any = {};
    if (month) query.month = month;
    if (coachId) query.coach = coachId;

    const salaries = await CoachSalary.find(query)
      .populate('coach', 'name salary')
      .populate('createdBy', 'name')
      .sort({ month: -1 });

    res.status(200).json({ success: true, data: salaries });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

export const paySalary = async (req: Request, res: Response): Promise<any> => {
  try {
    const { coachId, month, salaryAmount, paidAmount, paymentMethod, notes } = req.body;

    if (!coachId || !month || salaryAmount === undefined || paidAmount === undefined) {
      return res.status(400).json({ success: false, message: 'برجاء تعبئة الحقول المطلوبة' });
    }

    if (!mongoose.Types.ObjectId.isValid(coachId)) {
      return res.status(400).json({ success: false, message: 'معرف الكابتن غير صالح' });
    }

    // Validate month format: YYYY-MM
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      return res.status(400).json({ success: false, message: 'صيغة الشهر يجب أن تكون YYYY-MM (مثال: 2024-01)' });
    }

    if (paymentMethod && !['CASH', 'CARD', 'BANK_TRANSFER', 'ONLINE', 'OTHER'].includes(String(paymentMethod).toUpperCase())) {
      return res.status(400).json({ success: false, message: 'طريقة الدفع غير صالحة' });
    }

    const numSalaryAmount = Number(salaryAmount);
    const numPaidAmount = Number(paidAmount);
    if (isNaN(numSalaryAmount) || isNaN(numPaidAmount)) {
      return res.status(400).json({ success: false, message: 'المبالغ يجب أن تكون أرقام صحيحة' });
    }

    if (numSalaryAmount < 0 || numPaidAmount < 0) {
      return res.status(400).json({ success: false, message: 'المبالغ المالية لا يمكن أن تكون سالبة' });
    }

    if (numPaidAmount > numSalaryAmount) {
      return res.status(400).json({ success: false, message: 'المبلغ المدفوع لا يمكن أن يكون أكبر من الراتب الكلي' });
    }

    const coach = await Coach.findById(coachId);
    if (!coach) return res.status(404).json({ success: false, message: 'الكابتن غير موجود' });

    let salaryRecord = await CoachSalary.findOne({ coach: coachId, month });

    if (salaryRecord) {
      const newPaid = Number(salaryRecord.paidAmount) + numPaidAmount;
      if (newPaid > Number(salaryRecord.salaryAmount)) {
        return res.status(400).json({ success: false, message: 'المبلغ الإجمالي المدفوع يتجاوز الراتب المستحق' });
      }
      salaryRecord.paidAmount = newPaid;
      salaryRecord.remainingAmount = Number(salaryRecord.salaryAmount) - newPaid;
      salaryRecord.status = salaryRecord.remainingAmount === 0 ? 'PAID' : 'PARTIAL';
      salaryRecord.paymentDate = new Date();
      if (paymentMethod) salaryRecord.paymentMethod = paymentMethod;
      if (notes) salaryRecord.notes = notes;
      await salaryRecord.save();
    } else {
      const remainingAmount = numSalaryAmount - numPaidAmount;
      const status = remainingAmount === 0 ? 'PAID' : numPaidAmount > 0 ? 'PARTIAL' : 'UNPAID';

      salaryRecord = await CoachSalary.create({
        coach: coachId,
        month,
        salaryAmount: numSalaryAmount,
        paidAmount: numPaidAmount,
        remainingAmount,
        status,
        paymentMethod,
        paymentDate: numPaidAmount > 0 ? new Date() : undefined,
        notes,
        createdBy: (req as any).cashier.id || (req as any).cashier._id,
      });
    }

    if (numPaidAmount > 0) {
      await Transaction.create({
        type: 'expense',
        category: 'coach_salary',
        amount: numPaidAmount,
        date: new Date(),
        coachId,
        coachSalaryId: salaryRecord._id,
        paymentMethod: paymentMethod || 'CASH',
        description: `صرف راتب الكابتن: ${coach.name} لشهر ${month}`,
        notes,
        createdBy: (req as any).cashier.id || (req as any).cashier._id,
      });
    }

    res.status(200).json({ success: true, data: salaryRecord });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};
