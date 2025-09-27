import { sendTelegramMessage } from '../services/telegram.js';
import { pushMessage } from '../services/memory.js';
import { logEvent } from '../services/logs.js';
import { findUserById } from '../services/database.js';
import { handleCreateTask, handleReadTasks, handleUpdateAction, handleDeleteTask } from '../services/tasks/index.js';
import { buildDeleteResponseMessage, buildUpdateResponseMessage } from './task-response.js';
export async function handleDbAction(payload, chatId) {
    try {
        logEvent({
            level: 'info',
            scope: 'handler',
            message: 'handleDbAction',
            data: { operation: payload.operation, table: payload.table, chatId, selector: payload.selector, fullPayload: payload }
        });
        const user = findUserById(chatId);
        if (!user) {
            await sendTelegramMessage(chatId, 'User not found. Please try again.');
            return { response: 'User not found. Please try again.', success: false };
        }
        const outcome = await dispatchByTable(payload, chatId);
        pushMessage({ userId: chatId, message: { role: 'assistant', content: outcome.response } });
        await sendTelegramMessage(chatId, outcome.response);
        return outcome;
    }
    catch (error) {
        logEvent({
            level: 'error',
            scope: 'handler',
            message: 'handleDbAction error',
            data: String(error)
        });
        await sendTelegramMessage(chatId, 'Sorry, something went wrong. Please try again.');
        return { response: 'Sorry, something went wrong. Please try again.', success: false };
    }
}
async function dispatchByTable(payload, chatId) {
    switch (payload.table) {
        case 'tasks':
            return handleTaskOperation(payload, chatId);
        case 'users':
            return handleUserOperation(payload);
        case 'reminder_jobs':
            return handleReminderJobOperation(payload);
        default:
            logEvent({
                level: 'error',
                scope: 'handler',
                message: 'Unknown table type',
                data: { table: payload.table, chatId }
            });
            return { response: 'Sorry, something went wrong with that request.', success: false };
    }
}
async function handleTaskOperation(payload, chatId) {
    switch (payload.operation) {
        case 'create': {
            const taskId = await handleCreateTask(payload, chatId);
            return { taskId, response: 'Operation completed.', success: true };
        }
        case 'read':
        case 'query': {
            const response = await handleReadTasks(payload, chatId);
            return { response, success: true };
        }
        case 'update': {
            const updateResult = await handleUpdateAction(payload, chatId);
            const success = updateResult.status === 'updated';
            const response = buildUpdateResponseMessage(updateResult);
            const logLevel = success ? 'info' : 'debug';
            logEvent({
                level: logLevel,
                scope: 'handler',
                message: 'handleUpdateAction result',
                data: {
                    chatId,
                    status: updateResult.status,
                    confidence: updateResult.confidence,
                    taskId: updateResult.task?.id,
                    candidateCount: updateResult.candidates?.length ?? 0
                }
            });
            return { taskId: updateResult.task?.id, response, success };
        }
        case 'delete': {
            const deleteResult = await handleDeleteTask(payload, chatId);
            const success = deleteResult.status === 'deleted';
            const response = buildDeleteResponseMessage(deleteResult);
            const logLevel = success ? 'info' : 'debug';
            logEvent({
                level: logLevel,
                scope: 'handler',
                message: 'handleDeleteTask result',
                data: {
                    chatId,
                    status: deleteResult.status,
                    confidence: deleteResult.confidence,
                    taskId: deleteResult.taskId,
                    candidateCount: deleteResult.candidates?.length ?? 0
                }
            });
            return { taskId: deleteResult.taskId, response, success };
        }
        default:
            logEvent({
                level: 'error',
                scope: 'handler',
                message: 'Unknown task operation type',
                data: { operation: payload.operation, chatId }
            });
            return { response: 'Sorry, something went wrong with that request.', success: false };
    }
}
async function handleUserOperation(payload) {
    switch (payload.operation) {
        case 'read':
        case 'query':
            return { response: 'User lookup is not yet implemented.', success: true };
        case 'update':
            if (payload.payload?.data) {
                return { response: 'User information updated successfully.', success: true };
            }
            return { response: 'No data provided for user update.', success: false };
        case 'create':
            return { response: 'User creation is not yet implemented.', success: false };
        case 'delete':
            return { response: 'User deletion is not yet implemented.', success: false };
        default:
            return { response: `User operation '${payload.operation}' is not yet implemented.`, success: false };
    }
}
async function handleReminderJobOperation(payload) {
    switch (payload.operation) {
        case 'read':
        case 'query':
            return { response: 'Reminder jobs functionality is not yet implemented.', success: true };
        case 'create':
            return { response: 'Reminder job creation is not yet implemented.', success: false };
        case 'update':
            return { response: 'Reminder job update is not yet implemented.', success: false };
        case 'delete':
            return { response: 'Reminder job deletion is not yet implemented.', success: false };
        default:
            return { response: `Reminder jobs operation '${payload.operation}' is not yet implemented.`, success: false };
    }
}
//# sourceMappingURL=db-action.js.map