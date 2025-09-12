import 'dotenv/config';
function must(name) {
    const v = process.env[name];
    if (!v)
        throw new Error(`Missing env var: ${name}`);
    return v;
}
export const ENV = {
    PORT: Number(process.env.PORT ?? 3000),
    TELEGRAM_BOT_TOKEN: must('TELEGRAM_BOT_TOKEN'),
    OPENAI_API_KEY: process.env.OPENAI_API_KEY ?? '',
    DEFAULT_TZ: process.env.DEFAULT_TZ ?? 'UTC',
    NGROK_URL: process.env.NGROK_URL,
    FEATURE_TASKS_V2: String(process.env.FEATURE_TASKS_V2 ?? 'true').toLowerCase() === 'true'
};
//# sourceMappingURL=environment.js.map