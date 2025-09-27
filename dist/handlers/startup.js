import { sendTelegramMessage } from '../services/telegram.js';
import { pushMessage } from '../services/memory.js';
import { logEvent } from '../services/logs.js';
import { findUserById, listPendingTasksForUser } from '../services/database.js';
export async function handleStartupAction(chatId) {
    try {
        const user = findUserById(chatId);
        const isNewUser = !user;
        if (isNewUser) {
            const welcomeMessage = `Welcome to Bro-Bot!\n\nI'm your personal task assistant. I can help you:\n- Create and manage tasks\n- Set reminders and due dates\n- List and organize your tasks\n- Chat about your plans\n\nTry saying something like:\n- "Add a task to buy groceries"\n- "Show me my tasks"\n- "Remind me to call mom tomorrow at 3pm"`;
            await sendTelegramMessage(chatId, welcomeMessage);
        }
        else {
            const tasks = listPendingTasksForUser(chatId);
            const taskCount = tasks.length;
            const welcomeBack = `Welcome back! You have ${taskCount} pending task${taskCount === 1 ? '' : 's'}.\n\nWhat can I help you with today?`;
            await sendTelegramMessage(chatId, welcomeBack);
        }
        pushMessage({
            userId: chatId,
            message: {
                role: 'assistant',
                content: isNewUser ? 'Welcome message sent to new user' : 'Welcome back message sent'
            }
        });
        logEvent({
            level: 'info',
            scope: 'handler',
            message: 'startupAction',
            data: { chatId, isNewUser }
        });
    }
    catch (error) {
        logEvent({
            level: 'error',
            scope: 'handler',
            message: 'handleStartupAction error',
            data: String(error)
        });
        await sendTelegramMessage(chatId, 'Hello! I\'m your task assistant. How can I help you today?');
    }
}
//# sourceMappingURL=startup.js.map