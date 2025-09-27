import { db } from './client.js';
const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  timezone TEXT NOT NULL DEFAULT 'UTC'
);

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  description TEXT NOT NULL,
  isUrgent BOOLEAN NOT NULL,
  isImportant BOOLEAN NOT NULL,
  dueDate TEXT,
  createdAt TEXT NOT NULL,
  tags TEXT,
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
`;
export function ensureDatabaseSchema() {
    db.exec(SCHEMA_SQL);
}
ensureDatabaseSchema();
//# sourceMappingURL=schema.js.map