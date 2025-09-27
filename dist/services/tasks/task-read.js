import { findTaskById, listTasksForUser } from '../database/repositories/tasks.js';
import { normalizeTask } from './task-normalizer.js';
import { evaluateFilterMatch, computeTextSimilarity } from './task-filters.js';
export async function handleReadTasks(action, chatId) {
    if (action.table !== 'tasks')
        return `Reading data for table ${action.table} is not supported yet.`;
    const selector = action.selector;
    if (selector?.by_id) {
        const taskRow = findTaskById(selector.by_id, chatId);
        if (!taskRow)
            return 'Task not found.';
        const task = normalizeTask(taskRow);
        const tags = task.tags.length ? `Tags: ${task.tags.join(', ')}.` : '';
        const due = task.dueDate ? `Due: ${task.dueDate}.` : '';
        return `Task ${task.id}: ${task.description}
Status: ${task.status}
Urgent: ${task.isUrgent ? 'yes' : 'no'}, Important: ${task.isImportant ? 'yes' : 'no'}
${due}${tags}`;
    }
    let tasks = listTasksForUser(chatId).map(normalizeTask);
    const filterBlock = selector?.by_filters;
    if (filterBlock?.table === 'tasks' && filterBlock.filters) {
        tasks = tasks.filter(task => evaluateFilterMatch(task, filterBlock.filters).matches);
    }
    if (selector?.by_text?.query) {
        const query = selector.by_text.query.trim();
        if (query) {
            tasks = tasks
                .map(task => ({ task, score: computeTextSimilarity(task.description, query) }))
                .filter(entry => entry.score > 0)
                .sort((a, b) => b.score - a.score)
                .map(entry => entry.task);
        }
    }
    if (!tasks.length)
        return 'No tasks found.';
    const summaryLines = tasks.slice(0, Math.min(5, tasks.length)).map((task, index) => {
        const due = task.dueDate ? ` due ${task.dueDate}` : '';
        const tags = task.tags.length ? ` [${task.tags.join(', ')}]` : '';
        return `${index + 1}. ${task.description}${tags} (status: ${task.status}, urgent: ${task.isUrgent ? 'high' : 'low'}, important: ${task.isImportant ? 'high' : 'low'}${due})`;
    });
    if (tasks.length > summaryLines.length) {
        summaryLines.push(`...and ${tasks.length - summaryLines.length} more.`);
    }
    return `Here are the tasks I found:\n${summaryLines.join('\n')}`;
}
//# sourceMappingURL=task-read.js.map