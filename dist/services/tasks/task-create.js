import { v4 as uuidv4 } from 'uuid';
import { logEvent } from '../logs.js';
import { insertTaskRecord } from '../database/repositories/tasks.js';
export async function handleCreateTask(action, chatId) {
    if (action.table !== 'tasks')
        throw new Error('handleCreateTask supports only the tasks table');
    const payload = (action.payload?.data ?? {});
    const description = typeof payload.description === 'string' ? payload.description.trim() : '';
    if (!description)
        throw new Error('Task description is required for create action');
    const taskId = uuidv4();
    const createdAt = typeof payload.createdAt === 'string' ? payload.createdAt : new Date().toISOString();
    const isUrgent = toBoolean(payload.isUrgent);
    const isImportant = toBoolean(payload.isImportant);
    const dueDate = typeof payload.dueDate === 'string' ? payload.dueDate : null;
    const status = typeof payload.status === 'string' ? payload.status : 'pending';
    const tags = Array.isArray(payload.tags) ? payload.tags.map(tag => String(tag)).filter(Boolean) : null;
    const record = {
        id: taskId,
        userId: chatId,
        description,
        isUrgent,
        isImportant,
        dueDate,
        createdAt,
        tags,
        status
    };
    insertTaskRecord(record);
    logEvent({ level: 'info', scope: 'database', message: 'Task created', data: { taskId, userId: chatId } });
    return taskId;
}
function toBoolean(value) {
    if (value === undefined)
        return false;
    if (typeof value === 'boolean')
        return value;
    if (typeof value === 'number')
        return value !== 0;
    if (typeof value === 'string')
        return ['true', '1', 'yes'].includes(value.trim().toLowerCase());
    return false;
}
//# sourceMappingURL=task-create.js.map