import { Request, Response } from 'express'

export interface LogEvent {
	id: string
	timestamp: string
	level: 'info' | 'error' | 'debug'
	scope: string
	message: string
	data?: unknown
}

const MAX_LOGS = 1000
const logs: LogEvent[] = []

const sseClients = new Set<Response>()

function toISO(date: Date): string { return new Date(date).toISOString() }

export function logEvent(event: Omit<LogEvent, 'id' | 'timestamp'> & { timestamp?: string }): void {
	const full: LogEvent = {
		id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
		timestamp: event.timestamp ?? toISO(new Date()),
		level: event.level,
		scope: event.scope,
		message: event.message,
		data: event.data
	}
	logs.push(full)
	if (logs.length > MAX_LOGS) logs.splice(0, logs.length - MAX_LOGS)
	broadcast(full)
}

export function getLogs(limit = 200): LogEvent[] {
	const start = Math.max(0, logs.length - limit)
	return logs.slice(start)
}

function broadcast(event: LogEvent): void {
	const payload = `data: ${JSON.stringify(event)}\n\n`
	for (const res of sseClients) {
		try { res.write(payload) } catch { /* noop */ }
	}
}

export function attachSSE(_req: Request, res: Response): void {
	res.setHeader('Content-Type', 'text/event-stream')
	res.setHeader('Cache-Control', 'no-cache')
	res.setHeader('Connection', 'keep-alive')
	res.flushHeaders?.()
	sseClients.add(res)
	// Send a hello event
	res.write(`data: ${JSON.stringify({ type: 'connected', timestamp: toISO(new Date()) })}\n\n`)
	res.on('close', () => {
		sseClients.delete(res)
		try { res.end() } catch { /* noop */ }
	})
}
