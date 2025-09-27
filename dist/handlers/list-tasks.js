import { listPendingTasksForUser } from '../services/database.js';
export async function handleListTasksAction(ctx) {
    const userId = typeof ctx === 'string' ? ctx : (ctx?.userId || ctx?.chatId);
    if (!userId)
        return 'I could not determine the user. Please try again.';
    const tasks = listPendingTasksForUser(String(userId))
        .map(task => ({
        id: task.id,
        description: task.description,
        urgency: task.isUrgent > 0 ? 'high' : 'low',
        importance: task.isImportant > 0 ? 'high' : 'low',
        dueDate: task.dueDate,
        createdAt: task.createdAt,
        status: task.status
    }));
    if (!tasks.length)
        return 'No pending tasks. You are all caught up!';
    const sorted = tasks
        .map(task => ({ ...task, rank: severityRank(task.urgency, task.importance) }))
        .sort((a, b) => {
        if (b.rank !== a.rank)
            return b.rank - a.rank;
        const aDue = a.dueDate ? new Date(a.dueDate).getTime() : Number.POSITIVE_INFINITY;
        const bDue = b.dueDate ? new Date(b.dueDate).getTime() : Number.POSITIVE_INFINITY;
        return aDue - bDue;
    });
    const groups = { 4: [], 3: [], 2: [], 1: [] };
    for (const task of sorted)
        groups[task.rank].push(task);
    const lines = [];
    lines.push('Here are your pending tasks, sorted by priority:');
    for (const rank of [4, 3, 2, 1]) {
        const list = groups[rank];
        if (!list.length)
            continue;
        lines.push(`\n${severityBadge(rank)}`);
        list.forEach((task, index) => {
            lines.push(`${index + 1}. ${task.description}`);
        });
    }
    return lines.join('\n');
}
function severityRank(urgency, importance) {
    const isUrgentHigh = urgency === 'high';
    const isImportantHigh = importance === 'high';
    return (isUrgentHigh && isImportantHigh) ? 4
        : (isUrgentHigh || isImportantHigh) ? 3
            : (urgency !== 'low' || importance !== 'low') ? 2
                : 1;
}
function severityBadge(rank) {
    if (rank === 4)
        return 'Critical';
    if (rank === 3)
        return 'High priority';
    if (rank === 2)
        return 'Medium priority';
    return 'Low priority';
}
//# sourceMappingURL=list-tasks.js.map