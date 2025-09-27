export function formatValue(value) {
    if (Array.isArray(value))
        return value.map(item => formatValue(item)).join(', ');
    if (value === null)
        return 'null';
    if (typeof value === 'object')
        return JSON.stringify(value);
    return String(value);
}
export function formatUpdateSummary(summary) {
    const entries = Object.entries(summary);
    if (!entries.length)
        return 'No changes provided';
    return entries.map(([key, value]) => `${key}: ${formatValue(value)}`).join('; ');
}
//# sourceMappingURL=task-formatters.js.map