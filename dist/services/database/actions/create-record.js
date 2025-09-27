import { v4 as uuidv4 } from 'uuid';
import { logEvent } from '../../logs.js';
import { db, getTableColumns } from '../client.js';
import { getTableSchema } from '../table-schemas.js';
const BOOLEAN_TYPES = ['BOOL', 'BOOLEAN', 'INT', 'INTEGER'];
export async function createFromAction(action, userId) {
    if (!action || action.operation !== 'create')
        throw new Error('Invalid operation: expected create');
    const payloadData = action.payload?.data;
    if (!payloadData)
        throw new Error('Missing payload for create');
    const schema = getTableSchema(action.table);
    if (!schema)
        throw new Error(`Unsupported table for create: ${action.table}`);
    const parsed = schema.safeParse(payloadData);
    if (!parsed.success) {
        logEvent({
            level: 'error',
            scope: 'database',
            message: 'Validation failed for create',
            data: { table: action.table, issues: parsed.error.issues }
        });
        throw new Error('Invalid payload for create');
    }
    const columns = getTableColumns(action.table);
    const allowed = new Set(columns.map(column => column.name));
    const candidate = { ...parsed.data };
    applyDefaults(candidate, allowed, userId, action.table);
    normalizeCandidate(candidate, columns, action.table);
    const record = Object.fromEntries(Object.entries(candidate).filter(([key, value]) => allowed.has(key) && value !== undefined));
    const { sql, params } = buildInsert({ table: action.table, data: record });
    const result = db.prepare(sql).run(params);
    const id = typeof candidate.id === 'string' && candidate.id
        ? candidate.id
        : String(result?.lastInsertRowid ?? '');
    logEvent({ level: 'info', scope: 'database', message: `${action.table} row created`, data: { table: action.table, id } });
    return { id, record };
}
function applyDefaults(candidate, allowed, userId, table) {
    if (allowed.has('id') && candidate.id === undefined)
        candidate.id = uuidv4();
    if (allowed.has('userId'))
        candidate.userId = candidate.userId ?? userId;
    if (allowed.has('createdAt') && candidate.createdAt === undefined)
        candidate.createdAt = new Date().toISOString();
    if (allowed.has('sentAt') && candidate.sentAt === undefined)
        candidate.sentAt = null;
    if (table === 'tasks') {
        const description = String(candidate.description ?? '').trim();
        if (!description)
            throw new Error('Task description is required');
        candidate.description = description;
        if (candidate.isUrgent === undefined)
            candidate.isUrgent = false;
        if (candidate.isImportant === undefined)
            candidate.isImportant = false;
        if (candidate.status === undefined)
            candidate.status = 'pending';
        if (!candidate.tags)
            candidate.tags = null;
    }
}
function normalizeCandidate(candidate, columns, table) {
    for (const column of columns) {
        const value = candidate[column.name];
        if (value === undefined)
            continue;
        const columnType = (column.type || '').toUpperCase();
        if (Array.isArray(value) && columnType.includes('TEXT')) {
            candidate[column.name] = JSON.stringify(value);
        }
        else if (typeof value === 'boolean' && BOOLEAN_TYPES.some(type => columnType.includes(type))) {
            candidate[column.name] = value ? 1 : 0;
        }
        else if (table === 'tasks' && column.name === 'description') {
            candidate[column.name] = String(value).trim();
        }
    }
}
function buildInsert({ table, data }) {
    const entries = Object.entries(data).filter(([, value]) => value !== undefined);
    if (!entries.length)
        throw new Error('No data provided for insert');
    const columns = entries.map(([key]) => key);
    const placeholders = columns.map(key => `@${key}`);
    const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders.join(', ')})`;
    const params = Object.fromEntries(entries);
    return { sql, params };
}
//# sourceMappingURL=create-record.js.map