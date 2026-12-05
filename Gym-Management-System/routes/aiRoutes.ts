// ============================================================
// AI Routes — /api/ai/*
// All routes require JWT authentication; /ask is admin-only + rate-limited.
// ============================================================
import express from 'express';
import rateLimit from 'express-rate-limit';
import { protect, adminOnly } from '../middleware/auth';
import { AI_CONFIG } from '../config/ai';
import { askAssistant, getChurnRisk, getPeakHours } from '../controllers/aiController';

const router = express.Router();

// Protect /api/ai/ask against cost spikes / abuse
const aiAskRateLimiter = rateLimit({
  windowMs: AI_CONFIG.rateLimitWindowMs,
  limit: AI_CONFIG.rateLimitPerMinute,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: {
    message: `تم تجاوز الحد المسموح للأسئلة (${AI_CONFIG.rateLimitPerMinute} طلبات في الدقيقة). حاول مرة أخرى بعد دقيقة.`,
  },
});

router.use(protect);

router.post('/ask', adminOnly, aiAskRateLimiter, askAssistant);
router.get('/churn-risk', getChurnRisk);
router.get('/peak-hours', getPeakHours);

export default router;
