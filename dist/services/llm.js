import OpenAI from 'openai';
import { ENV } from '../config/environment.js';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import { handleBriefUserAction, handleChatAction, handleDbAction, handleListTasksAction, handleRequestInfoAction, handleSchedulerAction, handleStartupAction } from '../handlers/intent.js';
import { sendTelegramMessage } from './telegram.js';
import { logEvent } from './logs.js';
const __dirname = fileURLToPath(new URL('.', import.meta.url));
const prompts = JSON.parse(readFileSync(join(__dirname, '../../prompts.json'), 'utf8'));
let openaiClientSingleton = null;
function getOpenAI() {
    if (openaiClientSingleton)
        return openaiClientSingleton;
    if (!ENV.OPENAI_API_KEY)
        throw new Error('OPENAI_API_KEY missing');
    openaiClientSingleton = new OpenAI({ apiKey: ENV.OPENAI_API_KEY });
    return openaiClientSingleton;
}
/**
 * Ensures the system prompt is always the first message in the array
 * If no system message exists, it will be added at the beginning
 */
function ensureSystemPromptFirst(messages) {
    // Check if first message is already a system message
    if (messages.length > 0 && messages[0].role === 'system') {
        return messages;
    }
    // If no system message exists, add a default one
    return [
        { role: 'system', content: buildIntentSystemPrompt() },
        ...messages
    ];
}
export async function chatText(args) {
    if (!ENV.OPENAI_API_KEY)
        return { text: '' };
    const openai = getOpenAI();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), args.timeoutMs ?? 15000);
    try {
        // Ensure system prompt is always first
        const messages = ensureSystemPromptFirst(args.messages);
        const res = await openai.chat.completions.create({
            model: args.model ?? 'gpt-4o-mini',
            messages: messages,
            temperature: args.temperature ?? 0.2,
            max_tokens: args.maxTokens
        }, { signal: controller.signal });
        const text = res.choices[0]?.message?.content ?? '';
        return { text };
    }
    finally {
        clearTimeout(timeout);
    }
}
export async function chatJSON(args) {
    if (!ENV.OPENAI_API_KEY)
        return { object: null, text: '' };
    const openai = getOpenAI();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), args.timeoutMs ?? 15000);
    try {
        // Ensure system prompt is always first
        const messages = ensureSystemPromptFirst(args.messages);
        const res = await openai.chat.completions.create({
            model: args.model ?? 'gpt-4o',
            response_format: { type: 'json_object' },
            messages: messages,
            temperature: args.temperature ?? 0.1,
            max_tokens: args.maxTokens
        }, { signal: controller.signal });
        const text = res.choices[0]?.message?.content ?? '';
        let object = null;
        try {
            object = JSON.parse(text);
        }
        catch { }
        return { object, text };
    }
    finally {
        clearTimeout(timeout);
    }
}
function buildIntentSystemPrompt() {
    const { system, priorityPolicy } = prompts;
    const goals = system.goals.map((goal) => `- ${goal}`).join('\n');
    const dateTimeRules = system.dateTimeRules.map((rule) => `- ${rule}`).join('\n');
    const schemas = system.schemas.join('\n');
    const rules = system.rules.map((rule) => `- ${rule}`).join('\n');
    const responseStyleGuides = system.responseStyleGuides
        ? system.responseStyleGuides
            .filter((ex) => typeof ex === 'object' && ex.input)
            .map((ex) => {
            if (ex.styleNote) {
                return `  "${ex.input}" -> ${ex.styleNote}`;
            }
            return `  for example: "${ex.input}" the response would be "${ex.output}"`;
        }).join('\n')
        : '';
    // Add current time context
    const now = new Date();
    const currentTime = now.toISOString();
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return `${system.role}

CURRENT TIME CONTEXT:
- Current UTC time: ${currentTime}
- Server timezone: ${timeZone}
- When calculating future times, use the current time as reference

Goals:
${goals}

Date/Time rules:
${dateTimeRules}

Schema (one of):
${schemas}

Rules:
${rules}

Style Guidelines (create original responses in this style):
${responseStyleGuides}

Priority policy (JSON). Use this strictly to set urgency and importance:
${JSON.stringify(priorityPolicy, null, 2)}`;
}
/**
 * Processes a user message through the LLM to determine intent and execute appropriate actions
 * @param message - User's message text
 * @param chatId - User's chat ID
 * @param history - Conversation history
 * @returns Promise<void>
 */
