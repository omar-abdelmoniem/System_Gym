import { Request, Response } from 'express';
import mongoose from 'mongoose';
import DietPlan from '../models/DietPlan';
import Member from '../models/Member';
import { sendNotification } from '../services/notification.service';
import { canAccessShift, AuthCashier } from '../middleware/auth';

export const createDietPlan = async (req: Request, res: Response): Promise<any> => {
  try {
    const cashier: AuthCashier = (req as any).cashier;
    const { memberId, planName, goal, calories, protein, carbs, fats, startDate, endDate, meals, notes } = req.body;

    if (!memberId || !planName || typeof planName !== 'string' || !planName.trim()) {
      return res.status(400).json({ success: false, message: 'معرّف العضو واسم الخطة الغذائية مطلوبان' });
    }
    if (!mongoose.Types.ObjectId.isValid(String(memberId))) {
      return res.status(400).json({ success: false, message: 'معرّف العضو غير صالح' });
    }
    if (calories !== undefined && (isNaN(Number(calories)) || Number(calories) < 0)) {
      return res.status(400).json({ success: false, message: 'السعرات الحرارية غير صالحة' });
    }
    if ((startDate && isNaN(new Date(startDate).getTime())) || (endDate && isNaN(new Date(endDate).getTime()))) {
      return res.status(400).json({ success: false, message: 'صيغة التاريخ غير صالحة' });
    }

    const member = await Member.findById(memberId);
    if (!member) {
      return res.status(404).json({ success: false, message: 'Member not found' });
    }

    if (!canAccessShift(cashier, member.shiftType)) {
      return res.status(403).json({ success: false, message: 'ليس لديك صلاحية الوصول لبيانات هذا الشفت' });
    }

    const dietPlan = await DietPlan.create({
      member: memberId,
      trainer: (req as any).cashier.id || (req as any).cashier._id,
      planName,
      goal,
      calories,
      protein,
      carbs,
      fats,
      startDate: startDate ? new Date(startDate) : undefined,
      endDate: endDate ? new Date(endDate) : undefined,
      meals: meals || [],
      notes,
    });

    await sendNotification({
      member: member as any,
      type: 'diet_plan',
      message: `تم إنشاء نظام غذائي جديد لك: ${planName} (${calories || '-'} سعرة حرارية)`,
    });

    res.status(201).json({ success: true, dietPlan });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

export const getMemberDietPlans = async (req: Request, res: Response): Promise<any> => {
  try {
    const cashier: AuthCashier = (req as any).cashier;
    const { memberId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(String(memberId))) {
      return res.status(400).json({ success: false, message: 'معرّف العضو غير صالح' });
    }

    const member = await Member.findById(memberId);
    if (!member) {
      return res.status(404).json({ success: false, message: 'Member not found' });
    }

    if (!canAccessShift(cashier, member.shiftType)) {
      return res.status(403).json({ success: false, message: 'ليس لديك صلاحية الوصول لبيانات هذا الشفت' });
    }

    const plans = await DietPlan.find({ member: memberId })
      .populate('trainer', 'name')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, data: plans });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

export const getDietPlan = async (req: Request, res: Response): Promise<any> => {
  try {
    const cashier: AuthCashier = (req as any).cashier;
    if (!mongoose.Types.ObjectId.isValid(String(req.params.id))) {
      return res.status(400).json({ success: false, message: 'معرّف الخطة غير صالح' });
    }
    const plan = await DietPlan.findById(req.params.id)
      .populate('member', 'name shiftType')
      .populate('trainer', 'name');

    if (!plan) return res.status(404).json({ success: false, message: 'Diet plan not found' });

    const member = plan.member as any;
    if (member && member.shiftType && !canAccessShift(cashier, member.shiftType)) {
      return res.status(403).json({ success: false, message: 'ليس لديك صلاحية الوصول لبيانات هذا الشفت' });
    }

    res.status(200).json({ success: true, data: plan });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

export const updateDietPlan = async (req: Request, res: Response): Promise<any> => {
  try {
    const cashier: AuthCashier = (req as any).cashier;
    if (!mongoose.Types.ObjectId.isValid(String(req.params.id))) {
      return res.status(400).json({ success: false, message: 'معرّف الخطة غير صالح' });
    }
    const existing = await DietPlan.findById(req.params.id).populate('member');
    if (!existing) return res.status(404).json({ success: false, message: 'Diet plan not found' });

    const member = existing.member as any;
    if (member && member.shiftType && !canAccessShift(cashier, member.shiftType)) {
      return res.status(403).json({ success: false, message: 'ليس لديك صلاحية الوصول لبيانات هذا الشفت' });
    }

    const plan = await DietPlan.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.status(200).json({ success: true, data: plan });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};

export const deleteDietPlan = async (req: Request, res: Response): Promise<any> => {
  try {
    const cashier: AuthCashier = (req as any).cashier;
    if (!mongoose.Types.ObjectId.isValid(String(req.params.id))) {
      return res.status(400).json({ success: false, message: 'معرّف الخطة غير صالح' });
    }
    const existing = await DietPlan.findById(req.params.id).populate('member');
    if (!existing) return res.status(404).json({ success: false, message: 'Diet plan not found' });

    const member = existing.member as any;
    if (member && member.shiftType && !canAccessShift(cashier, member.shiftType)) {
      return res.status(403).json({ success: false, message: 'ليس لديك صلاحية الوصول لبيانات هذا الشفت' });
    }

    // Delete ONLY the diet plan document
    await DietPlan.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Diet plan deleted successfully' });
  } catch (err: any) {
    res.status(500).json({ success: false, message: err.message });
  }
};
