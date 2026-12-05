// ============================================================
// AI Controller — Handles /api/ai/* HTTP endpoints
// ============================================================
import { Request, Response } from 'express';
import { AuthCashier, getShiftFilter } from '../middleware/auth';
import { AiConfigError, askReportsAssistant } from '../services/ai/assistant';
import { getChurnRiskAnalysis, RiskLevel } from '../services/ai/churnService';
import { getPeakHoursAnalysis } from '../services/ai/peakHoursService';

const MAX_QUESTION_LENGTH = 500;

/**
 * POST /api/ai/ask
 * Admin-only natural-language reports assistant backed by Claude tool-use.
 */
export const askAssistant = async (req: Request, res: Response): Promise<any> => {
  try {
    const cashier: AuthCashier = (req as any).cashier;
    const rawQuestion = req.body?.question;

    if (typeof rawQuestion !== 'string' || rawQuestion.trim().length < 2) {
      return res.status(400).json({ message: 'يرجى كتابة سؤال واضح (حرفين على الأقل)' });
    }

    const question = rawQuestion.trim();
    if (question.length > MAX_QUESTION_LENGTH) {
      return res.status(400).json({
        message: `السؤال طويل جداً (الحد الأقصى ${MAX_QUESTION_LENGTH} حرف)`,
      });
    }

    const result = await askReportsAssistant({
      question,
      adminId: cashier?.id,
      adminName: cashier?.name || cashier?.username,
    });

    return res.json({
      success: true,
      data: result,
    });
  } catch (err: any) {
    if (err instanceof AiConfigError) {
      return res.status(503).json({ message: err.message });
    }
    const errMsgLower = String(err?.message || '').toLowerCase();
    if (err?.status === 401 || err?.status === 403 || errMsgLower.includes('api key not valid')) {
      return res.status(502).json({
        message: 'فشل التحقق من مفتاح الذكاء الاصطناعي، يرجى مراجعة إعدادات المفتاح في ملف .env بالسيرفر.',
      });
    }
    if (err?.status === 429 || errMsgLower.includes('quota') || errMsgLower.includes('rate limit')) {
      return res.status(429).json({
        message: 'تم تجاوز حد الطلبات المؤقت للباقة المجانية، يرجى المحاولة بعد دقيقة.',
      });
    }
    if (err?.status === 404 || errMsgLower.includes('not_found')) {
      return res.status(502).json({
        message: 'اسم موديل الذكاء الاصطناعي المحدد في .env غير متاح حالياً، يرجى تحديث GEMINI_MODEL إلى gemini-3.5-flash-lite.',
      });
    }
    console.error('[AI Controller] askAssistant error:', err?.message || err);
    return res.status(500).json({
      message: 'حصل خطأ أثناء تحليل السؤال، يرجى المحاولة مرة أخرى.',
    });
  }
};

/**
 * GET /api/ai/churn-risk
 * Returns active members scored for churn risk (sorted highest risk first).
 */
export const getChurnRisk = async (req: Request, res: Response): Promise<any> => {
  try {
    const cashier: AuthCashier = (req as any).cashier;
    const shiftFilter = getShiftFilter(cashier);

    const riskParam = req.query.risk ? String(req.query.risk).toLowerCase() : undefined;
    let riskFilter: RiskLevel | undefined;
    if (riskParam) {
      if (!['low', 'medium', 'high'].includes(riskParam)) {
        return res.status(400).json({ message: 'قيمة risk يجب أن تكون low أو medium أو high' });
      }
      riskFilter = riskParam as RiskLevel;
    }

    let limit: number | undefined;
    if (req.query.limit !== undefined) {
      const parsedLimit = Number(req.query.limit);
      if (!Number.isFinite(parsedLimit) || parsedLimit < 1 || parsedLimit > 200) {
        return res.status(400).json({ message: 'قيمة limit يجب أن تكون رقماً بين 1 و 200' });
      }
      limit = Math.floor(parsedLimit);
    }

    const result = await getChurnRiskAnalysis({ riskFilter, limit, shiftFilter });
    return res.json({
      success: true,
      data: result,
    });
  } catch (err: any) {
    console.error('[AI Controller] getChurnRisk error:', err?.message || err);
    return res.status(500).json({ message: 'فشل تحميل تحليل مخاطر التسرب' });
  }
};

/**
 * GET /api/ai/peak-hours
 * Returns weekday/hour attendance patterns, busiest/quietest slots, and 7-day forecast.
 */
export const getPeakHours = async (req: Request, res: Response): Promise<any> => {
  try {
    const cashier: AuthCashier = (req as any).cashier;
    const shiftFilter = getShiftFilter(cashier);

    let days = 60;
    if (req.query.days !== undefined) {
      const parsedDays = Number(req.query.days);
      if (!Number.isFinite(parsedDays) || parsedDays < 14 || parsedDays > 180) {
        return res.status(400).json({ message: 'قيمة days يجب أن تكون رقماً بين 14 و 180' });
      }
      days = Math.floor(parsedDays);
    }

    const result = await getPeakHoursAnalysis({ days, shiftFilter });
    return res.json({
      success: true,
      data: result,
    });
  } catch (err: any) {
    console.error('[AI Controller] getPeakHours error:', err?.message || err);
    return res.status(500).json({ message: 'فشل تحميل تحليل ساعات الذروة' });
  }
};
