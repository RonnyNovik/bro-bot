import { insertTask, updateTask, getUserTasks, insertJob } from '../services/database.js';
import { sendTelegramMessage } from '../services/telegram.js';
import { pushMessage } from '../services/memory.js';
import { toISOUTC, formatForUser } from '../utils/dates.js';
import { ENV } from '../config/environment.js';
export async function handleDbAction(intent, chatId, body) {
    if (intent.intent !== 'dbAction')
        return;
    const task = intent.payload;
    if (!task.id) {
        try {
            const info = insertTask.run({
                userPhone: task.userPhone,
                description: task.description,
                urgency: task.urgency,
                importance: task.importance,
                dueDate: task.dueDate,
                createdAt: task.createdAt,
                status: task.status
            });
            const newId = Number(info.lastInsertRowid);
            if (task.dueDate) {
                const runAt = task.dueDate;
                insertJob.run({ taskId: newId, userPhone: chatId, runAt });
            }
            const response = task.response || (task.dueDate
                ? `Perfect! I've saved your task and set a reminder: ${task.description}.`
                : `Perfect! I've saved your task: ${task.description}.`);
            pushMessage({ userPhone: chatId, message: { role: 'assistant', content: response } });
            await sendTelegramMessage(chatId, response);
        }
        catch (error) {
            console.error('Failed to insert task:', error);
            await sendTelegramMessage(chatId, 'Sorry, there was an issue saving your task. Please try again.');
        }
    }
    else {
        updateTask.run({ ...task, urgency: task.urgency, importance: task.importance });
        const updated = `✏️ Updated task #${task.id}`;
        pushMessage({ userPhone: chatId, message: { role: 'assistant', content: updated } });
        await sendTelegramMessage(chatId, updated);
    }
}
export async function handleSchedulerAction(intent, chatId, body) {
    if (intent.intent !== 'schedulerAction')
        return;
    const job = intent.payload;
    // Check if task exists, if not create it first
    let taskId = job.taskId;
    if (!taskId || taskId <= 0) {
        const description = body.replace(/remind me to\s+/i, '').replace(/\b(in|at|on|by)\s+\d+.*$/i, '').trim();
        try {
            const taskInfo = insertTask.run({
                userPhone: job.userPhone,
                description: description || 'Reminder task',
                urgency: 'low',
                importance: 'low',
                dueDate: job.runAt,
                createdAt: toISOUTC(new Date()),
                status: 'pending'
            });
            taskId = Number(taskInfo.lastInsertRowid);
        }
        catch (error) {
            console.error('Failed to create task for scheduler action:', error);
            await sendTelegramMessage(chatId, 'Sorry, there was an issue creating the task. Please try again.');
            return;
        }
    }
    try {
        insertJob.run({ taskId, userPhone: job.userPhone, runAt: job.runAt });
        const message = job.response ?? `Okay! I'll remind you ${formatForUser(job.runAt, ENV.DEFAULT_TZ)}.`;
        pushMessage({ userPhone: chatId, message: { role: 'assistant', content: message } });
        await sendTelegramMessage(chatId, message);
    }
    catch (error) {
        console.error('Failed to insert reminder job:', error);
        await sendTelegramMessage(chatId, 'Sorry, there was an issue setting the reminder. Please try again.');
    }
}
export async function handleListTasksAction(intent, chatId) {
    if (intent.intent !== 'listTasksAction')
        return;
    try {
        const tasks = getUserTasks.all(chatId);
        if (tasks.length === 0) {
            const message = "You don't have any tasks yet. Try saying something like 'remind me to buy groceries tomorrow' or 'save task: clean the house'";
            pushMessage({ userPhone: chatId, message: { role: 'assistant', content: message } });
            await sendTelegramMessage(chatId, message);
            return;
        }
        // Group tasks by priority (boolean flags respected here)
        const critical = tasks.filter(t => t.urgency === true && t.importance === true);
        const important = tasks.filter(t => t.importance === true && t.urgency !== true);
        const routine = tasks.filter(t => t.urgency !== true && t.importance !== true);
        function formatTaskLine(taskRow) {
            const dueDateDisplay = taskRow.dueDate ? ` (🗓 ${formatForUser(taskRow.dueDate, ENV.DEFAULT_TZ)})` : '';
            const urgencyIcon = taskRow.urgency === true ? '⚡' : '⏳';
            const importanceIcon = taskRow.importance === true ? '⭐' : '🧩';
            const descriptionText = taskRow.description;
            return `• #${taskRow.id} ${urgencyIcon}${importanceIcon} - ${descriptionText}${dueDateDisplay}`;
        }
        // Start clean, ignore any LLM preface
        let message = '📋 Tasks\n\n';
        if (critical.length > 0) {
            message += '🔴 Critical (urgent & important)\n';
            critical.forEach(task => { message += `${formatTaskLine(task)}\n`; });
            message += '\n';
        }
        if (important.length > 0) {
            message += '🟡 Important\n';
            important.forEach(task => { message += `${formatTaskLine(task)}\n`; });
            message += '\n';
        }
        if (routine.length > 0) {
            message += '🟢 Routine\n';
            routine.forEach(task => { message += `${formatTaskLine(task)}\n`; });
        }
        pushMessage({ userPhone: chatId, message: { role: 'assistant', content: message } });
        await sendTelegramMessage(chatId, message);
    }
    catch (error) {
        console.error('Failed to get tasks:', error);
        await sendTelegramMessage(chatId, 'Sorry, there was an issue retrieving your tasks. Please try again.');
    }
}
//# sourceMappingURL=taskHandlers.js.map