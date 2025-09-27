import Database from 'better-sqlite3'

export interface ColumnInfo {
  name: string
  type: string
  pk: number
}

const DATABASE_FILE = 'bro-bot.db'

export const db = new Database(DATABASE_FILE)
db.pragma('journal_mode = WAL')

export function getTableColumns(table: string): ColumnInfo[] {
  return db.prepare(`PRAGMA table_info(${table})`).all() as ColumnInfo[]
}
