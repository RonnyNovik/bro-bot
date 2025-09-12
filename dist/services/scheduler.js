import { dueJobs, markJobSent, getTask, getUser } from './database.js';
import { sendTelegramMessage } from './telegram.js';
import { toISOUTC, formatForUser } from '../utils/dates.js';
let schedulerStarted = false;
let processingJobs = false;
export function startScheduler() {
    if (schedulerStarted) {
        console.log('⚠️ Scheduler already started, ignoring duplicate call');
        return;
    }
    schedulerStarted = true;
    console.log('🚀 Starting scheduler (every 1s at :00)...');
    setInterval(async () => {
        // Prevent concurrent execution
        if (processingJobs) {
            console.log('⏳ Scheduler already processing, skipping this cycle');
            return;
        }
        processingJobs = true;
        try {
            const jobs = dueJobs.all();
            if (jobs.length > 0) {
                console.log(`📋 Processing ${jobs.length} due jobs:`, jobs.map(j => ({ id: j.id, taskId: j.taskId.substring(0, 8) })));
            }
            for (const job of jobs) {
                const recipientId = job.userId ?? job.userPhone;
                const user = getUser.get(recipientId);
                const tz = user?.timezone || 'UTC';
                const task = getTask.get(job.taskId, recipientId);
                // Skip sending reminders for tasks not pending (defensive, in case external edits changed status)
                if (task && String(task.status).toLowerCase() !== 'pending') {
                    markJobSent.run({ id: job.id, sentAt: toISOUTC(new Date()) });
                    continue;
                }
                // Use the pre-generated message stored in the job
                let message = job.message || '';
                // Add missed task handling if needed
                const nowISO = toISOUTC(new Date());
                const isMissed = !!(task?.dueDate && new Date(nowISO) > new Date(task.dueDate) && Math.abs(new Date(task.dueDate).getTime() - new Date(job.runAt).getTime()) < 60_000);
                if (isMissed) {
                    message += ' Want to reschedule, mark complete, or cancel?';
                }
                // Fallback message if somehow no message was stored
                if (!message) {
                    const timeToShow = task?.dueDate || job.runAt;
                    const when = timeToShow ? ` at ${formatForUser(timeToShow, tz)}` : '';
                    const title = task?.description ? `: ${task.description}` : '';
                    message = isMissed
                        ? `⏰ We missed this one${title}${when}. Want to reschedule, mark complete, or cancel?`
                        : `⏰ Reminder${title}${when}.`;
                }
                // Mark as sent immediately to prevent race conditions
                const sentAt = toISOUTC(new Date());
                markJobSent.run({ id: job.id, sentAt });
                console.log(`📤 Sending reminder for job ${job.id} (task ${job.taskId.substring(0, 8)}): "${message.substring(0, 50)}..."`);
                sendTelegramMessage(recipientId, message)
                    .catch((error) => {
                    console.error('Failed to send reminder:', error);
                    // Note: We don't revert sentAt on failure to avoid potential loops
                    // The job will remain marked as sent even if message delivery failed
                });
            }
        }
        catch (error) {
            console.error('Scheduler error:', error);
        }
        finally {
            processingJobs = false;
        }
    }, 1000);
}
// Note: scheduleReminderJob function removed - using database polling scheduler only
//# sourceMappingURL=scheduler.js.map