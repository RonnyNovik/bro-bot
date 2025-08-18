import express from 'express';
import bodyParser from 'body-parser';
import path from 'path';
import { fileURLToPath } from 'url';
import { ENV } from './config/environment.js';
import { bot, initializeBot } from './services/telegram.js';
import { sendTelegramMessage } from './services/telegram.js';
import { upsertUser } from './services/database.js';
import { generateIntent } from './services/llm.js';
import { Task as TaskSchema, ReminderJob as ReminderSchema } from './types/index.js';
import { parseNaturalToUTCISO, toISOUTC } from './utils/dates.js';
import { startScheduler } from './services/scheduler.js';
import { getHistory, pushMessage } from './services/memory.js';
import { handleDbAction, handleSchedulerAction, handleListTasksAction } from './handlers/taskHandlers.js';
import { attachSSE, getLogs, logEvent } from './services/logs.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
// Trust proxy so protocol/host resolve correctly behind tunnels (ngrok/cloudflare)
app.set('trust proxy', true);
app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());
// Serve static dashboard assets from /public
app.use(express.static(path.join(__dirname, '../public')));
// Serve the dashboard at /debug
app.get('/debug', (_req, res) => {
    res.sendFile(path.join(__dirname, '../public/index.html'));
});
app.get('/', (_, res) => res.send('OK'));
// Debugging dashboard endpoints
app.get('/debug/logs', (req, res) => {
    const limit = Number(req.query.limit ?? 200);
    res.json({ logs: getLogs(limit) });
});
app.get('/debug/stream', attachSSE);
// Telegram webhook endpoint
app.post('/webhook', async (req, res) => {
    try {
        await bot.handleUpdate(req.body);
        res.sendStatus(200);
    }
    catch (error) {
        logEvent({ level: 'error', scope: 'webhook', message: 'Webhook error', data: String(error) });
        console.error('Webhook error:', error);
        res.sendStatus(500);
    }
});
// Telegram bot message handler
bot.on('message', async (ctx) => {
    const chatId = ctx.message.chat.id.toString();
    const body = ctx.message.text || '';
    logEvent({ level: 'info', scope: 'message', message: 'Incoming message', data: { chatId, body } });
    if (process.env.NODE_ENV !== 'production')
        console.log('IN', { chatId, body });
    const nowISO = toISOUTC(new Date());
    try {
        upsertUser.run({
            phone: chatId,
            timezone: ENV.DEFAULT_TZ,
            lastInteractionAt: nowISO
        });
    }
    catch (error) {
        logEvent({ level: 'error', scope: 'db', message: 'Failed to upsert user', data: String(error) });
        console.error('Failed to upsert user:', error);
        await sendTelegramMessage(chatId, 'Sorry, there was an issue with your account. Please try again.');
        return;
    }
    // Append user message to history
    pushMessage({ userPhone: chatId, message: { role: 'user', content: body } });
    let intent;
    try {
        const history = getHistory(chatId);
        intent = await generateIntent({ message: body, userPhone: chatId, nowISO, history });
        logEvent({ level: 'debug', scope: 'llm', message: 'Generated intent', data: intent });
    }
    catch (e) {
        logEvent({ level: 'error', scope: 'llm', message: 'LLM error', data: String(e) });
        console.error('LLM error:', e);
        await sendTelegramMessage(chatId, 'Sorry, something went wrong. Try again.');
        return;
    }
    // Handle different intents
    if (intent.intent === 'requestInfoAction') {
        pushMessage({ userPhone: chatId, message: { role: 'assistant', content: intent.payload.message } });
        logEvent({ level: 'info', scope: 'reply', message: 'requestInfoAction', data: intent.payload });
        await sendTelegramMessage(chatId, intent.payload.message);
        return;
    }
    if (intent.intent === 'dbAction') {
        const parsed = TaskSchema.safeParse(intent.payload);
        if (!parsed.success) {
            logEvent({ level: 'error', scope: 'validation', message: 'Task schema validation failed', data: parsed.error.flatten() });
            await sendTelegramMessage(chatId, 'I need more details to save this task.');
            return;
        }
        const task = parsed.data;
        if (!task.dueDate) {
            const guess = parseNaturalToUTCISO(body, ENV.DEFAULT_TZ);
            if (guess)
                task.dueDate = guess;
        }
        logEvent({ level: 'info', scope: 'handler', message: 'handleDbAction', data: task });
        await handleDbAction(intent, chatId, body);
        return;
    }
    if (intent.intent === 'schedulerAction') {
        const parsed = ReminderSchema.safeParse(intent.payload);
        if (!parsed.success) {
            logEvent({ level: 'error', scope: 'validation', message: 'Reminder schema validation failed', data: parsed.error.flatten() });
            await sendTelegramMessage(chatId, 'Reminder payload missing fields.');
            return;
        }
        logEvent({ level: 'info', scope: 'handler', message: 'handleSchedulerAction', data: parsed.data });
        await handleSchedulerAction(intent, chatId, body);
        return;
    }
    if (intent.intent === 'listTasksAction') {
        logEvent({ level: 'info', scope: 'handler', message: 'handleListTasksAction' });
        await handleListTasksAction(intent, chatId);
        return;
    }
    if (intent.intent === 'noopAction') {
        const help = [
            '🤖 I can:',
            '• Save tasks and reminders (e.g., "remind me to pay rent tomorrow 6pm")',
            '• Save general tasks (e.g., "save task: buy a new computer")',
            '• Update tasks (e.g., "update task 12 to high priority")',
            '• Schedule reminders (e.g., "remind me at 8am")',
            '• List tasks (e.g., "show my tasks")',
            'Reply with your task and time in natural language.'
        ].join('\n');
        pushMessage({ userPhone: chatId, message: { role: 'assistant', content: help } });
        logEvent({ level: 'info', scope: 'reply', message: 'noopAction', data: help });
        await sendTelegramMessage(chatId, help);
        return;
    }
    if (intent.intent === 'chatAction') {
        const reply = intent.payload.message;
        pushMessage({ userPhone: chatId, message: { role: 'assistant', content: reply } });
        logEvent({ level: 'info', scope: 'reply', message: 'chatAction', data: reply });
        await sendTelegramMessage(chatId, reply);
        return;
    }
    const greeting = '👋 How can I help with your tasks?';
    pushMessage({ userPhone: chatId, message: { role: 'assistant', content: greeting } });
    logEvent({ level: 'info', scope: 'reply', message: 'fallbackGreeting', data: greeting });
    await sendTelegramMessage(chatId, greeting);
});
export async function startServer() {
    try {
        // Initialize the bot first
        await initializeBot();
        // Start the server
        app.listen(ENV.PORT, () => {
            console.log(`Listening on http://localhost:${ENV.PORT}`);
            logEvent({ level: 'info', scope: 'server', message: 'Listening', data: { port: ENV.PORT } });
            startScheduler();
        });
    }
    catch (error) {
        console.error('Failed to start server:', error);
        logEvent({ level: 'error', scope: 'server', message: 'Failed to start', data: String(error) });
        process.exit(1);
    }
}
//# sourceMappingURL=app.js.map