import { db, createFromAction } from '../src/services/database.ts'
import { handleUpdateAction } from '../src/services/tasks/index.ts'
import { handleSchedulerAction } from '../src/handlers/index.ts'
import type { DbAction } from '../src/types/index.ts'
const userId = 'demo-user'

function tomorrowAtUTC(hour: number, minute: number): string {
  const now = new Date()
  const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hour, minute, 0, 0))
  if (date.getTime() <= now.getTime()) {
    date.setUTCDate(date.getUTCDate() + 1)
  }
  return date.toISOString()
}

async function main() {
  db.prepare('DELETE FROM reminder_jobs WHERE userId = ?').run(userId)
  db.prepare('DELETE FROM tasks WHERE userId = ?').run(userId)
  db.prepare('INSERT OR REPLACE INTO users (id, timezone) VALUES (@id, @timezone)').run({ id: userId, timezone: 'UTC' })

  console.log('User  > Morning! Can you remind me to follow up with Alice tomorrow at 9am?')
  const followUpDue = tomorrowAtUTC(9, 0)
  const createFollowUp: DbAction = {
    table: 'tasks',
    operation: 'create',
    selector: undefined,
    payload: {
      table: 'tasks',
      data: {
        description: 'Follow up with Alice about the proposal',
        isUrgent: true,
        isImportant: true,
        dueDate: followUpDue,
        status: 'pending',
        tags: ['client']
      }
    }
  }
  const followUpResult = await createFromAction(createFollowUp, userId)
  const reminderTime = new Date(new Date(followUpDue).getTime() - 60 * 60 * 1000).toISOString()
  const schedulerResult = await handleSchedulerAction({
    taskId: followUpResult.id,
    userId,
    runAt: reminderTime,
    message: 'Reminder: follow up with Alice about the proposal.'
  })
  console.log(`Assistant > [ok] Added the follow-up task (id ${followUpResult.id.slice(0, 8)}...) and scheduled a reminder for ${reminderTime}.`)
  console.log(`           (scheduler status: ${schedulerResult.success ? 'scheduled' : 'skipped'} - ${schedulerResult.message})`)

  console.log('User  > Also jot down that I should call Bob about the quarterly numbers.')
  const createSecondary: DbAction = {
    table: 'tasks',
    operation: 'create',
    selector: undefined,
    payload: {
      table: 'tasks',
      data: {
        description: 'Call Bob about the quarterly numbers',
        isUrgent: false,
        isImportant: true,
        status: 'pending',
        tags: ['finance']
      }
    }
  }
  const secondaryResult = await createFromAction(createSecondary, userId)
  console.log(`Assistant > [ok] Logged another task (id ${secondaryResult.id.slice(0, 8)}...) to call Bob.`)

  console.log('User  > Great, mark the follow-up with Alice as completed.')
  const markComplete: DbAction = {
    table: 'tasks',
    operation: 'update',
    selector: { by_text: { query: 'follow up alice', top_k: 3 } },
    payload: {
      table: 'tasks',
      data: { status: 'completed' }
    }
  }
  const completionResult = await handleUpdateAction(markComplete, userId)
  console.log(`Assistant > ${completionResult.message}`)
  if (completionResult.status === 'needs_confirmation') {
    const clarified: DbAction = {
      table: 'tasks',
      operation: 'update',
      selector: { by_id: followUpResult.id },
      payload: {
        table: 'tasks',
        data: { status: 'completed' }
      }
    }
    const clarifiedResult = await handleUpdateAction(clarified, userId)
    console.log(`Assistant > ${clarifiedResult.message}`)
  }

  console.log('User  > Could you make the call task urgent and tag it as VIP?')
  const ambiguousUpdate: DbAction = {
    table: 'tasks',
    operation: 'update',
    selector: { by_text: { query: 'call', top_k: 5 } },
    payload: {
      table: 'tasks',
      data: { isUrgent: true, tags: ['vip'] }
    }
  }
  const ambiguityResult = await handleUpdateAction(ambiguousUpdate, userId)
  console.log(`Assistant > ${ambiguityResult.message}`)
  if (ambiguityResult.candidates?.length) {
    ambiguityResult.candidates.forEach((candidate, index) => {
      console.log(`           Option ${index + 1}: ${candidate.description} (score ${candidate.score})`)
    })
  }

  console.log("User  > Let's go with option 2, thanks!")
}

main().then(() => {
  process.exit(0)
}).catch((error) => {
  console.error('Mock conversation failed:', error)
  process.exit(1)
})
