import { TaskDataPayload, UserDataPayload, JobDataPayload } from '../../types/index.js';
export const TABLE_SCHEMAS = {
    tasks: TaskDataPayload,
    users: UserDataPayload,
    reminder_jobs: JobDataPayload
};
export function getTableSchema(table) {
    return TABLE_SCHEMAS[table];
}
//# sourceMappingURL=table-schemas.js.map