export function evaluateFilterMatch(task, filters) {
    const matchedFields = [];
    const entries = Object.entries(filters).filter(([, value]) => value !== undefined && value !== null);
    if (!entries.length)
        return { matches: false, matchedFields, strength: 0 };
    for (const [key, value] of entries) {
        switch (key) {
            case 'description': {
                const probe = String(value).trim().toLowerCase();
                if (!probe)
                    return { matches: false, matchedFields: [], strength: 0 };
                if (!task.description.toLowerCase().includes(probe))
                    return { matches: false, matchedFields: [], strength: 0 };
                matchedFields.push('description');
                break;
            }
            case 'status': {
                if (String(task.status) !== String(value))
                    return { matches: false, matchedFields: [], strength: 0 };
                matchedFields.push('status');
                break;
            }
            case 'isUrgent': {
                if (task.isUrgent !== Boolean(value))
                    return { matches: false, matchedFields: [], strength: 0 };
                matchedFields.push('isUrgent');
                break;
            }
            case 'isImportant': {
                if (task.isImportant !== Boolean(value))
                    return { matches: false, matchedFields: [], strength: 0 };
                matchedFields.push('isImportant');
                break;
            }
            case 'dueDate': {
                if (String(task.dueDate ?? '') !== String(value ?? ''))
                    return { matches: false, matchedFields: [], strength: 0 };
                matchedFields.push('dueDate');
                break;
            }
            case 'id': {
                if (task.id !== String(value))
                    return { matches: false, matchedFields: [], strength: 0 };
                matchedFields.push('id');
                break;
            }
            case 'tags': {
                const wanted = Array.isArray(value) ? value.map(String) : [];
                if (!wanted.every(tag => task.tags.includes(tag)))
                    return { matches: false, matchedFields: [], strength: 0 };
                matchedFields.push('tags');
                break;
            }
            default:
                break;
        }
    }
    const strength = matchedFields.length / entries.length;
    return { matches: true, matchedFields, strength };
}
export function computeTextSimilarity(text, query) {
    if (!text || !query)
        return 0;
    const haystack = text.toLowerCase();
    const needle = query.toLowerCase();
    if (haystack === needle)
        return 1;
    if (haystack.includes(needle))
        return clamp(0.6 + needle.length / Math.max(haystack.length, needle.length), 0, 0.95);
    const tokenize = (input) => Array.from(new Set((input.match(/\w+/g) ?? []).map(token => token.toLowerCase())));
    const textTokens = tokenize(haystack);
    const queryTokens = tokenize(needle);
    if (!textTokens.length || !queryTokens.length)
        return 0;
    const intersection = queryTokens.filter(token => textTokens.includes(token)).length;
    return clamp(intersection / Math.max(queryTokens.length, textTokens.length), 0, 0.85);
}
export function clamp(value, min = 0, max = 1) {
    return Math.min(max, Math.max(min, value));
}
//# sourceMappingURL=task-filters.js.map