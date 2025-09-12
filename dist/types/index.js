import { z } from 'zod';
// Database schemas
export const TaskStatus = z.enum(['pending', 'completed', 'cancelled']);
export const MessagePayload = z.object({
    message: z.string().min(1)
});
export const TaskPayload = z.object({
    id: z.string().nullable(),
    userId: z.string().min(1),
    description: z.string().min(1),
    isUrgent: z.boolean(),
    isImportant: z.boolean(),
    dueDate: z.string().datetime().nullable(),
    createdAt: z.string().datetime(),
    status: TaskStatus,
});
// New DbAction payload for consolidated database operations
export const DbActionPayload = z.object({
    action: z.enum(['create', 'read', 'update', 'delete']),
    taskId: z.string().optional(), // Required for update/delete/read single task
    data: TaskPayload.partial().optional(), // Task data for create/update
    filters: z.object({
        status: TaskStatus.optional(),
        urgent: z.boolean().optional(),
        important: z.boolean().optional(),
    }).optional(), // For read operations with filters
    response: z.string().min(1), // User-facing response message
});
export const JobPayload = z.object({
    id: z.number().optional(),
    taskId: z.string(),
    userId: z.string().min(1),
    runAt: z.string().datetime(),
    message: z.string().min(1),
    sentAt: z.string().datetime().nullable().optional(),
});
// Intent schemas - Single action
export const SingleIntentResponse = z.union([
    z.object({ intent: z.literal('dbAction'), payload: DbActionPayload }),
    z.object({ intent: z.literal('schedulerAction'), payload: JobPayload }),
    z.object({ intent: z.literal('requestInfoAction'), payload: MessagePayload }),
    z.object({ intent: z.literal('chatAction'), payload: MessagePayload }),
    z.object({ intent: z.literal('listTasksAction'), payload: MessagePayload }),
    z.object({ intent: z.literal('briefUserAction'), payload: MessagePayload }),
    z.object({ intent: z.literal('startupAction'), payload: MessagePayload }),
]);
// Tool chain support - Array of actions to be executed sequentially
export const ToolChainResponse = z.object({
    toolChain: z.array(SingleIntentResponse).min(1)
});
// Combined response type that supports both single actions and tool chains
export const IntentResponse = z.union([
    SingleIntentResponse,
    ToolChainResponse
]);
//# sourceMappingURL=index.js.map