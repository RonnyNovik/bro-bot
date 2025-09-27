import { z } from 'zod'
import { TaskDataPayload, UserDataPayload, JobDataPayload } from '../../types/index.js'

export const TABLE_SCHEMAS: Record<string, z.ZodSchema<any>> = {
  tasks: TaskDataPayload,
  users: UserDataPayload,
  reminder_jobs: JobDataPayload
}

export type TableName = keyof typeof TABLE_SCHEMAS

export function getTableSchema(table: TableName) {
  return TABLE_SCHEMAS[table]
}
