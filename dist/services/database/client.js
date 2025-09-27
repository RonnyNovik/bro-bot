import Database from 'better-sqlite3';
const DATABASE_FILE = 'bro-bot.db';
export const db = new Database(DATABASE_FILE);
db.pragma('journal_mode = WAL');
export function getTableColumns(table) {
    return db.prepare(`PRAGMA table_info(${table})`).all();
}
//# sourceMappingURL=client.js.map