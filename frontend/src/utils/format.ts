import type { AnalysisRecord, ChecklistItem, ClientQuestion, ProjectBrief } from '../types'

export const BRIEF_SECTION_FIELDS: { key: keyof ProjectBrief; label: string; rows: number }[] = [
  { key: 'project_title', label: 'Project Title', rows: 1 },
  { key: 'project_overview', label: 'Project Overview', rows: 3 },
  { key: 'objectives', label: 'Objectives', rows: 3 },
  { key: 'confirmed_requirements', label: 'Confirmed Requirements', rows: 4 },
  { key: 'features', label: 'Features', rows: 4 },
  { key: 'deliverables', label: 'Deliverables', rows: 3 },
  { key: 'timeline', label: 'Timeline', rows: 2 },
  { key: 'responsibilities', label: 'Responsibilities', rows: 3 },
  { key: 'constraints', label: 'Constraints', rows: 3 },
  { key: 'pending_decisions', label: 'Pending Decisions', rows: 4 },
]

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.opacity = '0'
    textarea.style.pointerEvents = 'none'
    document.body.appendChild(textarea)
    textarea.focus()
    textarea.select()
    const ok = document.execCommand('copy')
    textarea.remove()
    return ok
  } catch {
    return false
  }
}

export function formatBriefAsText(record: AnalysisRecord): string {
  const lines: string[] = [
    `BRIEFREADY PROJECT BRIEF`,
    `Title: ${record.brief.project_title || record.title}`,
    `Tagline: No Guess. No Confusion. No Scope Creep.`,
    `No-Guess Mode: ON | Analyzed via ${record.provider_used} (${record.model_used})`,
    `Updated: ${formatDateTime(record.updated_at)}`,
    ``,
    `---`,
  ]
  for (const field of BRIEF_SECTION_FIELDS) {
    lines.push(``)
    lines.push(`## ${field.label}`)
    lines.push((record.brief[field.key] || 'To be confirmed').trim())
  }
  lines.push(``)
  lines.push(`---`)
  lines.push(`## Original Client Request`)
  lines.push(record.original_request.trim())
  return lines.join('\n')
}

export function formatChecklistAsText(items: ChecklistItem[], title: string): string {
  const completed = items.filter((i) => i.completed).length
  const pct = items.length ? Math.round((completed / items.length) * 100) : 0
  const lines = [`DELIVERABLES CHECKLIST — ${title} (${completed}/${items.length} · ${pct}%)`, ``]
  for (const item of items) {
    const tag = item.source === 'custom' ? ' [Custom]' : item.source === 'scoping' ? ' [Scoping]' : ''
    lines.push(`- [${item.completed ? 'x' : ' '}] ${item.title}${tag}`)
  }
  return lines.join('\n')
}

export function formatQuestionsAsText(questions: ClientQuestion[], title: string): string {
  const lines = [`CLARIFICATION QUESTIONS — ${title}`, ``]
  const order: Array<ClientQuestion['priority']> = ['High Priority', 'Medium Priority', 'Low Priority']
  let idx = 1
  for (const prio of order) {
    const group = questions.filter((q) => q.priority === prio)
    if (!group.length) continue
    lines.push(`### ${prio}`)
    for (const q of group) {
      lines.push(`${idx}. ${q.question} (${q.category})`)
      idx++
    }
    lines.push(``)
  }
  return lines.join('\n').trim()
}

export function formatDateTime(iso: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function formatRelativeDate(iso: string): string {
  if (!iso) return ''
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  const diffMs = Date.now() - date.getTime()
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}
