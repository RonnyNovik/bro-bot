import Database from 'better-sqlite3';
import { logEvent } from './logs';
export const db = new Database('bro-bot.db');
db.pragma('journal_mode = WAL');
// Initialize database schema (legacy default). If tables already exist, this is a no-op.
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  locale TEXT DEFAULT 'en',
  consent INTEGER NOT NULL DEFAULT 1,
  lastInteractionAt TEXT
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  description TEXT NOT NULL,
  urgency TEXT NOT NULL,
  importance TEXT NOT NULL,
  dueDate TEXT,
  createdAt TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  FOREIGN KEY (userId) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS reminder_jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  taskId TEXT NOT NULL,
  userId TEXT NOT NULL,
  runAt TEXT NOT NULL,
  message TEXT NOT NULL,
  sentAt TEXT,
  FOREIGN KEY (taskId) REFERENCES tasks(id),
  FOREIGN KEY (userId) REFERENCES users(id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_jobs_unique ON reminder_jobs(taskId, runAt);
`);
// User operations
/**
 * Upserts a user by ID
 * @param params - Object with id, timezone, and lastInteractionAt
 * @example upsertUser.run({ id: "+1234567890", timezone: "America/New_York", lastInteractionAt: "2024-01-15T10:30:00.000Z" })
 */
export const upsertUser = db.prepare(`
INSERT INTO users (id, timezone, lastInteractionAt)
VALUES (@id, @timezone, @lastInteractionAt)
ON CONFLICT(id) DO UPDATE SET
  lastInteractionAt=excluded.lastInteractionAt
`);
/**
 * Gets a user by ID
 * @param id - User's ID
 * @returns User object or undefined
 * @example getUser.get("+1234567890")
 */
export const getUser = db.prepare(`SELECT * FROM users WHERE id = ?`);
// Task operations
/**
 * Inserts a new task for a user
 * @param params - Object with userId, description, urgency, importance, dueDate, createdAt, status
 * @example insertTask.run({ userId: "+1234567890", description: "Buy milk", urgency: "high", importance: "medium", dueDate: "2024-01-16T10:00:00.000Z", createdAt: "2024-01-15T10:30:00.000Z", status: "pending" })
 */
export const insertTask = db.prepare(`
INSERT INTO tasks (userId, description, urgency, importance, dueDate, createdAt, status)
VALUES (@userId, @description, @urgency, @importance, @dueDate, @createdAt, @status)
`);
/**
 * Updates an existing task
 * @param params - Object with id, userId, description, urgency, importance, dueDate, status
 * @example updateTask.run({ id: 123, userId: "+1234567890", description: "Buy organic milk", urgency: "high", importance: "medium", dueDate: "2024-01-16T10:00:00.000Z", status: "in_progress" })
 */
export const updateTask = db.prepare(`
UPDATE tasks SET description=@description, urgency=@urgency, importance=@importance,
  dueDate=@dueDate, status=@status
WHERE id=@id AND userId=@userId
`);
/**
 * Deletes a task by ID and user ID
 * @param taskId - Task ID to delete
 * @param userId - User's ID (for security - ensures user can only delete their own tasks)
 * @returns Number of rows affected
 * @example deleteTask.run(123, "+1234567890")
 */
export const deleteTask = db.prepare(`
DELETE FROM tasks WHERE id = ? AND userId = ?
`);
/**
 * Gets a specific task by ID and user ID
 * @param taskId - Task ID
 * @param userId - User's ID
 * @returns Task object or undefined
 * @example getTask.get(123, "+1234567890")
 */
export const getTask = db.prepare(`SELECT * FROM tasks WHERE id = ? AND userId = ?`);
/**
 * Gets all tasks for a user, ordered by urgency, importance, and creation date
 * @param userId - User's ID
 * @returns Array of task objects
 * @example getUserTasks.all("+1234567890")
 */
export const getUserTasks = db.prepare(`SELECT * FROM tasks WHERE userId = ? ORDER BY urgency DESC, importance DESC, createdAt DESC`);
// Reminder job operations
/**
 * Inserts a reminder job for a task
 * @param params - Object with taskId, userId, runAt, message
 * @example insertJob.run({ taskId: 123, userId: "+1234567890", runAt: "2024-01-16T10:00:00.000Z", message: "Hey! Time to take that break 😊" })
 */
export const insertJob = db.prepare(`
INSERT OR IGNORE INTO reminder_jobs (taskId, userId, runAt, message)
VALUES (@taskId, @userId, @runAt, @message)
`);
/**
 * Gets all due reminder jobs (jobs that should be sent now)
 * @returns Array of reminder job objects
 * @example dueJobs.all()
 */
export const dueJobs = db.prepare(`
SELECT * FROM reminder_jobs
WHERE sentAt IS NULL AND datetime(runAt) <= datetime('now')
ORDER BY runAt ASC
`);
/**
 * Marks a reminder job as sent
 * @param params - Object with id and sentAt timestamp
 * @example markJobSent.run({ id: 456, sentAt: "2024-01-15T10:30:00.000Z" })
 */
export const markJobSent = db.prepare(`UPDATE reminder_jobs SET sentAt = @sentAt WHERE id = @id`);
/**
 * Updates a reminder job's run time
 * @param params - Object with id, taskId, userId, and new runAt time
 * @example updateJob.run({ id: 456, taskId: 123, userId: "+1234567890", runAt: "2024-01-17T10:00:00.000Z" })
 */
export const updateJob = db.prepare(`
UPDATE reminder_jobs SET runAt = @runAt 
WHERE id = @id AND taskId = @taskId AND userId = @userId
`);
/**
 * Deletes a specific reminder job
 * @param jobId - Job ID to delete
 * @param taskId - Task ID (for security - ensures job belongs to task)
 * @param userId - User ID (for security - ensures user owns the job)
 * @returns Number of rows affected
 * @example deleteJob.run(456, 123, "+1234567890")
 */
export const deleteJob = db.prepare(`
DELETE FROM reminder_jobs WHERE id = ? AND taskId = ? AND userId = ?
`);
/**
 * Gets a specific reminder job by ID
 * @param jobId - Job ID
 * @param taskId - Task ID
 * @param userId - User ID
 * @returns Reminder job object or undefined
 * @example getJob.get(456, 123, "+1234567890")
 */
export const getJob = db.prepare(`
SELECT * FROM reminder_jobs WHERE id = ? AND taskId = ? AND userId = ?
`);
// Additional helpers for v2 flow (no schema changes)
/**
 * Gets all pending tasks for a user
 * @param userId - User's ID
 * @returns Array of pending task objects
 * @example getPendingTasks.all("+1234567890")
 */
export const getPendingTasks = db.prepare(`
SELECT * FROM tasks WHERE userId = ? AND status = 'pending'
`);
/**
 * Deletes all unsent reminder jobs for a specific task
 * @param taskId - Task ID
 * @returns Number of rows affected
 * @example deleteUnsentJobsForTask.run(123)
 */
export const deleteUnsentJobsForTask = db.prepare(`
DELETE FROM reminder_jobs WHERE taskId = ? AND sentAt IS NULL
`);
/**
 * Gets all reminder jobs for a specific task
 * @param taskId - Task ID
 * @returns Array of reminder job objects
 * @example getJobsForTask.all(123)
 */
export const getJobsForTask = db.prepare(`
SELECT * FROM reminder_jobs WHERE taskId = ? ORDER BY runAt ASC
`);
export async function handleCreateTask(payload, chatId, user) {
    if (!payload.data) {
        throw new Error('Task data is required for create action');
    }
    // Auto-generate createdAt if not provided
    const now = new Date().toISOString();
    // Always generate a new UUID for the task
    const { v4: uuidv4 } = await import('uuid');
    const taskId = uuidv4();
    const taskData = {
        id: taskId,
        userId: chatId,
        description: payload.data.description,
        urgency: payload.data.isUrgent ? 'high' : 'low',
        importance: payload.data.isImportant ? 'high' : 'low',
        dueDate: payload.data.dueDate,
        createdAt: payload.data.createdAt || now,
        status: payload.data.status || 'pending'
    };
    // Insert with specific UUID
    const insertWithId = db.prepare(`
    INSERT INTO tasks (id, userId, description, urgency, importance, dueDate, createdAt, status)
    VALUES (@id, @userId, @description, @urgency, @importance, @dueDate, @createdAt, @status)
  `);
    const result = insertWithId.run(taskData);
    logEvent({
        level: 'info',
        scope: 'database',
        message: 'Task created',
        data: { taskId, userId: chatId, description: taskData.description }
    });
    return taskId;
}
export async function handleReadTasks(payload, chatId, user) {
    if (payload.taskId) {
        // Read specific task
        const task = getTask.get(payload.taskId, chatId);
        if (!task) {
            return 'Task not found.';
        }
        return `Task ${task.id}: ${task.description} (${task.status})`;
    }
    // Read all tasks with optional filters
    let tasks = getUserTasks.all(chatId);
    if (payload.filters) {
        if (payload.filters.status) {
            tasks = tasks.filter(t => t.status === payload.filters.status);
        }
        if (payload.filters.urgent !== undefined) {
            const urgencyCheck = payload.filters.urgent ? 'high' : 'low';
            tasks = tasks.filter(t => t.urgency === urgencyCheck);
        }
        if (payload.filters.important !== undefined) {
            const importanceCheck = payload.filters.important ? 'high' : 'low';
            tasks = tasks.filter(t => t.importance === importanceCheck);
        }
    }
    if (!tasks.length) {
        return 'No tasks found.';
    }
    // Return simplified task list for further processing by listTasksAction if needed
    return `Found ${tasks.length} task(s). Use list tasks for detailed view.`;
}
export async function handleUpdateTask(payload, chatId, user) {
    if (!payload.taskId || !payload.data) {
        throw new Error('Task ID and data are required for update action');
    }
    // Verify task exists and belongs to user
    const existingTask = getTask.get(payload.taskId, chatId);
    if (!existingTask) {
        throw new Error('Task not found or access denied');
    }
    const updateData = {
        id: payload.taskId,
        userId: chatId,
        description: payload.data.description || existingTask.description,
        urgency: payload.data.isUrgent !== undefined ? (payload.data.isUrgent ? 'high' : 'low') : existingTask.urgency,
        importance: payload.data.isImportant !== undefined ? (payload.data.isImportant ? 'high' : 'low') : existingTask.importance,
        dueDate: payload.data.dueDate !== undefined ? payload.data.dueDate : existingTask.dueDate,
        status: payload.data.status || existingTask.status
    };
    updateTask.run(updateData);
    logEvent({
        level: 'info',
        scope: 'database',
        message: 'Task updated',
        data: { taskId: payload.taskId, userId: chatId }
    });
}
export async function handleDeleteTask(payload, chatId, user) {
    if (!payload.taskId) {
        throw new Error('Task ID is required for delete action');
    }
    // Verify task exists and belongs to user
    const existingTask = getTask.get(payload.taskId, chatId);
    if (!existingTask) {
        throw new Error('Task not found or access denied');
    }
    const result = deleteTask.run(payload.taskId, chatId);
    if (result.changes === 0) {
        throw new Error('Failed to delete task');
    }
    logEvent({
        level: 'info',
        scope: 'database',
        message: 'Task deleted',
        data: { taskId: payload.taskId, userId: chatId }
    });
}
//# sourceMappingURL=database.js.map