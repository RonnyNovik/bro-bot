export const OPERATIONS = {
    CREATE: 'create',
    UPDATE: 'update',
    DELETE: 'delete'
} as const

export const TABLES = {
    TASKS: 'tasks',
    USERS: 'users',
    REMINDER_JOBS: 'reminder_jobs'
} as const

export const TASK_STATUS = {
    PENDING: 'pending',
    COMPLETED: 'completed',
    CANCELLED: 'cancelled'
} as const
