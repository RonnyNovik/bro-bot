import Database from 'better-sqlite3';
export const db = new Database('bro-bot.db');
db.pragma('journal_mode = WAL');
// Initialize database schema
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  phone TEXT PRIMARY KEY,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  locale TEXT DEFAULT 'en',
  consent INTEGER NOT NULL DEFAULT 1,
  lastInteractionAt TEXT
);

CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  userPhone TEXT NOT NULL,
  description TEXT NOT NULL,
  urgency TEXT NOT NULL,
  importance TEXT NOT NULL,
  dueDate TEXT,
  createdAt TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  FOREIGN KEY (userPhone) REFERENCES users(phone)
);

CREATE TABLE IF NOT EXISTS reminder_jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  taskId INTEGER NOT NULL,
  userPhone TEXT NOT NULL,
  runAt TEXT NOT NULL,
  sentAt TEXT,
  FOREIGN KEY (taskId) REFERENCES tasks(id),
  FOREIGN KEY (userPhone) REFERENCES users(phone)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_jobs_unique ON reminder_jobs(taskId, runAt);
`);
// User operations
export const upsertUser = db.prepare(`
INSERT INTO users (phone, timezone, lastInteractionAt)
VALUES (@phone, @timezone, @lastInteractionAt)
ON CONFLICT(phone) DO UPDATE SET
  timezone=excluded.timezone,
  lastInteractionAt=excluded.lastInteractionAt
`);
// Task operations
export const insertTask = db.prepare(`
INSERT INTO tasks (userPhone, description, urgency, importance, dueDate, createdAt, status)
VALUES (@userPhone, @description, @urgency, @importance, @dueDate, @createdAt, @status)
`);
export const updateTask = db.prepare(`
UPDATE tasks SET description=@description, urgency=@urgency, importance=@importance,
  dueDate=@dueDate, status=@status
WHERE id=@id AND userPhone=@userPhone
`);
export const getTask = db.prepare(`SELECT * FROM tasks WHERE id = ? AND userPhone = ?`);
export const getUserTasks = db.prepare(`SELECT * FROM tasks WHERE userPhone = ? ORDER BY urgency DESC, importance DESC, createdAt DESC`);
// Reminder job operations
export const insertJob = db.prepare(`
INSERT INTO reminder_jobs (taskId, userPhone, runAt)
VALUES (@taskId, @userPhone, @runAt)
`);
export const dueJobs = db.prepare(`
SELECT * FROM reminder_jobs
WHERE sentAt IS NULL AND datetime(runAt) <= datetime('now')
ORDER BY runAt ASC
`);
export const markJobSent = db.prepare(`UPDATE reminder_jobs SET sentAt = @sentAt WHERE id = @id`);
//# sourceMappingURL=database.js.map