export async function processUserMessage(message, chatId, history) {
    try {
        // Create messages array with conversation history
        const messages = [
            ...history,
            { role: 'user', content: message }
        ];
        // Get intent response from LLM
        const { object: intentResponse, text } = await chatJSON({
            messages,
            temperature: 0.1,
            maxTokens: 500
        });
        // Log raw LLM response for debugging
        logEvent({
            level: 'debug',
            scope: 'llm',
            message: 'Raw LLM response',
            data: { chatId, rawResponse: text, parsedResponse: intentResponse }
        });
        if (intentResponse) {
            await handleIntent(intentResponse, chatId, message);
            logEvent({
                level: 'info',
                scope: 'llm',
                message: 'Intent processed successfully',
                data: {
                    intentType: 'toolChain' in intentResponse ? 'toolChain' : intentResponse.intent,
                    chainLength: 'toolChain' in intentResponse ? intentResponse.toolChain.length : 1,
                    chatId,
                    llmResponse: text
                }
            });
        }
        else {
            // Fallback to chat action if no valid intent
            await handleChatAction({ message: 'I understand you, but I need a bit more clarity to help you properly.' }, chatId, message);
        }
    }
    catch (error) {
        logEvent({
            level: 'error',
            scope: 'llm',
            message: 'Error processing user message',
            data: String(error)
        });
        await sendTelegramMessage(chatId, 'Sorry, something went wrong. Please try again.');
    }
}
export async function handleIntent(intentResponse, chatId, originalMessage) {
    // Check if this is a tool chain response
    if ('toolChain' in intentResponse) {
        await executeToolChain(intentResponse, chatId, originalMessage);
        return;
    }
    // Handle single intent
    await executeSingleIntent(intentResponse, chatId, originalMessage);
}
/**
 * Executes a tool chain sequentially with rollback support
 * @param toolChainResponse - Tool chain response containing array of actions
 * @param chatId - User's chat ID
 * @param originalMessage - Original user message
 */
async function executeToolChain(toolChainResponse, chatId, originalMessage) {
    logEvent({
        level: 'info',
        scope: 'llm',
        message: 'Executing tool chain',
        data: { chatId, chainLength: toolChainResponse.toolChain.length }
    });
    const executionContext = {};
    const rollbackActions = [];
    try {
        for (let i = 0; i < toolChainResponse.toolChain.length; i++) {
            const action = toolChainResponse.toolChain[i];
            logEvent({
                level: 'debug',
                scope: 'llm',
                message: `Executing tool chain step ${i + 1}/${toolChainResponse.toolChain.length}`,
                data: { chatId, intent: action.intent, step: i + 1 }
            });
            // Execute the action and capture any results for future steps
            const result = await executeSingleIntentWithContext(action, chatId, originalMessage, executionContext);
            // Check if the action failed
            if (result && result.success === false) {
                throw new Error(`Tool chain step ${i + 1} failed: ${result.message || 'Unknown error'}`);
            }
            // Store results in context for later actions (e.g., taskId from dbAction create)
            if (result) {
                executionContext[`step_${i}_result`] = result;
                if (action.intent === 'dbAction' && result.taskId) {
                    executionContext.lastCreatedTaskId = result.taskId;
                    // Add rollback action for created tasks
                    rollbackActions.push(async () => {
                        try {
                            const { deleteTask } = await import('../services/database.js');
                            deleteTask.run(result.taskId, chatId);
                            logEvent({
                                level: 'info',
                                scope: 'rollback',
                                message: 'Rolled back task creation',
                                data: { taskId: result.taskId, chatId }
                            });
                        }
                        catch (rollbackError) {
                            logEvent({
                                level: 'error',
                                scope: 'rollback',
                                message: 'Failed to rollback task creation',
                                data: { taskId: result.taskId, chatId, error: String(rollbackError) }
                            });
                        }
                    });
                }
                if (action.intent === 'schedulerAction' && result.jobId) {
                    // Add rollback action for scheduled jobs
                    const taskIdForRollback = executionContext.lastCreatedTaskId || action.payload.taskId;
                    rollbackActions.push(async () => {
                        try {
                            const { deleteJob } = await import('../services/database.js');
                            deleteJob.run(result.jobId, taskIdForRollback, chatId);
                            logEvent({
                                level: 'info',
                                scope: 'rollback',
                                message: 'Rolled back job creation',
                                data: { jobId: result.jobId, taskId: taskIdForRollback, chatId }
                            });
                        }
                        catch (rollbackError) {
                            logEvent({
                                level: 'error',
                                scope: 'rollback',
                                message: 'Failed to rollback job creation',
                                data: { jobId: result.jobId, taskId: taskIdForRollback, chatId, error: String(rollbackError) }
                            });
                        }
                    });
                }
            }
        }
        logEvent({
            level: 'info',
            scope: 'llm',
            message: 'Tool chain executed successfully',
            data: { chatId, totalSteps: toolChainResponse.toolChain.length }
        });
    }
    catch (error) {
        logEvent({
            level: 'error',
            scope: 'llm',
            message: 'Tool chain execution failed, attempting rollback',
            data: { chatId, error: String(error), rollbackActionsCount: rollbackActions.length }
        });
        // Execute rollback actions in reverse order
        for (let i = rollbackActions.length - 1; i >= 0; i--) {
            try {
                await rollbackActions[i]();
            }
            catch (rollbackError) {
                logEvent({
                    level: 'error',
                    scope: 'rollback',
                    message: 'Rollback action failed',
                    data: { chatId, stepIndex: i, error: String(rollbackError) }
                });
            }
        }
        // Send error message to user
        await sendTelegramMessage(chatId, 'Sorry, something went wrong while processing your request. Any partial changes have been rolled back. Please try again.');
        throw error;
    }
}
/**
 * Executes a single intent action
 * @param intentResponse - Single intent response
 * @param chatId - User's chat ID
 * @param originalMessage - Original user message
 */
