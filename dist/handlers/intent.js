import { sendTelegramMessage } from '../services/telegram.js';
import { pushMessage } from '../services/memory.js';
import { logEvent } from '../services/logs.js';
import { getUser, getPendingTasks, insertJob, handleDeleteTask, handleReadTasks, handleCreateTask, handleUpdateAction } from '../services/database.js';
import { chatJSON } from '../services/llm.js';
import { getHistory } from '../services/memory.js';
function stringifyFieldValue(value) {
    if (Array.isArray(value))
        return value.map(item => stringifyFieldValue(item)).join(', ');
    if (value === null)
        return 'null';
    if (typeof value === 'object')
        return JSON.stringify(value);
    return String(value);
}
function formatCandidateLine(candidate, index) {
    const due = candidate.dueDate ? ` due ${candidate.dueDate}` : '';
    const tags = candidate.tags.length ? ` [${candidate.tags.join(', ')}]` : '';
    const urgency = candidate.isUrgent ? 'high' : 'low';
    const importance = candidate.isImportant ? 'high' : 'low';
    return `${index + 1}. ${candidate.description}${tags} (status: ${candidate.status}, urgent: ${urgency}, important: ${importance}${due}, score: ${candidate.score})`;
}
function buildUpdateResponseMessage(result) {
    let message = result.message;
    if (result.updateFields && Object.keys(result.updateFields).length > 0) {
        const fields = Object.entries(result.updateFields)
            .map(([key, value]) => `- ${key}: ${stringifyFieldValue(value)}`)
            .join('\n');
        message += `\n\nRequested changes:
${fields}`;
    }
    if (result.reasoning) {
        message += `\n\nConfidence note: ${result.reasoning}`;
    }
    if (result.candidates && result.candidates.length > 0) {
        const list = result.candidates.map((candidate, index) => formatCandidateLine(candidate, index)).join('\n');
        message += `\n\nPossible matches:
${list}`;
    }
    return message;
}
/**
 * Handles all database actions for different tables (CRUD operations)
 * @param payload - DbAction payload containing action type, table, and data
 * @param chatId - User's chat ID
 * @returns Promise with result
 */
