import { sendTelegramMessage } from '../services/telegram.js';
import { pushMessage } from '../services/memory.js';
import { logEvent } from '../services/logs.js';
export async function handleRequestInfoAction(payload, chatId) {
    try {
        await sendTelegramMessage(chatId, payload.message);
        pushMessage({ userId: chatId, message: { role: 'assistant', content: payload.message } });
        logEvent({
            level: 'info',
            scope: 'handler',
            message: 'requestInfoAction - awaiting user response',
            data: { chatId, question: payload.message }
        });
    }
    catch (error) {
        logEvent({
            level: 'error',
            scope: 'handler',
            message: 'handleRequestInfoAction error',
            data: String(error)
        });
        await sendTelegramMessage(chatId, 'Sorry, something went wrong. Please try again.');
    }
}
//# sourceMappingURL=request-info.js.map