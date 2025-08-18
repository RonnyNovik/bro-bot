import 'dotenv/config'
import { db } from '../src/db.js'

// This script deletes reminder jobs that still reference legacy Twilio phone numbers
// so the scheduler won't keep failing on them. It does NOT delete tasks to avoid FK issues.

function run(): void {
  const selectBadJobs = db.prepare(`SELECT id FROM reminder_jobs WHERE userPhone GLOB '*[^0-9]*'`)
  const deleteJob = db.prepare(`DELETE FROM reminder_jobs WHERE id = ?`)

  const badJobs = selectBadJobs.all() as { id: number }[]
  for (const j of badJobs) deleteJob.run(j.id)
  console.log(`Deleted ${badJobs.length} legacy reminder jobs`)
}

run()
