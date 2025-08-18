import { Bot } from 'grammy';
import { ENV } from '../config/environment.js';
export const bot = new Bot(ENV.TELEGRAM_BOT_TOKEN);
// Initialize the bot
export async function initializeBot() {
    try {
        await bot.init();
        console.log('Telegram bot initialized successfully');
        // Set up webhook if NGROK_URL is provided
        if (ENV.NGROK_URL) {
            await setupWebhook();
        }
    }
    catch (error) {
        console.error('Failed to initialize Telegram bot:', error);
        throw error;
    }
}
// Set up webhook with ngrok URL
async function setupWebhook() {
    try {
        const webhookUrl = `${ENV.NGROK_URL}/webhook`;
        await bot.api.setWebhook(webhookUrl);
        console.log(`Webhook set to: ${webhookUrl}`);
    }
    catch (error) {
        console.error('Failed to set webhook:', error);
        throw error;
    }
}
// Get webhook info
export async function getWebhookInfo() {
    try {
        const info = await bot.api.getWebhookInfo();
        console.log('Webhook info:', info);
    }
    catch (error) {
        console.error('Failed to get webhook info:', error);
    }
}
// Delete webhook (useful for development)
export async function deleteWebhook() {
    try {
        await bot.api.deleteWebhook();
        console.log('Webhook deleted successfully');
    }
    catch (error) {
        console.error('Failed to delete webhook:', error);
    }
}
export async function sendTelegramMessage(chatId, message) {
    try {
        await bot.api.sendMessage(chatId, message, { parse_mode: 'Markdown' });
    }
    catch (error) {
        console.error('Failed to send Telegram message:', error);
        // Fallback without markdown if markdown parsing fails
        try {
            await bot.api.sendMessage(chatId, message);
        }
        catch (fallbackError) {
            console.error('Failed to send fallback message:', fallbackError);
        }
    }
}
//# sourceMappingURL=telegram.js.map