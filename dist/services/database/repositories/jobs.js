import { db } from '../client.js';
const insertJobStatement = db.prepare(`
  INSERT OR IGNORE INTO reminder_jobs (taskId, userId, runAt, message)
  VALUES (@taskId, @userId, @runAt, @message)
`);
const deleteJobStatement = db.prepare(`
  DELETE FROM reminder_jobs
  WHERE id = ? AND taskId = ? AND userId = ?
`);
const dueJobsStatement = db.prepare(`
  SELECT *
  FROM reminder_jobs
  WHERE sentAt IS NULL AND datetime(runAt) <= datetime('now')
  ORDER BY runAt ASC
`);
const markJobSentStatement = db.prepare(`
  UPDATE reminder_jobs
  SET sentAt = @sentAt
  WHERE id = @id
`);
const jobsForTaskStatement = db.prepare(`
  SELECT *
  FROM reminder_jobs
  WHERE taskId = ?
  ORDER BY runAt ASC
`);
export function createReminderJob(job) {
    const result = insertJobStatement.run(job);
    return { jobId: result?.lastInsertRowid ? Number(result.lastInsertRowid) : undefined, changes: result?.changes ?? 0 };
}
export function deleteReminderJob(jobId, taskId, userId) {
    const result = deleteJobStatement.run(jobId, taskId, userId);
    return result?.changes ?? 0;
}
export function findDueReminderJobs() {
    const rows = dueJobsStatement.all();
    return rows.map(normalizeJob);
}
export function markReminderJobSent(jobId, sentAt) {
    markJobSentStatement.run({ id: jobId, sentAt });
}
export function listReminderJobsForTask(taskId) {
    const rows = jobsForTaskStatement.all(taskId);
    return rows.map(normalizeJob);
}
function normalizeJob(row) {
    return {
        id: Number(row.id),
        taskId: String(row.taskId),
        userId: String(row.userId),
        runAt: String(row.runAt),
        message: String(row.message ?? ''),
        sentAt: row.sentAt ?? null
    };
}
//# sourceMappingURL=jobs.js.map