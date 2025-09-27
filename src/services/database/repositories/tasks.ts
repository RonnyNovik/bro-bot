import { db } from '../client.js'

export interface TaskRow {
  id: string
  userId: string
  description: string
  isUrgent: number
  isImportant: number
  dueDate: string | null
  createdAt: string
  tags: string | null
  status: string
}

export interface CreateTaskInput {
  id: string
  userId: string
  description: string
  isUrgent: boolean
  isImportant: boolean
  dueDate: string | null
  createdAt: string
  tags: string[] | null
  status: string
}

export interface UpdateTaskInput {
  description?: string
  isUrgent?: boolean
  isImportant?: boolean
  dueDate?: string | null
  tags?: string[] | null
  status?: string
}

const getTaskStatement = db.prepare(`
  SELECT id, userId, description, isUrgent, isImportant, dueDate, createdAt, tags, status
  FROM tasks
  WHERE id = ? AND userId = ?
`)

const listTasksStatement = db.prepare(`
  SELECT id, userId, description, isUrgent, isImportant, dueDate, createdAt, tags, status
  FROM tasks
  WHERE userId = ?
  ORDER BY createdAt DESC
`)

const listPendingTasksStatement = db.prepare(`
  SELECT id, userId, description, isUrgent, isImportant, dueDate, createdAt, tags, status
  FROM tasks
  WHERE userId = ? AND status = 'pending'
  ORDER BY createdAt DESC
`)

const insertTaskStatement = db.prepare(`
  INSERT INTO tasks (id, userId, description, isUrgent, isImportant, dueDate, createdAt, tags, status)
  VALUES (@id, @userId, @description, @isUrgent, @isImportant, @dueDate, @createdAt, @tags, @status)
`)

const deleteTaskStatement = db.prepare(`
  DELETE FROM tasks
  WHERE id = ? AND userId = ?
`)

export function findTaskById(taskId: string, userId: string): TaskRow | undefined {
  const row = getTaskStatement.get(taskId, userId) as TaskRow | undefined
  if (!row) return undefined
  return normalizeRow(row)
}

export function listTasksForUser(userId: string): TaskRow[] {
  const rows = listTasksStatement.all(userId) as TaskRow[]
  return rows.map(normalizeRow)
}

export function listPendingTasksForUser(userId: string): TaskRow[] {
  const rows = listPendingTasksStatement.all(userId) as TaskRow[]
  return rows.map(normalizeRow)
}

export function insertTaskRecord(task: CreateTaskInput): void {
  insertTaskStatement.run(serializeCreateTask(task))
}

export function updateTaskRecord(taskId: string, userId: string, updates: UpdateTaskInput): number {
  const serialized = serializeUpdateTask(updates)
  const keys = Object.keys(serialized)
  if (!keys.length) return 0
  const statement = db.prepare(buildUpdateStatement(keys))
  const result = statement.run({ id: taskId, userId, ...serialized }) as { changes?: number }
  return result?.changes ?? 0
}

export function deleteTaskById(taskId: string, userId: string): number {
  const result = deleteTaskStatement.run(taskId, userId) as { changes?: number }
  return result?.changes ?? 0
}

function buildUpdateStatement(keys: string[]): string {
  const setClause = keys.map(key => `${key} = @${key}`).join(', ')
  return `UPDATE tasks SET ${setClause} WHERE id = @id AND userId = @userId`
}

function serializeCreateTask(task: CreateTaskInput) {
  return {
    ...task,
    isUrgent: task.isUrgent ? 1 : 0,
    isImportant: task.isImportant ? 1 : 0,
    tags: task.tags ? JSON.stringify(task.tags) : null
  }
}

function serializeUpdateTask(updates: UpdateTaskInput): Record<string, unknown> {
  const serialized: Record<string, unknown> = {}
  if (updates.description !== undefined) serialized.description = updates.description
  if (updates.isUrgent !== undefined) serialized.isUrgent = updates.isUrgent ? 1 : 0
  if (updates.isImportant !== undefined) serialized.isImportant = updates.isImportant ? 1 : 0
  if (updates.dueDate !== undefined) serialized.dueDate = updates.dueDate
  if (updates.tags !== undefined) serialized.tags = updates.tags ? JSON.stringify(updates.tags) : null
  if (updates.status !== undefined) serialized.status = updates.status
  return serialized
}

function normalizeRow(row: TaskRow): TaskRow {
  return {
    id: String(row.id),
    userId: String(row.userId),
    description: String(row.description ?? ''),
    isUrgent: asNumber(row.isUrgent),
    isImportant: asNumber(row.isImportant),
    dueDate: row.dueDate ?? null,
    createdAt: String(row.createdAt ?? new Date().toISOString()),
    tags: row.tags ?? null,
    status: String(row.status ?? 'pending')
  }
}

function asNumber(value: unknown): number {
  if (typeof value === 'number') return value
  if (typeof value === 'boolean') return value ? 1 : 0
  const parsed = Number(value)
  return Number.isNaN(parsed) ? 0 : parsed
}
