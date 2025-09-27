import { db } from '../client.js'

export interface UserRecord {
  id: string
  timezone: string
}

const upsertUserStatement = db.prepare(`
  INSERT INTO users (id, timezone) VALUES (@id, @timezone)
  ON CONFLICT(id) DO UPDATE SET timezone = excluded.timezone
`)

const getUserStatement = db.prepare(`
  SELECT id, timezone
  FROM users
  WHERE id = ?
`)

export function upsertUser(user: UserRecord): void {
  upsertUserStatement.run(user)
}

export function findUserById(userId: string): UserRecord | undefined {
  const row = getUserStatement.get(userId) as UserRecord | undefined
  if (!row) return undefined
  return { id: String(row.id), timezone: String(row.timezone) }
}