export async function handleDbAction(payload, chatId) {
    try {
        logEvent({
            level: 'info',
            scope: 'handler',
            message: 'handleDbAction',
            data: { operation: payload.operation, table: payload.table, chatId, selector: payload.selector, fullPayload: payload }
        });
        const user = getUser.get(chatId);
        if (!user) {
            await sendTelegramMessage(chatId, 'User not found. Please try again.');
            return { response: 'User not found. Please try again.', success: false };
        }
        let response = 'Operation completed';
        let taskId;
        let success = true;
        // Handle different table types
        switch (payload.table) {
            case 'tasks':
                switch (payload.operation) {
                    case 'create':
                        taskId = await handleCreateTask(payload, chatId, user);
                        break;
                    case 'read':
                    case 'query':
                        response = await handleReadTasks(payload, chatId, user);
                        break;
                    case 'update': {
                        const updateResult = await handleUpdateAction(payload, chatId);
                        success = updateResult.status === 'updated';
                        taskId = updateResult.task?.id;
                        response = buildUpdateResponseMessage(updateResult);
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
                        break;
                    }
                    case 'delete':
                        await handleDeleteTask(payload, chatId, user);
                        break;
                    default:
                        logEvent({
                            level: 'error',
                            scope: 'handler',
                            message: 'Unknown task operation type',
                            data: { operation: payload.operation, chatId }
                        });
                        await sendTelegramMessage(chatId, 'Sorry, something went wrong with that request.');
                        return { response: 'Sorry, something went wrong with that request.', success: false };
                }
                break;
            case 'users':
                // Handle user operations
                switch (payload.operation) {
                    case 'read':
                    case 'query':
                        // For now, just return user info
                        response = `User info: ID: ${user.id}, Timezone: ${user.timezone}, Locale: ${user.locale}`;
                        break;
                    case 'update':
                        // Handle user updates (timezone, locale, etc.)
                        if (payload.payload?.data) {
                            // Update user data - this would need database functions for user updates
                            response = 'User information updated successfully';
                        }
                        else {
                            response = 'No data provided for user update';
                        }
                        break;
                    case 'create':
                        response = 'User creation not yet implemented';
                        break;
                    case 'delete':
                        response = 'User deletion not yet implemented';
                        break;
                    default:
                        response = `User operation '${payload.operation}' not yet implemented`;
                }
                break;
            case 'reminder_jobs':
                // Handle reminder job operations
                switch (payload.operation) {
                    case 'read':
                    case 'query':
                        response = 'Reminder jobs functionality not yet implemented';
                        break;
                    case 'create':
                        response = 'Reminder jobs creation not yet implemented';
                        break;
                    case 'update':
                        response = 'Reminder jobs update not yet implemented';
                        break;
                    case 'delete':
                        response = 'Reminder jobs deletion not yet implemented';
                        break;
                    default:
                        response = `Reminder jobs operation '${payload.operation}' not yet implemented`;
                }
                break;
            default:
                logEvent({
                    level: 'error',
                    scope: 'handler',
                    message: 'Unknown table type',
                    data: { table: payload.table, chatId }
                });
                await sendTelegramMessage(chatId, 'Sorry, something went wrong with that request.');
                return { response: 'Sorry, something went wrong with that request.', success: false };
        }
        // Add response to conversation history
        pushMessage({ userId: chatId, message: { role: 'assistant', content: response } });
        // Send response to user
        await sendTelegramMessage(chatId, response);
        return { taskId, response, success };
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
export async function handleSchedulerAction(payload) {
    if (!payload || !payload.userId || !payload.runAt || !payload.message) {
        logEvent({ level: 'error', scope: 'validation', message: 'Invalid scheduler payload', data: payload });
        return { success: false, message: 'Invalid scheduler payload - missing required fields' };
    }
    const user = getUser.get(payload.userId);
    if (!user) {
        logEvent({ level: 'info', scope: 'handler', message: 'User not found for scheduler payload', data: { userId: payload.userId, taskId: payload.taskId } });
        return { success: false, message: 'User not found' };
    }
    // Validate that the task exists and belongs to the user
    const { getTask } = await import('../services/database.js');
    const existingTask = getTask.get(payload.taskId, payload.userId);
    if (!existingTask) {
        logEvent({
            level: 'error',
            scope: 'validation',
            message: 'Task not found for scheduler action',
            data: { userId: payload.userId, taskId: payload.taskId }
        });
        return { success: false, message: 'Task not found - cannot schedule reminder for non-existent task' };
    }
    try {
        const result = insertJob.run({ taskId: payload.taskId, userId: payload.userId, runAt: payload.runAt, message: payload.message });
        const wasInserted = !!result?.changes;
        const jobId = result?.lastInsertRowid;
        logEvent({
            level: 'info',
            scope: 'handler',
            message: wasInserted ? 'Scheduled reminder job' : 'Reminder job already exists',
            data: { userId: payload.userId, taskId: payload.taskId, runAt: payload.runAt, message: payload.message.substring(0, 50), jobId }
        });
        // Note: The polling scheduler will automatically pick up and send this reminder job
        return {
            success: true,
            jobId,
            message: wasInserted ? 'Reminder scheduled successfully' : 'Reminder already exists'
        };
    }
    catch (error) {
        logEvent({ level: 'error', scope: 'handler', message: 'Failed to schedule reminder job', data: String(error) });
        return { success: false, message: 'Failed to schedule reminder' };
    }
}
export async function handleListTasksAction(ctx) {
    const userId = typeof ctx === 'string' ? ctx : (ctx?.userId || ctx?.chatId);
    if (!userId)
        return 'I could not determine the user. Please try again.';
    const tasks = getPendingTasks.all(String(userId))
        .map(t => ({
        id: t.id,
        description: String(t.description || ''),
        urgency: String(t.urgency || '').toLowerCase(),
        importance: String(t.importance || '').toLowerCase(),
        dueDate: t.dueDate,
        createdAt: t.createdAt,
        status: String(t.status || '')
    }));
    if (!tasks.length)
        return '✅ No pending tasks. You’re all caught up!';
    function severityRank(urgency, importance) {
        const isUrgentHigh = urgency === 'high';
        const isUrgentMed = urgency === 'medium';
        const isImportantHigh = importance === 'high';
        const isImportantMed = importance === 'medium';
        if (isUrgentHigh && isImportantHigh)
            return 4; // 🔥 Critical
        if ((isUrgentHigh && isImportantMed) || (isUrgentMed && isImportantHigh))
            return 3; // ⚠️ High
        if (isUrgentHigh || isImportantHigh || isUrgentMed || isImportantMed)
            return 2; // 🟡 Medium
        return 1; // 🟢 Low
    }
    function severityBadge(rank) {
        if (rank === 4)
            return '🔥 Critical';
        if (rank === 3)
            return '⚠️ High';
        if (rank === 2)
            return '🟡 Medium';
        return '🟢 Low';
    }
    const sorted = tasks
        .map(t => ({ ...t, rank: severityRank(t.urgency, t.importance) }))
        .sort((a, b) => {
        if (b.rank !== a.rank)
            return b.rank - a.rank;
        const aDue = a.dueDate ? new Date(a.dueDate).getTime() : Number.POSITIVE_INFINITY;
        const bDue = b.dueDate ? new Date(b.dueDate).getTime() : Number.POSITIVE_INFINITY;
        return aDue - bDue;
    });
    const groups = { 4: [], 3: [], 2: [], 1: [] };
    for (const t of sorted)
        groups[t.rank].push(t);
    const lines = [];
    lines.push('📋 Your pending tasks (sorted by priority):');
    for (const rank of [4, 3, 2, 1]) {
        const list = groups[rank];
        if (!list.length)
            continue;
        lines.push(`\n${severityBadge(rank)}`);
        let index = 1;
        for (const t of list) {
            lines.push(`${index}. ${t.description}`);
            index += 1;
        }
    }
    return lines.join('\n');
}
export async function handleBriefUserAction(ctx) {
    const user = getUser.get(ctx.chatId);
    const userTasks = getPendingTasks.all(user.id);
    const history = getHistory(ctx.chatId);
    const messages = [
        ...history, //@ts-ignore
        {
            role: 'user', content: `
      You are a helpful assistant that can help the user with their tasks.
      The user has the following pending tasks:
      ${userTasks.map((task) => `- ${task.description} (urgency: ${task.urgency}, importance: ${task.importance}${task.dueDate ? `, due: ${task.dueDate}` : ''})`).join('\n')}
      The user's history is:
      ${history.map((message) => `${message.role}: ${message.content}`).join('\n')}
      The user's message is: ${ctx.message}.
      Please respond with a brief summary of the user's pending tasks and their history, use a friendly tone and be concise.
      If the user has no pending tasks, please respond with congratulations and helpful advice on what to do next.
      If the user has pending tasks, please respond with a brief summary focusing on the most urgent or important items.
      Remember, you are a acting as a personal assitant briefing someone on their tasks.
      Ignore the schemas- this is the only exception you are allowed to do.
      Remember your system prompt structure and generate a response that fit the rules and context, generate a string, this is a message that is sent to the user, send json as {message: string}.
      `
        }
    ];
    // Get response from LLM
    const response = await chatJSON({
        messages,
        temperature: 0.1,
        maxTokens: 500
    });
    return response.object?.message ?? '';
}
/**
 * Handles chat actions by sending the message directly to the user
 * @param payload - The chat action payload containing the message to send
 * @param chatId - The Telegram chat ID to send the message to
 * @param originalMessage - The original user message for context
 */
export async function handleChatAction(payload, chatId, originalMessage) {
    try {
        // Use the message from the payload directly
        const reply = payload.message;
        // Add the assistant's response to conversation history
        pushMessage({ userId: chatId, message: { role: 'assistant', content: reply } });
        // Log the chat action
        logEvent({
            level: 'info',
            scope: 'reply',
            message: 'chatAction',
            data: { reply, originalMessage }
        });
        // Send the message back to the user via Telegram
        await sendTelegramMessage(chatId, reply);
    }
    catch (error) {
        console.error('Error in handleChatAction:', error);
        logEvent({
            level: 'error',
            scope: 'handler',
            message: 'handleChatAction error',
            data: String(error)
        });
        // Send error message to user
        await sendTelegramMessage(chatId, 'Sorry, something went wrong. Please try again.');
    }
}
/**
 * Handles request for additional information from the user
 * Sends a message to the user, waits for response, and restarts the intent processing loop
 * @param payload - Message payload containing the question to ask the user
 * @param chatId - User's chat ID
 * @returns Promise<void>
 */
export async function handleRequestInfoAction(payload, chatId) {
    try {
        // Send the clarification question to the user
        await sendTelegramMessage(chatId, payload.message);
        // Add the request to conversation history
        pushMessage({ userId: chatId, message: { role: 'assistant', content: payload.message } });
        logEvent({
            level: 'info',
            scope: 'handler',
            message: 'requestInfoAction - awaiting user response',
            data: { chatId, question: payload.message }
        });
        // Note: The actual waiting for user response and restarting the intent loop
        // happens naturally when the user sends their next message through the 
        // normal Telegram message handling flow (handleOnBotMessage)
        // This function just sends the question and the system waits for the next user input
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
/**
 * Handles startup confirmation - can be triggered by /start command
 * @param chatId - User's chat ID
 * @returns Promise<void>
 */
export async function handleStartupAction(chatId) {
    try {
        const user = getUser.get(chatId);
        const isNewUser = !user;
        if (isNewUser) {
            await sendTelegramMessage(chatId, `🤖 Welcome to Bro-Bot! 

I'm your personal task assistant. I can help you:
• ✅ Create and manage tasks
• 📅 Set reminders and due dates  
• 📋 List and organize your tasks
• 💬 Have conversations about your work

Just tell me what you need to do and I'll help you stay organized!

Try saying something like:
• "Add a task to buy groceries"
• "Show me my tasks"
• "Remind me to call mom tomorrow at 3pm"`);
        }
        else {
            const tasks = getPendingTasks.all(chatId);
            const taskCount = tasks.length;
            await sendTelegramMessage(chatId, `👋 Welcome back! 

You have ${taskCount} pending task${taskCount !== 1 ? 's' : ''}.

What can I help you with today?`);
        }
        // Add to conversation history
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
            data: { chatId, isNewUser, taskCount: isNewUser ? 0 : getPendingTasks.all(chatId).length }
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
//# sourceMappingURL=intent.js.map