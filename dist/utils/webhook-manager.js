#!/usr/bin/env node
import 'dotenv/config';
import { ENV } from '../config/environment.js';
import { bot, getWebhookInfo, deleteWebhook } from '../services/telegram.js';
async function main() {
    const command = process.argv[2];
    if (!ENV.TELEGRAM_BOT_TOKEN) {
        console.error('TELEGRAM_BOT_TOKEN is required');
        process.exit(1);
    }
    try {
        await bot.init();
        switch (command) {
            case 'info':
                console.log('Getting webhook info...');
                await getWebhookInfo();
                break;
            case 'delete':
                console.log('Deleting webhook...');
                await deleteWebhook();
                break;
            case 'set':
                if (!ENV.NGROK_URL) {
                    console.error('NGROK_URL is required for setting webhook');
                    process.exit(1);
                }
                console.log(`Setting webhook to: ${ENV.NGROK_URL}/webhook`);
                await bot.api.setWebhook(`${ENV.NGROK_URL}/webhook`);
                console.log('Webhook set successfully!');
                break;
            default:
                console.log('Usage:');
                console.log('  npm run webhook:info    - Get current webhook info');
                console.log('  npm run webhook:delete  - Delete current webhook');
                console.log('  npm run webhook:set     - Set webhook using NGROK_URL');
                break;
        }
    }
    catch (error) {
        console.error('Error:', error);
        process.exit(1);
    }
    finally {
        process.exit(0);
    }
}
main();
//# sourceMappingURL=webhook-manager.js.map