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
export function buildUpdateResponseMessage(result) {
    let message = result.message;
    if (result.updateFields && Object.keys(result.updateFields).length > 0) {
        const fields = Object.entries(result.updateFields)
            .map(([key, value]) => `- ${key}: ${stringifyFieldValue(value)}`)
            .join('\n');
        message += `\n\nRequested changes:\n${fields}`;
    }
    if (result.reasoning) {
        message += `\n\nConfidence note: ${result.reasoning}`;
    }
    if (result.candidates && result.candidates.length > 0) {
        const list = result.candidates.map((candidate, index) => formatCandidateLine(candidate, index)).join('\n');
        message += `\n\nPossible matches:\n${list}`;
    }
    return message;
}
export function buildDeleteResponseMessage(result) {
    let message = result.message;
    if (result.reasoning) {
        message += `\n\nConfidence note: ${result.reasoning}`;
    }
    if (result.candidates && result.candidates.length > 0) {
        const list = result.candidates.map((candidate, index) => formatCandidateLine(candidate, index)).join('\n');
        message += `\n\nPossible matches:\n${list}`;
    }
    return message;
}
//# sourceMappingURL=task-response.js.map