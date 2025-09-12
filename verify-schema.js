import Database from 'better-sqlite3';

const db = new Database('bro-bot.db');

console.log('=== ALL TABLES ===');
const tables = db.prepare("SELECT name, sql FROM sqlite_master WHERE type='table' ORDER BY name").all();
tables.forEach(table => {
  console.log(`\n${table.name}:`);
  console.log(table.sql);
});

console.log('\n=== CHECKING TASK ID TYPE ===');
try {
  // Try to insert a UUID to test the schema
  const { v4: uuidv4 } = await import('uuid');
  const testId = uuidv4();
  console.log(`Testing with UUID: ${testId}`);
  
  // This should work with TEXT id
  const stmt = db.prepare("INSERT INTO tasks (id, userId, description, urgency, importance, createdAt, status) VALUES (?, ?, ?, ?, ?, ?, ?)");
  stmt.run(testId, 'test-user', 'Test task', 'low', 'low', new Date().toISOString(), 'pending');
  
  console.log('✅ UUID insertion successful!');
  
  // Clean up
  db.prepare("DELETE FROM tasks WHERE id = ?").run(testId);
} catch (error) {
  console.log('❌ UUID insertion failed:', error.message);
}

db.close();





