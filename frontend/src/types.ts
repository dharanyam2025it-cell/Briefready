export type PriorityLevel = 'High Priority' | 'Medium Priority' | 'Low Priority'
export type MissingStatus = 'Missing' | 'To be confirmed'
export type DetailAuditStatus = 'Confirmed' | 'To be confirmed' | 'Missing'
export type ChecklistSource = 'confirmed' | 'scoping' | 'custom'

export interface ConfirmedItem {
  requirement: string
  category: string
  evidence: string
}

export interface UnclearItem {
  requirement: string
  category: string
  evidence: string
  reason: string
  suggested_clarification: string
}

export interface MissingItem {
  category: string
  status: MissingStatus
  explanation: string
  impact: string
}

export interface AmbiguityItem {
  term: string
  sentence: string
  why_unclear: string
  suggested_clarification: string
  source: 'radar' | 'ai' | 'both'
}

export interface MissingDetailCheck {
  category: string
  status: DetailAuditStatus
  evidence: string
  explanation: string
}

export interface ProjectBrief {
  project_title: string
  project_overview: string
  objectives: string
  confirmed_requirements: string
  features: string
  deliverables: string
  timeline: string
  responsibilities: string
  constraints: string
  pending_decisions: string
}

export interface ChecklistItem {
  id: string
  title: string
  completed: boolean
  source: ChecklistSource
  created_at: string
}

export interface ClientQuestion {
  id: string
  question: string
  priority: PriorityLevel
  related_item: string
  category: string
}

export interface AnalysisRecord {
  id: string
  title: string
  original_request: string
  created_at: string
  updated_at: string
  provider_used: string
  model_used: string
  no_guess_mode: boolean
  confirmed: ConfirmedItem[]
  unclear: UnclearItem[]
  missing: MissingItem[]
  ambiguity_radar: AmbiguityItem[]
  missing_details: MissingDetailCheck[]
  brief: ProjectBrief
  checklist: ChecklistItem[]
  client_questions: ClientQuestion[]
  verification_notes: string[]
}

export interface AnalysisSummary {
  id: string
  title: string
  original_request_preview: string
  created_at: string
  updated_at: string
  confirmed_count: number
  unclear_count: number
  missing_count: number
  ambiguity_count: number
  checklist_total: number
  checklist_completed: number
  provider_used: string
  model_used: string
}

export interface DashboardStats {
  total_requests: number
  total_confirmed: number
  total_unclear: number
  total_missing: number
  total_ambiguities: number
  total_checklist_items: number
  completed_checklist_items: number
  recent_analyses: AnalysisSummary[]
}

export interface ConfigStatus {
  configured: boolean
  provider: string | null
  provider_label: string | null
  model: string | null
  available_providers: string[]
  required_env_vars: string[]
  message: string
}

export interface AnalysisUpdatePayload {
  title?: string
  brief?: ProjectBrief
  checklist?: ChecklistItem[]
  client_questions?: ClientQuestion[]
}
