import OpenAI from 'openai';
import dayjs from 'dayjs';
import { ENV } from './env.js';
import { parseNaturalToUTCISO } from './dates.js';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
const __dirname = fileURLToPath(new URL('.', import.meta.url));
const prompts = JSON.parse(readFileSync(join(__dirname, 'prompts.json'), 'utf8'));
// no z import needed; use schema validation directly
let openaiClientSingleton = null;
function getOpenAI() {
    if (openaiClientSingleton)
        return openaiClientSingleton;
    if (!ENV.OPENAI_API_KEY)
        throw new Error('OPENAI_API_KEY missing');
    openaiClientSingleton = new OpenAI({ apiKey: ENV.OPENAI_API_KEY });
    return openaiClientSingleton;
}
export async function chatText(args) {
    if (!ENV.OPENAI_API_KEY)
        return { text: '' };
    const openai = getOpenAI();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), args.timeoutMs ?? 15000);
    try {
        const res = await openai.chat.completions.create({
            model: args.model ?? 'gpt-4o-mini',
            messages: args.messages,
            temperature: args.temperature ?? 0.2,
            max_tokens: args.maxTokens
        }, { signal: controller.signal });
        const text = res.choices[0]?.message?.content ?? '';
        return { text };
    }
    finally {
        clearTimeout(timeout);
    }
}
export async function chatJSON(args) {
    if (!ENV.OPENAI_API_KEY)
        return { object: null, text: '' };
    const openai = getOpenAI();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), args.timeoutMs ?? 15000);
    try {
        const res = await openai.chat.completions.create({
            model: args.model ?? 'gpt-4o-mini',
            response_format: { type: 'json_object' },
            messages: args.messages,
            temperature: args.temperature ?? 0.1,
            max_tokens: args.maxTokens
        }, { signal: controller.signal });
        const text = res.choices[0]?.message?.content ?? '';
        let object = null;
        try {
            object = JSON.parse(text);
        }
        catch { }
        return { object, text };
    }
    finally {
        clearTimeout(timeout);
    }
}
function buildIntentSystemPrompt() {
    const { system, priorityPolicy } = prompts;
    const goals = system.goals.map((goal) => `- ${goal}`).join('\n');
    const dateTimeRules = system.dateTimeRules.map((rule) => `- ${rule}`).join('\n');
    const schemas = system.schemas.join('\n');
    const rules = system.rules.map((rule) => `- ${rule}`).join('\n');
    const responseExamples = system.responseExamples.map((ex) => `  for example: "${ex.input}" the response would be "${ex.output}"`).join('\n');
    return `${system.role}

Goals:
${goals}

Date/Time rules:
${dateTimeRules}

Schema (one of):
${schemas}

Rules:
${rules}
${responseExamples}

Priority policy (JSON). Use this strictly to set urgency and importance:
${JSON.stringify(priorityPolicy, null, 2)}`;
}
export async function generateIntent(args) {
    const text = args.message.trim().toLowerCase();
    if (!ENV.OPENAI_API_KEY) {
        if (/^help|menu$/.test(text))
            return { intent: 'noopAction' };
        if (/^tasks|list|show tasks$/.test(text))
            return { intent: 'requestInfoAction', payload: { message: "I can't show your tasks without the API key. Try asking me to save a task or set a reminder!" } };
        // simple small-talk when not scheduling and no API key
        if (/^(hi|hello|hey|yo|sup|how are you|what's up)/.test(text)) {
            return { intent: 'chatAction', payload: { message: "Hey! I'm your task buddy. Tell me what you're up to or ask me to remind you of something." } };
        }
        if (text.startsWith('remind') || text.includes('remind me')) {
            const m = text.match(/remind me to (.+?)(?: (on|at|by) .+)?$/);
            const description = m?.[1]?.trim() || args.message;
            const hasDateWord = /(tomorrow|today|on \w+day|at \d|by \d|next \w+)/.test(text);
            if (!hasDateWord) {
                return {
                    intent: 'requestInfoAction',
                    payload: { message: 'When should I remind you? (e.g., "tomorrow 6pm")' }
                };
            }
            const payload = {
                id: null,
                userPhone: args.userPhone,
                description,
                urgency: 'low',
                importance: 'low',
                dueDate: null,
                createdAt: args.nowISO,
                status: 'pending'
            };
            return { intent: 'dbAction', payload };
        }
        return { intent: 'chatAction', payload: { message: "Got it! If you'd like, I can also save tasks and reminders. What are you working on?" } };
    }
    const messages = [
        { role: 'system', content: buildIntentSystemPrompt() }
    ];
    for (const m of args.history ?? [])
        messages.push(m);
    messages.push({ role: 'user', content: JSON.stringify({ message: args.message, userPhone: args.userPhone, nowISO: args.nowISO }) });
    const { object, text: rawText } = await chatJSON({ messages, temperature: 0.2 });
    // Post-process and sanitize model output to our schema
    try {
        const intent = normalizeIntent(object, args);
        if (intent)
            return intent;
        // eslint-disable-next-line no-console
        console.warn('LLM normalize failed, raw:', rawText);
    }
    catch (e) {
        // eslint-disable-next-line no-console
        console.warn('LLM error normalizing:', e);
    }
    // Fall back to small-talk chat if nothing matched
    return { intent: 'chatAction', payload: { message: "Let's chat! Tell me what you're working on or ask me anything about productivity." } };
}
function normalizeIntent(object, ctx) {
    if (!object || typeof object !== 'object')
        return null;
    const intent = String(object.intent || '').trim();
    if (intent === 'dbAction') {
        const p = object.payload || {};
        const urgent = inferUrgent(p, ctx);
        const important = inferImportant(p, ctx);
        // Use the provided description or fall back to the original message
        // Remove time-related words to get a cleaner task description
        let description = String(p.description || ctx.message).trim();
        // Clean up the description by removing time-related phrases and boilerplate
        description = description
            // remove leading boilerplate but keep natural language
            .replace(/^\s*(i\s+(need|have|want|got|gotta|should)\s+to\s+|please\s+|can you\s+|could you\s+|remind me to\s+)/i, '')
            // remove common time words
            .replace(/\b(tomorrow|today|tonight|next week|next month|this (morning|afternoon|evening|night))\b/gi, '')
            // remove explicit time patterns
            .replace(/\b(at\s+)?\d{1,2}:\d{2}(\s?(am|pm))?\b/gi, '')
            .replace(/\b\d{1,2}(am|pm)\b/gi, '')
            .replace(/\s+/g, ' ')
            .trim();
        // If description is empty after cleanup, use a more natural version of the original
        if (!description) {
            description = ctx.message
                .replace(/\b(tomorrow|today|tonight|next week|next month|this (morning|afternoon|evening|night))\b/gi, '')
                .replace(/\b(at\s+)?\d{1,2}:\d{2}(\s?(am|pm))?\b/gi, '')
                .replace(/\b\d{1,2}(am|pm)\b/gi, '')
                .replace(/\s+/g, ' ')
                .trim();
        }
        const dueDateRaw = p.dueDate;
        const dueDate = normalizeDate(dueDateRaw, ctx); // may be null
        const status = normalizeStatus(p.status);
        const payload = {
            id: p.id ?? null,
            userPhone: ctx.userPhone,
            description,
            urgency: urgent ? 'high' : 'low',
            importance: important ? 'high' : 'low',
            dueDate,
            createdAt: ctx.nowISO,
            status,
            response: p.response || `Perfect! I've saved your task: ${description}.`
        };
        return { intent: 'dbAction', payload };
    }
    if (intent === 'schedulerAction') {
        const p = object.payload || {};
        const runAt = normalizeDate(p.runAt, ctx);
        if (!runAt)
            return null;
        const payload = {
            id: p.id,
            taskId: Number(p.taskId),
            userPhone: ctx.userPhone,
            runAt,
            sentAt: null,
            response: p.response || `Okay! I'll remind you ${dayjs(runAt).format('HH:mm DD/MM/YYYY')}.`
        };
        return { intent: 'schedulerAction', payload };
    }
    if (intent === 'requestInfoAction') {
        const msg = String(object.payload?.message || 'Can you provide more details?').trim();
        return { intent: 'requestInfoAction', payload: { message: msg } };
    }
    if (intent === 'chatAction') {
        const msg = String(object.payload?.message || '').trim();
        if (!msg)
            return { intent: 'chatAction', payload: { message: "I'm here! How can I help today?" } };
        return { intent: 'chatAction', payload: { message: msg } };
    }
    if (intent === 'listTasksAction') {
        const msg = String(object.payload?.message || 'Here are your tasks:').trim();
        return { intent: 'listTasksAction', payload: { message: msg } };
    }
    if (intent === 'noopAction')
        return { intent: 'noopAction' };
    return null;
}
function inferUrgent(p, ctx) {
    const text = `${p.description ?? ''} ${ctx.message}`.toLowerCase();
    const hasKeyword = /\b(rent|bill|payment|deadline|due|overdue|asap|urgent|now|immediately|electricity|gas|water|internet|phone|insurance)\b/.test(text);
    const due = p.dueDate ?? tryParse(ctx.message);
    if (hasKeyword)
        return true;
    if (due) {
        const diffMs = dayjs(due).diff(dayjs(ctx.nowISO));
        if (diffMs <= 24 * 60 * 60 * 1000)
            return true;
    }
    return false;
}
function inferImportant(p, ctx) {
    const text = `${p.description ?? ''} ${ctx.message}`.toLowerCase();
    return /\b(rent|tax|invoice|bill|payment|deadline|submission|exam|doctor|dentist|meeting|client|flight|train|electricity|gas|water|internet|phone|insurance|mortgage|credit|loan)\b/.test(text);
}
function normalizeStatus(s) {
    const v = String(s || '').toLowerCase();
    return v === 'completed' || v === 'cancelled' ? v : 'pending';
}
function normalizeDate(value, ctx) {
    if (!value)
        return tryParse(ctx.message);
    const str = String(value);
    // ISO quick check
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(.\d+)?Z$/.test(str))
        return str;
    return tryParse(str);
}
function tryParse(s) {
    try {
        return parseNaturalToUTCISO(s, ENV.DEFAULT_TZ);
    }
    catch {
        return null;
    }
}
//# sourceMappingURL=llm.js.map