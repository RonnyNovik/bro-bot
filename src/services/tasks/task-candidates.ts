import type { DbAction } from '../../types/index.js'
import { findTaskById, listTasksForUser } from '../database/repositories/tasks.js'
import { DEFAULT_TEXT_RESULTS, MAX_TEXT_RESULTS } from './task-constants.js'
import { evaluateFilterMatch, computeTextSimilarity } from './task-filters.js'
import { normalizeTask } from './task-normalizer.js'
import type { TaskCandidate, TaskCandidateSummary, NormalizedTask } from './task-types.js'

export function resolveTaskCandidates(userId: string, selector: NonNullable<DbAction['selector']>): TaskCandidate[] {
  const candidateMap = new Map<string, TaskCandidate>()
  const allTasks = listTasksForUser(userId).map(normalizeTask)

  if (selector.by_id) {
    const row = findTaskById(selector.by_id, userId)
    if (row) {
      const task = normalizeTask(row)
      const candidate = ensureCandidate(candidateMap, task)
      candidate.evidence.byId = true
      candidate.heuristicScore = Math.max(candidate.heuristicScore, 0.98)
      addReason(candidate.reasons, 'Matched by explicit task id')
    }
  }

  const filterSelector = selector.by_filters
  if (filterSelector?.table === 'tasks' && filterSelector.filters) {
    for (const task of allTasks) {
      const { matches, matchedFields, strength } = evaluateFilterMatch(task, filterSelector.filters as Record<string, unknown>)
      if (!matches) continue
      const candidate = ensureCandidate(candidateMap, task)
      matchedFields.forEach(field => addFilterField(candidate, field))
      candidate.heuristicScore = Math.max(candidate.heuristicScore, 0.55 + strength * 0.35)
      addReason(candidate.reasons, `Matches filters: ${matchedFields.join(', ')}`)
    }
  }

  if (selector.by_text?.query) {
    const query = selector.by_text.query.trim()
    if (query) {
      const limit = Math.min(selector.by_text.top_k ?? DEFAULT_TEXT_RESULTS, MAX_TEXT_RESULTS)
      const scored = allTasks
        .map(task => ({ task, similarity: computeTextSimilarity(task.description, query) }))
        .filter(entry => entry.similarity > 0)
        .sort((a, b) => b.similarity - a.similarity)
        .slice(0, limit)

      for (const { task, similarity } of scored) {
        const candidate = ensureCandidate(candidateMap, task)
        candidate.evidence.textSimilarity = Math.max(candidate.evidence.textSimilarity ?? 0, similarity)
        candidate.heuristicScore = Math.max(candidate.heuristicScore, 0.45 + similarity * 0.4)
        addReason(candidate.reasons, `Description similar to query (score ${similarity.toFixed(2)})`)
      }
    }
  }

  return Array.from(candidateMap.values()).sort((a, b) => b.heuristicScore - a.heuristicScore)
}

export function summarizeCandidate(candidate: TaskCandidate): TaskCandidateSummary {
  return {
    id: candidate.task.id,
    description: candidate.task.description,
    status: candidate.task.status,
    dueDate: candidate.task.dueDate,
    isUrgent: candidate.task.isUrgent,
    isImportant: candidate.task.isImportant,
    tags: candidate.task.tags,
    score: Number(candidate.heuristicScore.toFixed(3)),
    reasons: candidate.reasons
  }
}

function ensureCandidate(map: Map<string, TaskCandidate>, task: NormalizedTask): TaskCandidate {
  const existing = map.get(task.id)
  if (existing) return existing
  const candidate: TaskCandidate = {
    task,
    heuristicScore: 0.2,
    reasons: [],
    evidence: { byId: false, filterFields: [] }
  }
  map.set(task.id, candidate)
  return candidate
}

function addReason(reasons: string[], reason: string) {
  if (!reasons.includes(reason)) reasons.push(reason)
}

function addFilterField(candidate: TaskCandidate, field: string) {
  if (!candidate.evidence.filterFields.includes(field)) candidate.evidence.filterFields.push(field)
}
