import { db } from '../client.js';
const upsertUserStatement = db.prepare(`
  INSERT INTO users (id, timezone) VALUES (@id, @timezone)
  ON CONFLICT(id) DO UPDATE SET timezone = excluded.timezone
`);
const getUserStatement = db.prepare(`
  SELECT id, timezone
  FROM users
  WHERE id = ?
`);
export function upsertUser(user) {
    upsertUserStatement.run(user);
}
export function findUserById(userId) {
    const row = getUserStatement.get(userId);
    if (!row)
        return undefined;
    return { id: String(row.id), timezone: String(row.timezone) };
}
//# sourceMappingURL=users.js.map