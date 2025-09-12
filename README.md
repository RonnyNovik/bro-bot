# Bro Bot - Telegram Task Assistant

A professional Telegram bot for task management and reminders, built with TypeScript, Node.js, and SQLite.

## Features

- **Natural Language Processing**: Understands natural language for task creation and scheduling
- **Task Management**: Create, update, and list tasks with priority levels
- **Smart Reminders**: Automatic scheduling and notifications
- **Priority System**: Urgency and importance-based task categorization
- **Conversation Memory**: Maintains context across interactions
- **Easy Webhook Setup**: Automatic webhook configuration with ngrok

### ADR: Tasks V2 (Feature Flagged)

We introduced a feature-flagged v2 flow for tasks and reminders controlled by `FEATURE_TASKS_V2` (default true in development).

Key changes (no schema changes, backward compatible):

- Intent handling behavior preserved; v2 clarifies missing times for reminder-like inputs instead of guessing.
- Deduplication: new tasks are deduped against existing pending tasks by normalized description. If found, we update instead of duplicating.
- Job reconciliation: on create/update with due date, we cancel unsent jobs for the task and regenerate reminder jobs based on policy.
- Reminder policy implemented as deterministic cadences:
  - Urgent & Important: 2h before, hourly until due, at due; if due >24h away: daily 09:00 until day-of, then hourly day-of.
  - Important only: every 2 days at 09:00 until due, plus morning-of.
  - Urgent only: 1h after creation, every 3h until due, plus at due.
  - Neither: single at due.
- Messaging standardization: confirmation includes one line mirroring the task and one line stating due time and reminder plan.
- Scheduler safeguards: skip reminders for non-pending tasks.

Rollback: set `FEATURE_TASKS_V2=false` to restore legacy behavior (single reminder at due, no dedupe/reconciliation, heuristic due-time guessing).

## Architecture

The codebase follows a clean, modular architecture:

```
src/
├── config/
│   └── environment.ts      # Environment configuration
├── services/
│   ├── database.ts         # Database operations
│   ├── telegram.ts         # Telegram bot integration
│   ├── llm.ts             # AI/LLM integration
│   ├── scheduler.ts       # Reminder scheduling
│   └── memory.ts          # Conversation memory
├── handlers/
│   └── taskHandlers.ts    # Task-specific business logic
├── types/
│   └── index.ts           # TypeScript type definitions
├── utils/
│   └── dates.ts           # Date/time utilities
├── app.ts                 # Main application setup
└── index.ts              # Entry point
```

## Key Design Principles

- **Separation of Concerns**: Each module has a single responsibility
- **Type Safety**: Full TypeScript coverage with Zod validation
- **Error Handling**: Comprehensive error handling and logging
- **Modularity**: Easy to test, maintain, and extend
- **Clean Code**: Professional, readable, and well-documented

## Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Environment variables**:
   Create a `.env` file with:
   ```
   TELEGRAM_BOT_TOKEN=your_bot_token
   OPENAI_API_KEY=your_openai_key
   DEFAULT_TZ=UTC
   PORT=3000
   NGROK_URL=https://your-ngrok-url.ngrok.io  # Optional, for webhook setup
   ```

3. **Build and run**:
   ```bash
   npm run build
   cp prompts.json dist/
   node dist/index.js
   ```

## Webhook Setup with ngrok

The bot automatically sets up webhooks when `NGROK_URL` is provided in your environment variables.

### Manual Webhook Management

You can also manage webhooks manually using the provided scripts:

```bash
# Get current webhook info
npm run webhook:info

# Delete current webhook
npm run webhook:delete

# Set webhook using NGROK_URL from .env
npm run webhook:set
```

### Development Workflow

1. **Start ngrok**:
   ```bash
   ngrok http 3000
   ```

2. **Copy the ngrok URL** (e.g., `https://abc123.ngrok.io`) to your `.env` file:
   ```
   NGROK_URL=https://abc123.ngrok.io
   ```

3. **Start the bot**:
   ```bash
   npm run build && npm start
   ```

The bot will automatically set up the webhook to `https://abc123.ngrok.io/webhook` when it starts.

## Usage

Send natural language messages to the bot:

- "Remind me to buy groceries tomorrow at 6pm"
- "Save task: clean the house"
- "Show my tasks"
- "Update task 5 to high priority"

## Development

- **Build**: `npm run build`
- **Type checking**: `npm run type-check`
- **Clean build**: `rm -rf dist && npm run build`
- **Webhook management**: See webhook setup section above

## Database Schema

- **users**: User profiles and preferences
- **tasks**: Task storage with priority levels
- **reminder_jobs**: Scheduled reminders

## Contributing

1. Follow the established modular structure
2. Add proper TypeScript types
3. Include error handling
4. Write clean, readable code
5. Test thoroughly before submitting

