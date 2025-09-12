import express from 'express'
import bodyParser from 'body-parser'
import path from 'path'
import { fileURLToPath } from 'url'
import { ENV } from './config/environment.js'
import { bot, createNewUserIfNotExists, handleOnBotMessage, initializeBot } from './services/telegram.js'
import { sendTelegramMessage } from './services/telegram.js'
import { getUser } from './services/database.js'
import { startScheduler } from './services/scheduler.js'
import { getHistory, pushMessage } from './services/memory.js'
import { attachSSE, getLogs, logEvent } from './services/logs.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const app = express()

// Trust proxy so protocol/host resolve correctly behind tunnels (ngrok/cloudflare)
app.set('trust proxy', true)

app.use(bodyParser.urlencoded({ extended: false }))
app.use(bodyParser.json())

// Serve static dashboard assets from /public
app.use(express.static(path.join(__dirname, '../public')))

// Serve the dashboard at /debug
app.get('/debug', (_req, res) => {
	res.sendFile(path.join(__dirname, '../public/index.html'))
})

app.get('/', (_, res) => res.send('OK'))

// Debugging dashboard endpoints
app.get('/debug/logs', (req, res) => {
	const limit = Number(req.query.limit ?? 200)
	res.json({ logs: getLogs(limit) })
})
app.get('/debug/stream', attachSSE)

// Telegram webhook endpoint
app.post('/webhook', async (req, res) => {
	try {
		await bot.handleUpdate(req.body)
		res.sendStatus(200)
	} catch (error) {
		logEvent({ level: 'error', scope: 'webhook', message: 'Webhook error', data: String(error) })
		console.error('Webhook error:', error)
		res.sendStatus(500)
	}
})

// Telegram bot message handler
bot.on('message', handleOnBotMessage)

export async function startServer(): Promise<void> {
	try {
		// Initialize the bot first
		await initializeBot()

		// Start the server
		app.listen(ENV.PORT, () => {
			console.log(`Listening on http://localhost:${ENV.PORT}`)
			logEvent({ level: 'info', scope: 'server', message: 'Listening', data: { port: ENV.PORT } })
			startScheduler()
		})
	} catch (error) {
		console.error('Failed to start server:', error)
		logEvent({ level: 'error', scope: 'server', message: 'Failed to start', data: String(error) })
		process.exit(1)
	}
}