async function executeSingleIntent(intentResponse, chatId, originalMessage) {
    return await executeSingleIntentWithContext(intentResponse, chatId, originalMessage, {});
}
/**
 * Executes a single intent action with execution context
 * @param intentResponse - Single intent response
 * @param chatId - User's chat ID
 * @param originalMessage - Original user message
 * @param context - Execution context from previous steps
 */
async function executeSingleIntentWithContext(intentResponse, chatId, originalMessage, context = {}) {
    switch (intentResponse.intent) {
        case 'briefUserAction':
            const briefResponse = await handleBriefUserAction({ chatId, message: originalMessage });
            await sendTelegramMessage(chatId, briefResponse);
            return { response: briefResponse };
        case 'dbAction':
            // Inject context data if available (e.g., taskId from previous steps)
            const dbPayload = { ...intentResponse.payload };
            if (!dbPayload.taskId && context.lastCreatedTaskId && (dbPayload.action === 'update' || dbPayload.action === 'delete')) {
                dbPayload.taskId = context.lastCreatedTaskId;
            }
            const dbResult = await handleDbAction(dbPayload, chatId);
            return dbResult;
        case 'schedulerAction':
            // Inject taskId and userId from context if not provided
            const schedulerPayload = { ...intentResponse.payload };
            if (!schedulerPayload.taskId && context.lastCreatedTaskId) {
                schedulerPayload.taskId = context.lastCreatedTaskId;
            }
            if (!schedulerPayload.userId) {
                schedulerPayload.userId = chatId;
            }
            // Validate that taskId exists
            if (!schedulerPayload.taskId) {
                logEvent({
                    level: 'error',
                    scope: 'llm',
                    message: 'schedulerAction requires taskId but none was provided or found in context',
                    data: { chatId, payload: schedulerPayload, contextKeys: Object.keys(context) }
                });
                // Provide helpful guidance based on the situation
                await sendTelegramMessage(chatId, 'I need either:\n' +
                    '• A task ID if you want to add a reminder to an existing task, or\n' +
                    '• To create a new task first if this is for something new\n\n' +
                    'Please tell me what you want to be reminded about and when.');
                return { success: false, message: 'Cannot schedule reminder: no task ID available. Need existing task ID or task creation first.' };
            }
            const schedulerResult = await handleSchedulerAction(schedulerPayload);
            return schedulerResult;
        case 'listTasksAction':
            const listResponse = await handleListTasksAction({ chatId });
            await sendTelegramMessage(chatId, listResponse);
            return { response: listResponse };
        case 'startupAction':
            await handleStartupAction(chatId);
            return { success: true };
        case 'requestInfoAction':
            await handleRequestInfoAction(intentResponse.payload, chatId);
            return { success: true };
        case 'chatAction':
            await handleChatAction(intentResponse.payload, chatId, originalMessage);
            return { success: true };
        default:
            await handleChatAction({ message: originalMessage ?? '' }, chatId, originalMessage);
            return { success: true };
    }
}
//# sourceMappingURL=llm.js.map