import 'dotenv/config'
import { db } from '../src/db.js'

function run(): void {
  console.log('Starting database schema migration...')
  
  // Backup existing data
  const users = db.prepare('SELECT * FROM users').all()
  const tasks = db.prepare('SELECT * FROM tasks').all()
  const jobs = db.prepare('SELECT * FROM reminder_jobs').all()
  
  console.log(`Backing up: ${users.length} users, ${tasks.length} tasks, ${jobs.length} jobs`)
  
  // Drop existing tables
  db.prepare('DROP TABLE IF EXISTS reminder_jobs').run()
  db.prepare('DROP TABLE IF EXISTS tasks').run()
  db.prepare('DROP TABLE IF EXISTS users').run()
  
  // Recreate tables with correct schema
  db.exec(`
    CREATE TABLE users (
      phone TEXT PRIMARY KEY,
      timezone TEXT NOT NULL DEFAULT 'UTC',
      locale TEXT DEFAULT 'en',
      consent INTEGER NOT NULL DEFAULT 1,
      lastInteractionAt TEXT
    );

    CREATE TABLE tasks (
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

    CREATE TABLE reminder_jobs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      taskId INTEGER NOT NULL,
      userPhone TEXT NOT NULL,
      runAt TEXT NOT NULL,
      sentAt TEXT,
      FOREIGN KEY (taskId) REFERENCES tasks(id),
      FOREIGN KEY (userPhone) REFERENCES users(phone)
    );

    CREATE UNIQUE INDEX idx_jobs_unique ON reminder_jobs(taskId, runAt);
  `)
  
  // Migrate users data
  for (const user of users) {
    db.prepare(`
      INSERT INTO users (phone, timezone, locale, consent, lastInteractionAt)
      VALUES (?, ?, ?, ?, ?)
    `).run(user.id, user.timezone, user.locale, user.consent, user.lastInteractionAt)
  }
  
  // Migrate tasks data
  for (const task of tasks) {
    const urgency = task.urgent ? 'high' : 'low'
    const importance = task.important ? 'high' : 'low'
    
    db.prepare(`
      INSERT INTO tasks (userPhone, description, urgency, importance, dueDate, createdAt, status)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(task.userId, task.description, urgency, importance, task.dueDate, task.createdAt, task.status)
  }
  
  // Migrate jobs data
  for (const job of jobs) {
    db.prepare(`
      INSERT INTO reminder_jobs (taskId, userPhone, runAt, sentAt)
      VALUES (?, ?, ?, ?)
    `).run(job.taskId, job.userId, job.runAt, job.sentAt)
  }
  
  console.log('Migration completed successfully!')
}

run()
