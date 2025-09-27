export function toBoolean(value) {
    if (value === null || value === undefined)
        return false;
    if (typeof value === 'boolean')
        return value;
    if (typeof value === 'number')
        return value !== 0;
    const normalized = String(value).trim().toLowerCase();
    return normalized === 'true' || normalized === '1' || normalized === 'yes';
}
export function parseTags(raw) {
    if (!raw)
        return [];
    if (Array.isArray(raw))
        return raw.map(tag => String(tag)).filter(Boolean);
    const text = String(raw);
    if (!text.trim())
        return [];
    try {
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed))
            return parsed.map(tag => String(tag)).filter(Boolean);
    }
    catch {
        // ignore JSON parse errors and fall back to comma split
    }
    return text.split(',').map(tag => tag.trim()).filter(Boolean);
}
export function normalizeTask(row) {
    return {
        id: String(row.id),
        userId: String(row.userId),
        description: String(row.description ?? ''),
        isUrgent: toBoolean(row.isUrgent),
        isImportant: toBoolean(row.isImportant),
        dueDate: row.dueDate ?? null,
        createdAt: String(row.createdAt ?? new Date().toISOString()),
        tags: parseTags(row.tags),
        status: String(row.status ?? 'pending')
    };
}
//# sourceMappingURL=task-normalizer.js.map