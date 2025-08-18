import { z } from 'zod';
export const TaskStatus = z.enum(['pending', 'completed', 'cancelled']);
export const Priority = z.enum(['low', 'medium', 'high']);
export const Task = z.object({
    id: z.number().nullable(),
    // Accept any non-empty identifier (Telegram chat id or phone)
    userPhone: z.string().min(1),
    description: z.string().min(1),
    urgency: Priority,
    importance: Priority,
    dueDate: z.string().datetime().nullable(),
    createdAt: z.string().datetime(),
    status: TaskStatus,
    response: z.string().optional()
});
export const ReminderJob = z.object({
    id: z.number().optional(),
    taskId: z.number(),
    // Accept any non-empty identifier (Telegram chat id or phone)
    userPhone: z.string().min(1),
    runAt: z.string().datetime(),
    sentAt: z.string().datetime().nullable().optional(),
    response: z.string().optional()
});
export const Intent = z.union([
    z.object({ intent: z.literal('dbAction'), payload: Task }),
    z.object({ intent: z.literal('schedulerAction'), payload: ReminderJob }),
    z.object({ intent: z.literal('requestInfoAction'), payload: z.object({ message: z.string().min(1) }) }),
    z.object({ intent: z.literal('chatAction'), payload: z.object({ message: z.string().min(1) }) }),
    z.object({ intent: z.literal('listTasksAction'), payload: z.object({ message: z.string().min(1) }) }),
    z.object({ intent: z.literal('noopAction') })
]);
//# sourceMappingURL=schemas.js.map