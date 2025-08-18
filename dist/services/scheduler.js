import { dueJobs, markJobSent } from './database.js';
import { sendTelegramMessage } from './telegram.js';
import { toISOUTC } from '../utils/dates.js';
export function startScheduler() {
    console.log('Scheduler started (every 1s at :00).');
    setInterval(() => {
        try {
            const jobs = dueJobs.all();
            for (const job of jobs) {
                const message = `⏰ Reminder: You have a task due!\n\nTask ID: #${job.taskId}\n\nCheck your task list for details.`;
                sendTelegramMessage(job.userPhone, message)
                    .then(() => {
                    markJobSent.run({ id: job.id, sentAt: toISOUTC(new Date()) });
                })
                    .catch((error) => {
                    console.error('Failed to send reminder:', error);
                });
            }
        }
        catch (error) {
            console.error('Scheduler error:', error);
        }
    }, 1000);
}
//# sourceMappingURL=scheduler.js.map