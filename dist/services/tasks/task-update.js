import { logEvent } from '../logs.js';
import { findTaskById, updateTaskRecord } from '../database/repositories/tasks.js';
import { getTableColumns } from '../database/client.js';
import { formatUpdateSummary } from './task-formatters.js';
import { normalizeTask, parseTags, toBoolean } from './task-normalizer.js';
import { resolveTaskCandidates } from './task-candidates.js';
import { buildNeedsConfirmationResult, hasSufficientConfidence, rankTaskCandidates } from './task-ranking.js';
export async function handleUpdateAction(payload, chatId) {
    if (!payload || payload.operation !== 'update')
        throw new Error('Invalid operation: expected update');
    if (payload.table !== 'tasks') {
        logEvent({ level: 'error', scope: 'database', message: 'Unsupported update table', data: { table: payload.table } });
        return { status: 'invalid', message: `Update is not supported for table ${payload.table}.` };
    }
    if (!payload.selector) {
        logEvent({ level: 'error', scope: 'database', message: 'Update missing selector', data: payload });
        return { status: 'invalid', message: 'Update action is missing a selector.' };
    }
    if (!payload.payload?.data) {
        logEvent({ level: 'error', scope: 'database', message: 'Update missing payload data', data: payload });
        return { status: 'invalid', message: 'No update data was provided.' };
    }
    const { sanitized, summary } = sanitizeTaskUpdatePayload(payload.payload.data);
    if (!Object.keys(sanitized).length) {
        logEvent({ level: 'error', scope: 'database', message: 'No valid fields in update payload', data: payload.payload.data });
        return { status: 'invalid', message: 'No valid fields to update were provided.' };
    }
    const updateSummary = formatUpdateSummary(summary);
    const candidates = resolveTaskCandidates(chatId, payload.selector);
    if (!candidates.length) {
        logEvent({ level: 'info', scope: 'database', message: 'No update candidates found', data: { chatId, selector: payload.selector } });
        return { status: 'not_found', message: 'I could not find any tasks that match that description.' };
    }
    const ranking = await rankTaskCandidates({
        action: 'update',
        userId: chatId,
        candidates,
        queryHint: payload.selector.by_text?.query,
        context: `Update fields: ${updateSummary}`
    });
    const selectedCandidate = ranking.taskId ? candidates.find(candidate => candidate.task.id === ranking.taskId) : undefined;
    if (!selectedCandidate) {
        return buildNeedsConfirmationResult('update', candidates, ranking, { updateFields: summary });
    }
    if (!hasSufficientConfidence(ranking.confidence)) {
        return buildNeedsConfirmationResult('update', candidates, ranking, { updateFields: summary });
    }
    const changes = updateTaskRecord(selectedCandidate.task.id, chatId, sanitized);
    if (!changes) {
        logEvent({ level: 'error', scope: 'database', message: 'Task disappeared before update', data: { chatId, taskId: selectedCandidate.task.id } });
        return { status: 'not_found', message: 'The task was not found. It may have been removed.' };
    }
    const updatedRow = findTaskById(selectedCandidate.task.id, chatId);
    if (!updatedRow) {
        logEvent({ level: 'error', scope: 'database', message: 'Task missing post-update', data: { chatId, taskId: selectedCandidate.task.id } });
        return { status: 'not_found', message: 'The task was not found after the update.' };
    }
    const updatedTask = normalizeTask(updatedRow);
    logEvent({
        level: 'info',
        scope: 'database',
        message: 'Task updated',
        data: {
            chatId,
            taskId: updatedTask.id,
            confidence: ranking.confidence,
            fields: Object.keys(sanitized)
        }
    });
    return {
        status: 'updated',
        message: buildSuccessMessage(updatedTask, summary),
        task: updatedTask,
        confidence: ranking.confidence,
        reasoning: ranking.reasoning,
        updateFields: summary
    };
}
function sanitizeTaskUpdatePayload(data) {
    const columns = getTableColumns('tasks');
    const allowed = new Set(columns.map(column => column.name));
    const sanitized = {};
    const summary = {};
    if (!data)
        return { sanitized, summary };
    for (const [key, value] of Object.entries(data)) {
        if (!allowed.has(key))
            continue;
        if (value === undefined)
            continue;
        if (key === 'id' || key === 'userId' || key === 'createdAt')
            continue;
        summary[key] = value;
        switch (key) {
            case 'isUrgent':
            case 'isImportant':
                sanitized[key] = toBoolean(value);
                break;
            case 'tags':
                if (value === null) {
                    sanitized.tags = null;
                }
                else if (Array.isArray(value)) {
                    sanitized.tags = value.map(item => String(item)).filter(Boolean);
                }
                else {
                    sanitized.tags = parseTags(value);
                }
                break;
            case 'description':
                sanitized.description = String(value).trim();
                break;
            case 'status':
                sanitized.status = String(value).trim();
                break;
            case 'dueDate':
                sanitized.dueDate = value === null ? null : String(value);
                break;
            default:
                break;
        }
    }
    return { sanitized, summary };
}
function buildSuccessMessage(task, summary) {
    const summaryText = formatUpdateSummary(summary);
    return `Updated task "${task.description}" (${task.id}). Changes: ${summaryText}.`;
}
//# sourceMappingURL=task-update.js.map