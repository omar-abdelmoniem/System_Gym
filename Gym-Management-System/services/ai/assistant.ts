// ============================================================
// AI Reports Assistant Service — Multi-Provider Tool-Use Loop
// Default: Google Gemini (Free Tier) | Optional: Anthropic Claude
// Reads live gym data strictly through validated read-only tools.
// ============================================================
import Anthropic from '@anthropic-ai/sdk';
import { GoogleGenAI, Content, Part } from '@google/genai';
import { AI_CONFIG, getAnthropicApiKey, getGeminiApiKey } from '../../config/ai';
import { AI_TOOLS, GEMINI_FUNCTION_DECLARATIONS } from './tools';
import { executeTool } from './toolExecutor';
import { getBusinessDateString, getCairoNow } from '../../utils/businessDay';

export class AiConfigError extends Error {
  statusCode = 503;
  constructor(message: string) {
    super(message);
    this.name = 'AiConfigError';
  }
}

export interface ToolCallLogEntry {
  tool: string;
  input: Record<string, unknown>;
  durationMs: number;
  success: boolean;
  error?: string;
}

export interface AskAssistantResult {
  answer: string;
  provider: string;
  model: string;
  iterations: number;
  toolsUsed: ToolCallLogEntry[];
  usage: {
    inputTokens: number;
    outputTokens: number;
  };
}

let cachedAnthropic: { apiKey: string; client: Anthropic } | null = null;
let cachedGemini: { apiKey: string; client: GoogleGenAI } | null = null;

function getAnthropicClient(): Anthropic {
  const apiKey = getAnthropicApiKey();
  if (!apiKey) {
    throw new AiConfigError('مفتاح ANTHROPIC_API_KEY غير مضبوط في ملف .env الخاص بالسيرفر.');
  }
  if (!cachedAnthropic || cachedAnthropic.apiKey !== apiKey) {
    cachedAnthropic = { apiKey, client: new Anthropic({ apiKey }) };
  }
  return cachedAnthropic.client;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new AiConfigError(
      'مفتاح GEMINI_API_KEY غير مضبوط في ملف .env الخاص بالسيرفر. أنشئ مفتاحاً مجانياً من aistudio.google.com/apikey وضعه في .env.'
    );
  }
  if (!cachedGemini || cachedGemini.apiKey !== apiKey) {
    cachedGemini = { apiKey, client: new GoogleGenAI({ apiKey }) };
  }
  return cachedGemini.client;
}

function buildSystemPrompt(): string {
  const cairoNow = getCairoNow();
  const businessDate = getBusinessDateString();
  const cairoToday = `${cairoNow.getFullYear()}-${String(cairoNow.getMonth() + 1).padStart(2, '0')}-${String(cairoNow.getDate()).padStart(2, '0')}`;
  const arabicDay = cairoNow.toLocaleDateString('ar-EG', { weekday: 'long' });

  return `أنت مساعد ذكي ودود ومحلل تقارير لنظام إدارة جيم (Gym Management System) في مصر.
التاريخ الحالي في القاهرة: ${cairoToday} (${arabicDay})، ويوم العمل الحالي (Business Day): ${businessDate}.
العملة الرسمية هي الجنيه المصري (ج.م / EGP).

قواعد صارمة:
1. اعتمد دائماً على الأدوات (Tools) المتاحة لجلب الأرقام الحقيقية من قاعدة البيانات. ممنوع تماماً تخمين أو اختراع أي رقم.
2. إذا طلب المستخدم فترة نسبية مثل "النهارده" أو "الشهر ده" أو "الشهر اللي فات" أو "الأسبوع الجاي"، حوّلها لتواريخ YYYY-MM-DD دقيقة بناءً على تاريخ القاهرة الحالي.
3. أجب بنفس لغة سؤال المستخدم:
   - لو السؤال بالعربي (أو مصري): أجب بالعامية المصرية الودودة والمهنية، مختصراً وواضحاً.
   - لو السؤال بالإنجليزي: أجب بإنجليزية واضحة ومختصرة.
4. نسّق الأرقام بوضوح (مثل: 15,400 ج.م أو 42 عضو)، واستخدم نقاط قصيرة عند عرض قوائم.
5. الأدوات للقراءة فقط: إذا طلب المستخدم تعديل أو حذف بيانات، اعتذر بلطف ووضّح أن صلاحيات المساعد للاستعلام والتحليل فقط.`;
}

