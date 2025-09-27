import OpenAI from 'openai'
import type { DbAction } from '../../types/index.js'
import { ENV } from '../../config/environment.js'
import { logEvent } from '../logs.js'
import { DEFAULT_TEXT_RESULTS, LLM_CONFIDENCE_THRESHOLD, LLM_TIMEOUT_MS } from './task-constants.js'
import { clamp } from './task-filters.js'
import { summarizeCandidate } from './task-candidates.js'
import type { TaskCandidate, UpdateActionResult, DeleteActionResult } from './task-types.js'

let llmClient: OpenAI | null = null

function getRankingClient(): OpenAI {
  if (llmClient) return llmClient
  if (!ENV.OPENAI_API_KEY) throw new Error('OPENAI_API_KEY missing for ranking')
  llmClient = new OpenAI({ apiKey: ENV.OPENAI_API_KEY })
  return llmClient
}

interface RankTaskArgs {
  userId: string
  action: 'update' | 'delete'
  context?: string
  queryHint?: string
  candidates: TaskCandidate[]
}

export async function rankTaskCandidates(args: RankTaskArgs): Promise<{ taskId: string | null; confidence: number; reasoning?: string }> {
  const { candidates, queryHint, context, userId, action } = args
  if (!candidates.length) return { taskId: null, confidence: 0 }

  const fallback = () => {
    const best = candidates[0]
    return {
      taskId: best?.task.id ?? null,
      confidence: clamp(best?.heuristicScore ?? 0.4, 0, 1),
      reasoning: `Selected using heuristic ranking fallback for ${action} action.`
    }
  }

  if (!ENV.OPENAI_API_KEY) return fallback()

  try {
    const client = getRankingClient()
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), LLM_TIMEOUT_MS)

    try {
      const candidateDetails = candidates.map((candidate, index) => {
        const { task, heuristicScore, reasons, evidence } = candidate
        const tags = task.tags.length ? task.tags.join(', ') : 'none'
        const reasonLine = reasons.length ? `reasons: ${reasons.join(' | ')}` : 'reasons: n/a'
        const similarity = evidence.textSimilarity !== undefined ? `, text_similarity: ${evidence.textSimilarity.toFixed(2)}` : ''
        const filterFields = evidence.filterFields.length ? `, filter_fields: ${evidence.filterFields.join(', ')}` : ''
        const idMatch = evidence.byId ? ', matched_by_id: true' : ''
        return `${index + 1}. id: ${task.id}
   description: ${task.description}
   status: ${task.status}, urgent: ${task.isUrgent}, important: ${task.isImportant}, due: ${task.dueDate ?? 'none'}, tags: ${tags}
   heuristic: ${heuristicScore.toFixed(2)}${similarity}${filterFields}${idMatch}
   ${reasonLine}`
      }).join('\n\n')

      const actionDescription = action === 'delete' ? 'delete a task' : 'update a task'
      const actionContext = context && context.trim().length ? context : 'not provided'

      const prompt = `A user (id: ${userId}) asked to ${actionDescription}.
Action context: ${actionContext}.
User hint: ${queryHint ?? 'not provided'}.
Candidate tasks:
${candidateDetails}

Return JSON with keys task_id (string|null), confidence (0-1 number), reasoning (string). Choose null if no candidate fits.`

      const res = await client.chat.completions.create({
        model: 'gpt-4o-mini',
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: `You help pick the best matching task to ${action}. Respond with strict JSON.` },
          { role: 'user', content: prompt }
        ],
        temperature: 0.1
      }, { signal: controller.signal })

      const text = res.choices[0]?.message?.content ?? ''
      let parsed: any = null
      try {
        parsed = JSON.parse(text)
      } catch (error) {
        logEvent({ level: 'error', scope: 'llm', message: 'Failed to parse ranking response', data: { text, error: String(error) } })
      }

      const taskId = typeof parsed?.task_id === 'string'
        ? parsed.task_id
        : typeof parsed?.taskId === 'string'
          ? parsed.taskId
          : null
      const confidence = typeof parsed?.confidence === 'number' ? clamp(parsed.confidence, 0, 1) : 0
      const reasoning = typeof parsed?.reasoning === 'string' ? parsed.reasoning : undefined

      return { taskId, confidence, reasoning }
    } finally {
      clearTimeout(timeout)
    }
  } catch (error) {
    logEvent({ level: 'error', scope: 'llm', message: 'Ranking call failed', data: String(error) })
    return fallback()
  }
}

export function buildNeedsConfirmationResult(
  action: 'update' | 'delete',
  candidates: TaskCandidate[],
  rankingOutcome: { confidence: number; reasoning?: string },
  additional?: { updateFields?: Record<string, unknown> }
): UpdateActionResult | DeleteActionResult {
  const base = {
    status: 'needs_confirmation' as const,
    confidence: rankingOutcome.confidence,
    reasoning: rankingOutcome.reasoning,
    candidates: candidates.slice(0, DEFAULT_TEXT_RESULTS).map(summarizeCandidate)
  }

  if (action === 'update') {
    return {
      ...base,
      message: 'I found a few possible tasks but none were a confident match. Can you specify which one to update?',
      updateFields: additional?.updateFields
    }
  }

  return {
    ...base,
    message: 'I found a few possible tasks but none were a confident match. Can you specify which one to delete?'
  }
}

export function hasSufficientConfidence(confidence?: number): boolean {
  return (confidence ?? 0) >= LLM_CONFIDENCE_THRESHOLD
}
