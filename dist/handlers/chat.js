import { sendTelegramMessage } from '../services/telegram.js';
import { pushMessage } from '../services/memory.js';
import { logEvent } from '../services/logs.js';
export async function handleChatAction(payload, chatId, originalMessage) {
    try {
        const reply = payload.message;
        pushMessage({ userId: chatId, message: { role: 'assistant', content: reply } });
        logEvent({
            level: 'info',
            scope: 'reply',
            message: 'chatAction',
            data: { reply, originalMessage }
        });
        await sendTelegramMessage(chatId, reply);
    }
    catch (error) {
        logEvent({
            level: 'error',
            scope: 'handler',
            message: 'handleChatAction error',
            data: String(error)
        });
        await sendTelegramMessage(chatId, 'Sorry, something went wrong. Please try again.');
    }
}
//# sourceMappingURL=chat.js.map