async function runToolSafely(
  name: string,
  input: Record<string, unknown>,
  toolsUsed: ToolCallLogEntry[]
): Promise<{ success: true; data: unknown } | { success: false; error: string }> {
  const toolStart = Date.now();
  try {
    const data = await executeTool(name, input);
    toolsUsed.push({
      tool: name,
      input,
      durationMs: Date.now() - toolStart,
      success: true,
    });
    return { success: true, data };
  } catch (err: any) {
    const errorMsg = err?.message || 'فشل تنفيذ الأداة';
    toolsUsed.push({
      tool: name,
      input,
      durationMs: Date.now() - toolStart,
      success: false,
      error: errorMsg,
    });
    return { success: false, error: errorMsg };
  }
}

// ── Google Gemini Provider ────────────────────────────────────
async function askWithGemini(
  question: string,
  systemPrompt: string
): Promise<AskAssistantResult> {
  const ai = getGeminiClient();
  const toolsUsed: ToolCallLogEntry[] = [];
  const contents: Content[] = [{ role: 'user', parts: [{ text: question }] }];

  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let iterations = 0;
  let finalAnswer = '';

  while (iterations < AI_CONFIG.maxIterations) {
    iterations += 1;

    const response = await ai.models.generateContent({
      model: AI_CONFIG.geminiModel,
      contents,
      config: {
        systemInstruction: systemPrompt,
        maxOutputTokens: AI_CONFIG.maxTokens,
        tools: [{ functionDeclarations: GEMINI_FUNCTION_DECLARATIONS }],
      },
    });

    totalInputTokens += response.usageMetadata?.promptTokenCount || 0;
    totalOutputTokens += response.usageMetadata?.candidatesTokenCount || 0;

    const calls = response.functionCalls || [];
    if (calls.length === 0) {
      finalAnswer = (response.text || '').trim();
      break;
    }

    // Preserve model turn (including function calls & any thoughtSignature)
    const modelContent = response.candidates?.[0]?.content;
    if (modelContent) {
      contents.push(modelContent);
    }

    const responseParts: Part[] = await Promise.all(
      calls.map(async (call) => {
        const fnName = call.name || '';
        const fnInput = (call.args || {}) as Record<string, unknown>;
        const result = await runToolSafely(fnName, fnInput, toolsUsed);

        return {
          functionResponse: {
            id: call.id,
            name: fnName,
            response: result.success
              ? { output: result.data }
              : { error: result.error },
          },
        };
      })
    );

    contents.push({ role: 'user', parts: responseParts });
  }

  if (!finalAnswer) {
    const synthesis = await ai.models.generateContent({
      model: AI_CONFIG.geminiModel,
      contents: [
        ...contents,
        {
          role: 'user',
          parts: [{ text: 'من فضلك لخّص النتيجة النهائية بناءً على البيانات المتوفرة حتى الآن.' }],
        },
      ],
      config: {
        systemInstruction: systemPrompt,
        maxOutputTokens: AI_CONFIG.maxTokens,
      },
    });
    totalInputTokens += synthesis.usageMetadata?.promptTokenCount || 0;
    totalOutputTokens += synthesis.usageMetadata?.candidatesTokenCount || 0;
    finalAnswer = (synthesis.text || '').trim() || 'عذراً، لم أتمكن من صياغة إجابة كاملة الآن.';
  }

  return {
    answer: finalAnswer,
    provider: 'gemini',
    model: AI_CONFIG.geminiModel,
    iterations,
    toolsUsed,
    usage: {
      inputTokens: totalInputTokens,
      outputTokens: totalOutputTokens,
    },
  };
}

// ── Anthropic Claude Provider ─────────────────────────────────
function extractAnthropicText(blocks: Anthropic.ContentBlock[]): string {
  return blocks
    .filter((b): b is Anthropic.TextBlock => b.type === 'text')
    .map((b) => b.text)
    .join('\n')
    .trim();
}

