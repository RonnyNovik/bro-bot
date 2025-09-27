export { db, getTableColumns, type ColumnInfo } from './client.js'
export { ensureDatabaseSchema } from './schema.js'
export { upsertUser, findUserById, type UserRecord } from './repositories/users.js'
export {
  findTaskById,
  listTasksForUser,
  listPendingTasksForUser,
  insertTaskRecord,
  updateTaskRecord,
  deleteTaskById,
  type TaskRow,
  type CreateTaskInput,
  type UpdateTaskInput
} from './repositories/tasks.js'
export {
  createReminderJob,
  deleteReminderJob,
  findDueReminderJobs,
  markReminderJobSent,
  listReminderJobsForTask,
  type ReminderJobRow
} from './repositories/jobs.js'
export { createFromAction } from './actions/create-record.js'
