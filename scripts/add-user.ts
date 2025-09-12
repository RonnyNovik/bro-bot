import 'dotenv/config'
import { upsertUser } from '../src/db.js'
import { toISOUTC } from '../src/dates.js'
import { ENV } from '../src/env.js'

const chatId = process.argv[2]
if (!chatId) {
	console.error('Usage: npx tsx scripts/add-user.ts <chatId>')
	process.exit(1)
}

const nowISO = toISOUTC(new Date())

upsertUser.run({
	phone: String(chatId),
	timezone: ENV.DEFAULT_TZ,
	lastInteractionAt: nowISO
})

console.log(`Upserted user ${chatId} with timezone ${ENV.DEFAULT_TZ}`)