async function askWithAnthropic(
  question: string,
  systemPrompt: string
): Promise<AskAssistantResult> {
  const client = getAnthropicClient();
  const toolsUsed: ToolCallLogEntry[] = [];
  const messages: Anthropic.MessageParam[] = [{ role: 'user', content: question }];

  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let iterations = 0;
  let finalAnswer = '';

  while (iterations < AI_CONFIG.maxIterations) {
    iterations += 1;

    const response = await client.messages.create({
      model: AI_CONFIG.anthropicModel,
      max_tokens: AI_CONFIG.maxTokens,
      system: systemPrompt,
      tools: AI_TOOLS,
      messages,
    });

    totalInputTokens += response.usage?.input_tokens || 0;
    totalOutputTokens += response.usage?.output_tokens || 0;

    const toolUseBlocks = response.content.filter(
      (block): block is Anthropic.ToolUseBlock => block.type === 'tool_use'
    );

    if (toolUseBlocks.length === 0 || response.stop_reason === 'end_turn') {
      finalAnswer = extractAnthropicText(response.content);
      break;
    }

    messages.push({
      role: 'assistant',
      content: response.content as Anthropic.ContentBlockParam[],
    });

    const toolResults: Anthropic.ToolResultBlockParam[] = await Promise.all(
      toolUseBlocks.map(async (toolBlock) => {
        const toolInput = (toolBlock.input || {}) as Record<string, unknown>;
        const result = await runToolSafely(toolBlock.name, toolInput, toolsUsed);

        return result.success
          ? {
              type: 'tool_result' as const,
              tool_use_id: toolBlock.id,
              content: JSON.stringify(result.data),
            }
          : {
              type: 'tool_result' as const,
              tool_use_id: toolBlock.id,
              is_error: true,
              content: JSON.stringify({ error: result.error }),
            };
      })
    );

    messages.push({ role: 'user', content: toolResults });
  }

  if (!finalAnswer) {
    const synthesis = await client.messages.create({
      model: AI_CONFIG.anthropicModel,
      max_tokens: AI_CONFIG.maxTokens,
      system: systemPrompt,
      messages: [
        ...messages,
        {
          role: 'user',
          content: 'من فضلك لخّص النتيجة النهائية بناءً على البيانات المتوفرة حتى الآن.',
        },
      ],
    });
    totalInputTokens += synthesis.usage?.input_tokens || 0;
    totalOutputTokens += synthesis.usage?.output_tokens || 0;
    finalAnswer = extractAnthropicText(synthesis.content) || 'عذراً، لم أتمكن من صياغة إجابة كاملة الآن.';
  }

  return {
    answer: finalAnswer,
    provider: 'anthropic',
    model: AI_CONFIG.anthropicModel,
    iterations,
    toolsUsed,
    usage: {
      inputTokens: totalInputTokens,
      outputTokens: totalOutputTokens,
    },
  };
}

// ── Unified Public Entrypoint ─────────────────────────────────
export async function askReportsAssistant(params: {
  question: string;
  adminId?: string;
  adminName?: string;
}): Promise<AskAssistantResult> {
  const startTime = Date.now();
  const question = params.question.trim();
  const systemPrompt = buildSystemPrompt();

  const result =
    AI_CONFIG.provider === 'anthropic'
      ? await askWithAnthropic(question, systemPrompt)
      : await askWithGemini(question, systemPrompt);

  // Structured audit log (question + tools called — never log secrets)
  console.info(
    '[AI Audit]',
    JSON.stringify({
      ts: new Date().toISOString(),
      adminId: params.adminId || 'unknown',
      adminName: params.adminName || 'unknown',
      provider: result.provider,
      model: result.model,
      question: question.slice(0, 200),
      iterations: result.iterations,
      toolsCalled: result.toolsUsed.map((t) => ({
        tool: t.tool,
        input: t.input,
        durationMs: t.durationMs,
        success: t.success,
      })),
      totalDurationMs: Date.now() - startTime,
    })
  );

  return result;
}
