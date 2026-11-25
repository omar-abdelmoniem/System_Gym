import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import Cashier from '../models/Cashier';

export interface AuthCashier {
  id: string;
  username: string;
  role: 'admin' | 'cashier' | 'trainer';
  name: string;
  shiftType?: 'GIRLS' | 'BOYS'; // undefined = admin/trainer (no shift restriction)
}

// In-memory throttle so we don't hit DB on every single parallel API call
const lastSeenThrottle = new Map<string, number>();

export const getShiftFilter = (cashier: AuthCashier): Record<string, any> => {
  if (!cashier.shiftType || cashier.role === 'admin') return {};
  return { shiftType: { $in: [cashier.shiftType, 'unassigned', null, undefined] } };
};

export const canAccessShift = (cashier: AuthCashier, recordShiftType: string): boolean => {
  if (!cashier.shiftType || cashier.role === 'admin') return true;
  return cashier.shiftType === recordShiftType || recordShiftType === 'unassigned' || !recordShiftType;
};

export const protect = (req: Request, res: Response, next: NextFunction): any => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'مفيش توكن، الدخول مرفوض' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'change_this_secret_key_in_production') as AuthCashier;
    (req as any).cashier = decoded;

    // Non-blocking activity tracking (max once per 60s per cashier)
    if (decoded?.id) {
      const now = Date.now();
      const prev = lastSeenThrottle.get(decoded.id) || 0;
      if (now - prev > 60_000) {
        lastSeenThrottle.set(decoded.id, now);
        Cashier.updateOne({ _id: decoded.id }, { $set: { lastActiveAt: new Date(now) } }).catch(() => {});
      }
    }

    next();
  } catch (err) {
    return res.status(401).json({ message: 'توكن غير صالح' });
  }
};

export const adminOnly = (req: Request, res: Response, next: NextFunction): any => {
  if ((req as any).cashier?.role !== 'admin') {
    return res.status(403).json({ message: 'الصلاحية دي للأدمن بس' });
  }
  next();
};
