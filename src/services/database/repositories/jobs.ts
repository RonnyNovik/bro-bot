import { db } from '../client.js'

export interface ReminderJobRow {
  id: number
  taskId: string
  userId: string
  runAt: string
  message: string
  sentAt: string | null
}

const insertJobStatement = db.prepare(`
  INSERT OR IGNORE INTO reminder_jobs (taskId, userId, runAt, message)
  VALUES (@taskId, @userId, @runAt, @message)
`)

const deleteJobStatement = db.prepare(`
  DELETE FROM reminder_jobs
  WHERE id = ? AND taskId = ? AND userId = ?
`)

const dueJobsStatement = db.prepare(`
  SELECT *
  FROM reminder_jobs
  WHERE sentAt IS NULL AND datetime(runAt) <= datetime('now')
  ORDER BY runAt ASC
`)

const markJobSentStatement = db.prepare(`
  UPDATE reminder_jobs
  SET sentAt = @sentAt
  WHERE id = @id
`)

const jobsForTaskStatement = db.prepare(`
  SELECT *
  FROM reminder_jobs
  WHERE taskId = ?
  ORDER BY runAt ASC
`)

export function createReminderJob(job: { taskId: string; userId: string; runAt: string; message: string }): { jobId?: number; changes: number } {
  const result = insertJobStatement.run(job) as { changes?: number; lastInsertRowid?: number }
  return { jobId: result?.lastInsertRowid ? Number(result.lastInsertRowid) : undefined, changes: result?.changes ?? 0 }
}

export function deleteReminderJob(jobId: number, taskId: string, userId: string): number {
  const result = deleteJobStatement.run(jobId, taskId, userId) as { changes?: number }
  return result?.changes ?? 0
}

export function findDueReminderJobs(): ReminderJobRow[] {
  const rows = dueJobsStatement.all() as ReminderJobRow[]
  return rows.map(normalizeJob)
}

export function markReminderJobSent(jobId: number, sentAt: string): void {
  markJobSentStatement.run({ id: jobId, sentAt })
}

export function listReminderJobsForTask(taskId: string): ReminderJobRow[] {
  const rows = jobsForTaskStatement.all(taskId) as ReminderJobRow[]
  return rows.map(normalizeJob)
}

function normalizeJob(row: ReminderJobRow): ReminderJobRow {
  return {
    id: Number(row.id),
    taskId: String(row.taskId),
    userId: String(row.userId),
    runAt: String(row.runAt),
    message: String(row.message ?? ''),
    sentAt: row.sentAt ?? null
  }
}
