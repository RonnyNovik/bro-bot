import { CronJob } from 'cron';
import { dueJobs, markJobSent, getTask } from './db.js';
import { sendTelegramMessage } from './telegram.js';
import { toISOUTC } from './dates.js';
import { chatText } from './llm.js';
export function startScheduler() {
    const job = new CronJob('0 * * * * *', async () => {
        try {
            const rows = dueJobs.all();
            if (rows.length > 0) {
                console.log(`Scheduler check: ${rows.length} due jobs at ${new Date().toISOString()}`);
            }
            for (const r of rows) {
                const task = getTask.get(r.taskId, r.userId);
                if (!task)
                    continue;
                const chatId = String(r.userId);
                console.log(`Processing reminder for task ${r.taskId} at ${r.runAt}, current time: ${new Date().toISOString()}`);
                // Skip legacy Twilio phone numbers (e.g., +1555...) and mark as sent to avoid repeated failures
                if (!/^-?\d+$/.test(chatId)) {
                    console.warn('Skipping reminder for non-Telegram chat id; marking as sent:', chatId);
                    markJobSent.run({ id: r.id, sentAt: toISOUTC(new Date()) });
                    continue;
                }
                // Generate natural reminder message using LLM
                const reminderPrompt = `Generate a natural, friendly reminder message for this task. Be contextual and engaging, not generic.

Task: ${task.description}
Time: Now (it's time to do this)

Respond with just the reminder message, no JSON or formatting. Be natural and contextual to the task.`;
                try {
                    const { text: naturalMessage } = await chatText({
                        messages: [{ role: 'user', content: reminderPrompt }],
                        temperature: 0.7
                    });
                    const message = naturalMessage.trim() || `🔔 Time to: ${task.description}`;
                    await sendTelegramMessage(chatId, message);
                    // Mark as sent only after successful message delivery
                    markJobSent.run({ id: r.id, sentAt: toISOUTC(new Date()) });
                    console.log(`Successfully sent reminder for task ${r.taskId}`);
                }
                catch (error) {
                    console.error('Failed to send reminder, using fallback:', error);
                    try {
                        await sendTelegramMessage(chatId, `🔔 Time to: ${task.description}`);
                        // Mark as sent even with fallback message
                        markJobSent.run({ id: r.id, sentAt: toISOUTC(new Date()) });
                        console.log(`Successfully sent fallback reminder for task ${r.taskId}`);
                    }
                    catch (fallbackError) {
                        console.error('Failed to send fallback reminder:', fallbackError);
                        // Still mark as sent to prevent infinite retries
                        markJobSent.run({ id: r.id, sentAt: toISOUTC(new Date()) });
                        console.log(`Marked task ${r.taskId} as sent despite delivery failure`);
                    }
                }
            }
        }
        catch (e) {
            console.error('Scheduler error', e);
        }
    });
    job.start();
    console.log('Scheduler started (every 1s at :00).');
}
//# sourceMappingURL=scheduler.js.map