import { logEvent } from '../logs.js';
import { deleteTaskById } from '../database/repositories/tasks.js';
import { resolveTaskCandidates } from './task-candidates.js';
import { buildNeedsConfirmationResult, hasSufficientConfidence, rankTaskCandidates } from './task-ranking.js';
export async function handleDeleteTask(payload, chatId) {
    if (!payload || payload.operation !== 'delete')
        throw new Error('Invalid operation: expected delete');
    if (payload.table !== 'tasks') {
        logEvent({ level: 'error', scope: 'database', message: 'Unsupported delete table', data: { table: payload.table } });
        return { status: 'invalid', message: `Delete is not supported for table ${payload.table}.` };
    }
    if (!payload.selector) {
        logEvent({ level: 'error', scope: 'database', message: 'Delete missing selector', data: payload });
        return { status: 'invalid', message: 'Delete action is missing a selector.' };
    }
    const candidates = resolveTaskCandidates(chatId, payload.selector);
    if (!candidates.length) {
        logEvent({ level: 'info', scope: 'database', message: 'No delete candidates found', data: { chatId, selector: payload.selector } });
        return { status: 'not_found', message: 'I could not find any tasks that match that description.' };
    }
    const selectorDetails = [];
    if (payload.selector.by_id)
        selectorDetails.push(`id=${payload.selector.by_id}`);
    const textQuery = payload.selector.by_text?.query;
    if (textQuery && textQuery.trim())
        selectorDetails.push(`query="${textQuery.trim()}"`);
    const filterSelector = payload.selector.by_filters;
    if (filterSelector?.table === 'tasks' && filterSelector.filters) {
        const filters = filterSelector.filters;
        const filterKeys = Object.entries(filters)
            .filter(([, value]) => value !== undefined && value !== null && String(value).trim() !== '')
            .map(([key]) => key);
        if (filterKeys.length)
            selectorDetails.push(`filters=${filterKeys.join(', ')}`);
    }
    const deleteContext = selectorDetails.length ? `Selector hints: ${selectorDetails.join('; ')}` : 'Selector hints: not provided';
    const ranking = await rankTaskCandidates({
        action: 'delete',
        userId: chatId,
        candidates,
        queryHint: payload.selector.by_text?.query,
        context: deleteContext
    });
    const selectedCandidate = ranking.taskId ? candidates.find(candidate => candidate.task.id === ranking.taskId) : undefined;
    if (!selectedCandidate || !hasSufficientConfidence(ranking.confidence)) {
        return buildNeedsConfirmationResult('delete', candidates, ranking);
    }
    const changes = deleteTaskById(selectedCandidate.task.id, chatId);
    if (!changes) {
        logEvent({ level: 'error', scope: 'database', message: 'Failed to delete task', data: { chatId, taskId: selectedCandidate.task.id } });
        return { status: 'not_found', message: 'The task was not found. It may have already been removed.' };
    }
    logEvent({
        level: 'info',
        scope: 'database',
        message: 'Task deleted',
        data: {
            chatId,
            taskId: selectedCandidate.task.id,
            confidence: ranking.confidence
        }
    });
    return {
        status: 'deleted',
        message: buildDeleteSuccessMessage(selectedCandidate.task),
        taskId: selectedCandidate.task.id,
        confidence: ranking.confidence,
        reasoning: ranking.reasoning
    };
}
function buildDeleteSuccessMessage(task) {
    return `Deleted task "${task.description}" (${task.id}).`;
}
//# sourceMappingURL=task-delete.js.map