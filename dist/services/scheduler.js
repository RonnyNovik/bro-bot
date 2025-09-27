import { findDueReminderJobs, markReminderJobSent, findTaskById, findUserById } from './database.js';
import { sendTelegramMessage } from './telegram.js';
import { toISOUTC, formatForUser } from '../utils/dates.js';
let schedulerStarted = false;
let processingJobs = false;
export function startScheduler() {
    if (schedulerStarted) {
        console.log('Scheduler already started, ignoring duplicate call');
        return;
    }
    schedulerStarted = true;
    console.log('Starting scheduler (every 1s)...');
    setInterval(async () => {
        if (processingJobs) {
            console.log('Scheduler already processing, skipping this cycle');
            return;
        }
        processingJobs = true;
        try {
            const jobs = findDueReminderJobs();
            if (jobs.length > 0) {
                console.log(`Processing ${jobs.length} due jobs`, jobs.map(job => ({ id: job.id, taskId: job.taskId.slice(0, 8) })));
            }
            for (const job of jobs) {
                await processJob(job);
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
async function processJob(job) {
    const recipientId = job.userId;
    const user = findUserById(recipientId);
    const timezone = user?.timezone || 'UTC';
    const task = findTaskById(job.taskId, recipientId);
    if (task && String(task.status).toLowerCase() !== 'pending') {
        markReminderJobSent(job.id, toISOUTC(new Date()));
        return;
    }
    let message = job.message || '';
    const nowISO = toISOUTC(new Date());
    const isMissed = !!(task?.dueDate && new Date(nowISO) > new Date(task.dueDate) && Math.abs(new Date(task.dueDate).getTime() - new Date(job.runAt).getTime()) < 60_000);
    if (isMissed) {
        message += message.endsWith('.') ? ' Want to reschedule, mark complete, or cancel?' : ' Want to reschedule, mark complete, or cancel?';
    }
    if (!message) {
        const timeToShow = task?.dueDate || job.runAt;
        const when = timeToShow ? ` at ${formatForUser(timeToShow, timezone)}` : '';
        const title = task?.description ? `: ${task.description}` : '';
        message = isMissed
            ? `We missed this one${title}${when}. Want to reschedule, mark complete, or cancel?`
            : `Reminder${title}${when}.`;
    }
    const sentAt = toISOUTC(new Date());
    markReminderJobSent(job.id, sentAt);
    console.log(`Sending reminder for job ${job.id} (task ${job.taskId.slice(0, 8)}): "${message.slice(0, 50)}..."`);
    try {
        await sendTelegramMessage(recipientId, message);
    }
    catch (error) {
        console.error('Failed to send reminder:', error);
    }
}
//# sourceMappingURL=scheduler.js.map