import Database from 'better-sqlite3';

try {
  console.log('Resetting database with new schema...');
  
  const db = new Database('bro-bot.db');
  
  // Drop all tables
  console.log('Dropping existing tables...');
  db.exec('DROP TABLE IF EXISTS reminder_jobs');
  db.exec('DROP TABLE IF EXISTS tasks');
  db.exec('DROP TABLE IF EXISTS users');
  
  // Recreate with correct schema
  console.log('Creating new schema...');
  
  // Create users table first
  db.exec(`CREATE TABLE users (
    id TEXT PRIMARY KEY,
    timezone TEXT NOT NULL DEFAULT 'UTC',
    locale TEXT DEFAULT 'en',
    consent INTEGER NOT NULL DEFAULT 1,
    lastInteractionAt TEXT
  )`);
  
  // Create tasks table
  db.exec(`CREATE TABLE tasks (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      description TEXT NOT NULL,
      urgency TEXT NOT NULL,
      importance TEXT NOT NULL,
      dueDate TEXT,
      createdAt TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      FOREIGN KEY (userId) REFERENCES users(id)
    )`);
  
  // Create reminder_jobs table
  db.exec(`CREATE TABLE reminder_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      taskId TEXT NOT NULL,
      userId TEXT NOT NULL,
      runAt TEXT NOT NULL,
      sentAt TEXT,
      FOREIGN KEY (taskId) REFERENCES tasks(id),
      FOREIGN KEY (userId) REFERENCES users(id)
    )`);
  
  // Create index
  db.exec(`CREATE UNIQUE INDEX idx_jobs_unique ON reminder_jobs(taskId, runAt)`);
  
  console.log('Database reset complete!');
  
  // Verify schema
  const schema = db.prepare("SELECT name, sql FROM sqlite_master WHERE type='table'").all();
  console.log('Tables created:');
  schema.forEach(table => {
    console.log(`- ${table.name}`);
  });
  
  db.close();
} catch (error) {
  console.error('Reset failed:', error.message);
}
