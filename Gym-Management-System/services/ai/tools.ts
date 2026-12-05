// ============================================================
// Tool definitions for Anthropic API (tool_use / function-calling)
// Strictly READ-ONLY analytical tools — the model never generates DB queries.
// ============================================================
import Anthropic from '@anthropic-ai/sdk';
import { FunctionDeclaration } from '@google/genai';

export const AI_TOOLS: Anthropic.Tool[] = [
  {
    name: 'getSalesSummary',
    description: 'يجيب ملخص مبيعات المتجر (الكاشير/POS) في فترة زمنية محددة، مقسمة بالأيام أو الأسابيع أو الشهور مع الإجمالي.',
    input_schema: {
      type: 'object',
      properties: {
        from: { type: 'string', description: 'تاريخ البداية بصيغة YYYY-MM-DD' },
        to: { type: 'string', description: 'تاريخ النهاية بصيغة YYYY-MM-DD' },
        groupBy: {
          type: 'string',
          enum: ['day', 'week', 'month'],
          description: 'طريقة التجميع: day أو week أو month',
        },
      },
      required: ['from', 'to', 'groupBy'],
    },
  },
  {
    name: 'getTopProducts',
    description: 'يجيب أكتر منتجات المتجر مبيعاً (الكمية والإيراد) في فترة زمنية.',
    input_schema: {
      type: 'object',
      properties: {
        from: { type: 'string', description: 'تاريخ البداية YYYY-MM-DD' },
        to: { type: 'string', description: 'تاريخ النهاية YYYY-MM-DD' },
        limit: { type: 'number', description: 'عدد المنتجات المطلوب عرضها (من 1 إلى 20)، الافتراضي 5' },
      },
      required: ['from', 'to'],
    },
  },
  {
    name: 'getAttendanceStats',
    description: 'يجيب إحصائيات حضور الأعضاء في فترة زمنية (إجمالي الزيارات، الأعضاء الفريدين، التوزيع حسب الشفت وطريقة الدخول).',
    input_schema: {
      type: 'object',
      properties: {
        from: { type: 'string', description: 'تاريخ البداية YYYY-MM-DD' },
        to: { type: 'string', description: 'تاريخ النهاية YYYY-MM-DD' },
      },
      required: ['from', 'to'],
    },
  },
  {
    name: 'getExpiringSubscriptions',
    description: 'يجيب العدد الإجمالي وقائمة بأبرز الاشتراكات النشطة اللي هتنتهي اليوم (days=0) أو خلال عدد أيام قادم (1-30).',
    input_schema: {
      type: 'object',
      properties: {
        days: { type: 'number', description: 'عدد الأيام القادمة (0 لليوم فقط، أو من 1 إلى 30)' },
      },
      required: ['days'],
    },
  },
  {
    name: 'getNewMembers',
    description: 'يجيب عدد وأسماء أحدث الأعضاء المسجلين. لو المستخدم محددش فترة زمنية تقدر تسيب from و to فاضيين أو تستخدم limit لجلب أحدث الأعضاء.',
    input_schema: {
      type: 'object',
      properties: {
        from: { type: 'string', description: 'تاريخ البداية YYYY-MM-DD (اختياري)' },
        to: { type: 'string', description: 'تاريخ النهاية YYYY-MM-DD (اختياري)' },
        limit: { type: 'number', description: 'عدد أسماء أحدث الأعضاء المطلوب عرضها (1-20)، الافتراضي 10' },
      },
      required: [],
    },
  },
  {
    name: 'getRevenueComparison',
    description: 'يقارن إجمالي إيرادات الجيم (الاشتراكات + التجديدات + الحصص الفردية + مبيعات المتجر) والمصروفات وصافي الربح بين فترتين زمنيتين.',
    input_schema: {
      type: 'object',
      properties: {
        periodA_from: { type: 'string', description: 'بداية الفترة الأولى YYYY-MM-DD (مثلاً الفترة الحالية)' },
        periodA_to: { type: 'string', description: 'نهاية الفترة الأولى YYYY-MM-DD' },
        periodB_from: { type: 'string', description: 'بداية الفترة الثانية YYYY-MM-DD (مثلاً الفترة السابقة)' },
        periodB_to: { type: 'string', description: 'نهاية الفترة الثانية YYYY-MM-DD' },
      },
      required: ['periodA_from', 'periodA_to', 'periodB_from', 'periodB_to'],
    },
  },
];

/** Reuse the single tool schema list for Google Gemini Function Calling */
export const GEMINI_FUNCTION_DECLARATIONS: FunctionDeclaration[] = AI_TOOLS.map((tool) => ({
  name: tool.name,
  description: tool.description,
  parametersJsonSchema: tool.input_schema,
}));
