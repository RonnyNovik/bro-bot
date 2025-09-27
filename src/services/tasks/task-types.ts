export interface NormalizedTask {
  id: string
  userId: string
  description: string
  isUrgent: boolean
  isImportant: boolean
  dueDate: string | null
  createdAt: string
  tags: string[]
  status: string
}

export interface CandidateEvidence {
  byId: boolean
  filterFields: string[]
  textSimilarity?: number
}

export interface TaskCandidate {
  task: NormalizedTask
  heuristicScore: number
  reasons: string[]
  evidence: CandidateEvidence
}

export interface TaskCandidateSummary {
  id: string
  description: string
  status: string
  dueDate: string | null
  isUrgent: boolean
  isImportant: boolean
  tags: string[]
  score: number
  reasons: string[]
}

export interface UpdateActionResult {
  status: 'updated' | 'needs_confirmation' | 'not_found' | 'invalid'
  message: string
  task?: NormalizedTask
  candidates?: TaskCandidateSummary[]
  confidence?: number
  reasoning?: string
  updateFields?: Record<string, unknown>
}

export interface DeleteActionResult {
  status: 'deleted' | 'needs_confirmation' | 'not_found' | 'invalid'
  message: string
  taskId?: string
  candidates?: TaskCandidateSummary[]
  confidence?: number
  reasoning?: string
}
