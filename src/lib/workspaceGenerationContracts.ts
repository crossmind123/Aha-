export type AiWorkspaceActivityStage =
  | 'WAITING_MODEL'
  | 'RESPONDING'
  | 'THINKING'
  | 'GENERATING_TOOL_INPUT'
  | 'GENERATING_CODE'
  | 'EXECUTING_COMMAND'
  | 'EXECUTING_TOOL'
  | 'EDITING_FILES'
  | 'QUEUED_IMAGE'
  | 'GENERATING_IMAGE'
  | 'VALIDATING'
  | 'WAITING_IMAGES'
  | (string & {})

export type AiWorkspaceActivityStatus =
  | 'WAITING'
  | 'QUEUED'
  | 'RUNNING'
  | 'COMPLETED'
  | 'FAILED'
  | 'CANCELLED'
  | 'STOPPED'
  | 'INTERRUPTED'
  | (string & {})

export type AiWorkspaceActivityOperation = {
  operationId: string
  stage: AiWorkspaceActivityStage
  status: AiWorkspaceActivityStatus
  paths: string[]
  text: string
  startedAt: string
  lastActivityAt: string
  sequence: number
}

export type AiWorkspaceActivitySnapshot = {
  runId: string
  runStartedAt: string
  sequence: number
  operations: AiWorkspaceActivityOperation[]
}

export type AiWorkspacePreviewCheckpoint = {
  runId: string
  entryPath: string
  revision: number
  readyAt: string
  fingerprint: string
}

export type AiWorkspaceImageJob = {
  jobId: string
  runId: string
  requestId: string
  status: string
  targetPath: string
  path: string
  createdAt: string
  updatedAt: string
  [key: string]: unknown
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value))
}

function readString(record: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}

function readNumber(record: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = record[key]
    if (typeof value === 'number' && Number.isFinite(value)) return value
  }
  return 0
}

export function normalizeAiWorkspaceActivityOperation(value: unknown): AiWorkspaceActivityOperation | null {
  if (!isRecord(value)) return null
  const operationId = readString(value, 'operationId', 'operation_id')
  if (!operationId) return null
  const paths = Array.isArray(value.paths)
    ? value.paths.filter((item): item is string => typeof item === 'string' && Boolean(item.trim())).map((item) => item.trim())
    : []
  return {
    operationId,
    stage: readString(value, 'stage').toUpperCase() as AiWorkspaceActivityStage,
    status: readString(value, 'status').toUpperCase() as AiWorkspaceActivityStatus,
    paths,
    text: readString(value, 'text'),
    startedAt: readString(value, 'startedAt', 'started_at'),
    lastActivityAt: readString(value, 'lastActivityAt', 'last_activity_at'),
    sequence: readNumber(value, 'sequence'),
  }
}

export function normalizeAiWorkspaceActivity(value: unknown): AiWorkspaceActivitySnapshot | null {
  if (!isRecord(value)) return null
  const runId = readString(value, 'runId', 'run_id')
  if (!runId) return null
  return {
    runId,
    runStartedAt: readString(value, 'runStartedAt', 'run_started_at'),
    sequence: readNumber(value, 'sequence'),
    operations: Array.isArray(value.operations)
      ? value.operations.map(normalizeAiWorkspaceActivityOperation).filter((item): item is AiWorkspaceActivityOperation => Boolean(item))
      : [],
  }
}

export function normalizeAiWorkspacePreviewCheckpoint(value: unknown): AiWorkspacePreviewCheckpoint | null {
  if (!isRecord(value)) return null
  const runId = readString(value, 'runId', 'run_id')
  const entryPath = readString(value, 'entryPath', 'entry_path')
  const revision = readNumber(value, 'revision')
  if (!runId || !entryPath || revision <= 0) return null
  return {
    runId,
    entryPath,
    revision,
    readyAt: readString(value, 'readyAt', 'ready_at'),
    fingerprint: readString(value, 'fingerprint'),
  }
}

export function normalizeAiWorkspaceImageJob(value: unknown): AiWorkspaceImageJob | null {
  if (!isRecord(value)) return null
  const jobId = readString(value, 'jobId', 'job_id', 'id')
  const requestId = readString(value, 'requestId', 'request_id')
  if (!jobId && !requestId) return null
  return {
    ...value,
    jobId: jobId || requestId,
    runId: readString(value, 'runId', 'run_id'),
    requestId,
    status: readString(value, 'status').toUpperCase(),
    targetPath: readString(value, 'targetPath', 'target_path'),
    path: readString(value, 'path'),
    createdAt: readString(value, 'createdAt', 'created_at'),
    updatedAt: readString(value, 'updatedAt', 'updated_at'),
  }
}
