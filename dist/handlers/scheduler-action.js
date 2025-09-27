import { logEvent } from '../services/logs.js';
import { findUserById, findTaskById } from '../services/database.js';
import { createReminderJob } from '../services/database.js';
export async function handleSchedulerAction(payload) {
    if (!payload || !payload.userId || !payload.runAt || !payload.message) {
        logEvent({ level: 'error', scope: 'validation', message: 'Invalid scheduler payload', data: payload });
        return { success: false, message: 'Invalid scheduler payload - missing required fields' };
    }
    const user = findUserById(payload.userId);
    if (!user) {
        logEvent({ level: 'info', scope: 'handler', message: 'User not found for scheduler payload', data: { userId: payload.userId, taskId: payload.taskId } });
        return { success: false, message: 'User not found' };
    }
    const existingTask = payload.taskId ? findTaskById(payload.taskId, payload.userId) : undefined;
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
        const result = createReminderJob({ taskId: payload.taskId, userId: payload.userId, runAt: payload.runAt, message: payload.message });
        const wasInserted = result.changes > 0;
        logEvent({
            level: 'info',
            scope: 'handler',
            message: wasInserted ? 'Scheduled reminder job' : 'Reminder job already exists',
            data: { userId: payload.userId, taskId: payload.taskId, runAt: payload.runAt, message: payload.message.substring(0, 50), jobId: result.jobId }
        });
        return {
            success: true,
            jobId: result.jobId,
            message: wasInserted ? 'Reminder scheduled successfully' : 'Reminder already exists'
        };
    }
    catch (error) {
        logEvent({ level: 'error', scope: 'handler', message: 'Failed to schedule reminder job', data: String(error) });
        return { success: false, message: 'Failed to schedule reminder' };
    }
}
//# sourceMappingURL=scheduler-action.js.map