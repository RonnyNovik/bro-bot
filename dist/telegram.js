import { Telegraf } from 'telegraf';
import { ENV } from './env.js';
export const bot = new Telegraf(ENV.TELEGRAM_BOT_TOKEN);
export async function sendTelegramMessage(chatId, message) {
    try {
        await bot.telegram.sendMessage(chatId, message);
    }
    catch (error) {
        console.error('Failed to send Telegram message:', error);
        throw error;
    }
}
export async function sendTelegramMessageWithParseMode(chatId, message, parseMode = 'HTML') {
    try {
        await bot.telegram.sendMessage(chatId, message, { parse_mode: parseMode });
    }
    catch (error) {
        console.error('Failed to send Telegram message with parse mode:', error);
        throw error;
    }
}
//# sourceMappingURL=telegram.js.map