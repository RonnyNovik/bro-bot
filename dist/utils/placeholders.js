import { v4 as uuidv4 } from 'uuid';
/**
 * Creates a new placeholder context
 */
export function createPlaceholderContext(chatId) {
    return {
        taskIds: {},
        chatId
    };
}
/**
 * Generates a new UUID for a task ID placeholder
 */
export function generateTaskIdPlaceholder(context, placeholder = '<TASK_ID>') {
    if (!context.taskIds[placeholder]) {
        context.taskIds[placeholder] = uuidv4();
    }
    return context.taskIds[placeholder];
}
/**
 * Replaces placeholders in a string with actual values
 */
export function replacePlaceholders(text, context) {
    let result = text;
    // Replace task ID placeholders
    for (const [placeholder, taskId] of Object.entries(context.taskIds)) {
        result = result.replace(new RegExp(placeholder.replace(/[<>]/g, '\\$&'), 'g'), taskId);
    }
    return result;
}
/**
 * Replaces placeholders in an object recursively
 */
export function replacePlaceholdersInObject(obj, context) {
    if (typeof obj === 'string') {
        return replacePlaceholders(obj, context);
    }
    if (Array.isArray(obj)) {
        return obj.map(item => replacePlaceholdersInObject(item, context));
    }
    if (obj && typeof obj === 'object') {
        const result = {};
        for (const [key, value] of Object.entries(obj)) {
            result[key] = replacePlaceholdersInObject(value, context);
        }
        return result;
    }
    return obj;
}
/**
 * Extracts task ID placeholders from a string
 */
export function extractTaskIdPlaceholders(text) {
    const matches = text.match(/<TASK_ID(?:_\w+)?>/g);
    return matches || [];
}
/**
 * Extracts task ID placeholders from an object recursively
 */
export function extractTaskIdPlaceholdersFromObject(obj) {
    const placeholders = new Set();
    function extract(item) {
        if (typeof item === 'string') {
            extractTaskIdPlaceholders(item).forEach(p => placeholders.add(p));
        }
        else if (Array.isArray(item)) {
            item.forEach(extract);
        }
        else if (item && typeof item === 'object') {
            Object.values(item).forEach(extract);
        }
    }
    extract(obj);
    return Array.from(placeholders);
}
//# sourceMappingURL=placeholders.js.map