import React, { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  CheckSquare,
  Edit3,
  FileDown,
  FileText,
  HelpCircle,
  Loader2,
  Pencil,
  Plus,
  Quote,
  Radar,
  RotateCcw,
  Save,
  SearchCheck,
  ShieldCheck,
  Square,
  Trash2,
  X,
} from 'lucide-react'
import { api, ApiError } from '../api/client'
import type {
  AnalysisRecord,
  ChecklistItem,
  ClientQuestion,
  PriorityLevel,
  ProjectBrief,
} from '../types'
import {
  BRIEF_SECTION_FIELDS,
  formatBriefAsText,
  formatChecklistAsText,
  formatDateTime,
  formatQuestionsAsText,
} from '../utils/format'
import { CopyButton, PriorityBadge, StatusBadge } from '../components/Badges'
import { ConfirmModal } from '../components/ConfirmModal'
import { useToast } from '../components/Toast'

type WorkspaceTab =
  | 'overview'
  | 'ambiguity'
  | 'missing'
  | 'brief'
  | 'checklist'
  | 'questions'

export const AnalysisDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { showToast } = useToast()

  const [record, setRecord] = useState<AnalysisRecord | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview')

  // Brief editing state
  const [editingBrief, setEditingBrief] = useState(false)
  const [briefDraft, setBriefDraft] = useState<ProjectBrief | null>(null)
  const [savingBrief, setSavingBrief] = useState(false)

  // Missing details filter
  const [missingOnly, setMissingOnly] = useState(false)

  // Checklist state
  const [newTaskTitle, setNewTaskTitle] = useState('')
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
  const [editingTaskText, setEditingTaskText] = useState('')
  const [savingChecklist, setSavingChecklist] = useState(false)

  // Questions filter
  const [priorityFilter, setPriorityFilter] = useState<'All' | PriorityLevel>('All')

  // Export & Delete
  const [downloadingPdf, setDownloadingPdf] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    const load = async () => {
      if (!id) return
      setLoading(true)
      setError(null)
      try {
        const data = await api.getAnalysis(id)
        setRecord(data)
        setBriefDraft(data.brief)
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Failed to load analysis.')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [id])

  const briefIsDirty = useMemo(() => {
    if (!record || !briefDraft) return false
    return JSON.stringify(record.brief) !== JSON.stringify(briefDraft)
  }, [record, briefDraft])

  const checklistStats = useMemo(() => {
    const items = record?.checklist ?? []
    const completed = items.filter((t) => t.completed).length
    const total = items.length
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0
    return { completed, total, pct }
  }, [record])

  const filteredMissingDetails = useMemo(() => {
    if (!record) return []
    if (!missingOnly) return record.missing_details
    return record.missing_details.filter((d) => d.status !== 'Confirmed')
  }, [record, missingOnly])

  const filteredQuestions = useMemo(() => {
    if (!record) return []
    if (priorityFilter === 'All') return record.client_questions
    return record.client_questions.filter((q) => q.priority === priorityFilter)
  }, [record, priorityFilter])

  const handleSaveBrief = async () => {
    if (!record || !briefDraft) return
    setSavingBrief(true)
    try {
      const updated = await api.updateAnalysis(record.id, { brief: briefDraft })
      setRecord(updated)
      setBriefDraft(updated.brief)
      setEditingBrief(false)
      showToast('Project brief changes saved.', 'success')
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to save brief.', 'error')
    } finally {
      setSavingBrief(false)
    }
  }

  const handleCancelBriefEdit = () => {
    if (record) setBriefDraft(record.brief)
    setEditingBrief(false)
  }

  const persistChecklist = async (nextChecklist: ChecklistItem[], successToast?: string) => {
    if (!record) return
    const prevChecklist = record.checklist
    setRecord({ ...record, checklist: nextChecklist })
    setSavingChecklist(true)
    try {
      const updated = await api.updateAnalysis(record.id, { checklist: nextChecklist })
      setRecord(updated)
      if (successToast) showToast(successToast, 'success')
    } catch (err) {
      setRecord({ ...record, checklist: prevChecklist })
      showToast(err instanceof ApiError ? err.message : 'Failed to update checklist.', 'error')
    } finally {
      setSavingChecklist(false)
    }
  }

  const handleToggleTask = (taskId: string) => {
    if (!record) return
    const next = record.checklist.map((item) =>
      item.id === taskId ? { ...item, completed: !item.completed } : item
    )
    persistChecklist(next)
  }

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault()
    if (!record) return
    const cleaned = newTaskTitle.trim()
    if (!cleaned) return
    const newItem: ChecklistItem = {
      id: typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}`,
      title: cleaned,
      completed: false,
      source: 'custom',
      created_at: new Date().toISOString(),
    }
    setNewTaskTitle('')
    persistChecklist([...record.checklist, newItem], 'Added custom task.')
  }

  const handleStartEditTask = (item: ChecklistItem) => {
    setEditingTaskId(item.id)
    setEditingTaskText(item.title)
  }

  const handleSaveEditTask = () => {
    if (!record || !editingTaskId) return
    const cleaned = editingTaskText.trim()
    if (!cleaned) return
    const next = record.checklist.map((item) =>
      item.id === editingTaskId ? { ...item, title: cleaned } : item
    )
    setEditingTaskId(null)
    setEditingTaskText('')
    persistChecklist(next, 'Task updated.')
  }

  const handleDeleteTask = (taskId: string) => {
    if (!record) return
    const next = record.checklist.filter((item) => item.id !== taskId)
    persistChecklist(next, 'Task removed.')
  }

  const handleDownloadPdf = async () => {
    if (!record) return
    setDownloadingPdf(true)
    try {
      await api.downloadPdf(record.id, record.brief.project_title || record.title)
      showToast('PDF downloaded successfully.', 'success')
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'PDF export failed.', 'error')
    } finally {
      setDownloadingPdf(false)
    }
  }

  const handleDeleteAnalysis = async () => {
    if (!record) return
    setDeleting(true)
    try {
      await api.deleteAnalysis(record.id)
      showToast('Analysis deleted from history.', 'success')
      navigate('/history')
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not delete analysis.', 'error')
      setDeleting(false)
    }
  }

  if (loading) {
    return (
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-center px-4 py-28 text-slate-500">
        <Loader2 className="h-8 w-8 animate-spin text-purple-600" />
        <p className="mt-3 text-sm font-medium">Loading project brief workspace...</p>
      </div>
    )
  }

  if (error || !record) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-900">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <h1 className="text-lg font-bold">Analysis unavailable</h1>
              <p className="mt-1 text-sm">{error || 'This analysis record could not be found.'}</p>
              <div className="mt-4 flex gap-2">
                <Link
                  to="/history"
                  className="rounded-xl bg-white border border-rose-200 px-4 py-2 text-xs font-semibold text-rose-800 hover:bg-rose-100"
                >
                  Back to History
                </Link>
                <Link
                  to="/analyze"
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-700"
                >
                  Analyze New Request
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const tabs: { id: WorkspaceTab; label: string; icon: React.ComponentType<{ className?: string }>; count?: number }[] = [
    { id: 'overview', label: 'Findings', icon: ShieldCheck },
    { id: 'ambiguity', label: 'Ambiguity Radar', icon: Radar, count: record.ambiguity_radar.length },
    {
      id: 'missing',
      label: 'Missing Details',
      icon: SearchCheck,
      count: record.missing_details.filter((d) => d.status !== 'Confirmed').length,
    },
    { id: 'brief', label: 'Project Brief', icon: FileText },
    { id: 'checklist', label: 'Checklist', icon: CheckSquare, count: record.checklist.length },
    { id: 'questions', label: 'Client Questions', icon: HelpCircle, count: record.client_questions.length },
  ]

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Top breadcrumb + actions */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Link
            to="/history"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-purple-700 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to History</span>
          </Link>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900">
            {record.brief.project_title || record.title}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-semibold text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              No-Guess Mode
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-600">
              {record.provider_used} &bull; {record.model_used}
            </span>
            <span className="text-slate-500">Updated {formatDateTime(record.updated_at)}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CopyButton
            text={formatBriefAsText(record)}
            label="Copy Full Brief"
            toastMessage="Full project brief copied."
            size="sm"
          />
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-slate-900 to-purple-700 px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:brightness-110 disabled:opacity-60 transition"
          >
            {downloadingPdf ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <FileDown className="h-3.5 w-3.5" />
            )}
            <span>{downloadingPdf ? 'Generating...' : 'Download PDF'}</span>
          </button>
          <Link
            to="/analyze"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Analyze Another</span>
          </Link>
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition"
            aria-label="Delete this analysis"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-left hover:bg-emerald-50 transition"
        >
          <p className="text-[11px] font-bold uppercase tracking-wide text-emerald-700">Confirmed</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-800">{record.confirmed.length}</p>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-left hover:bg-amber-50 transition"
        >
          <p className="text-[11px] font-bold uppercase tracking-wide text-amber-700">Unclear</p>
          <p className="mt-1 text-2xl font-extrabold text-amber-800">{record.unclear.length}</p>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('missing')}
          className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-left hover:bg-rose-50 transition"
        >
          <p className="text-[11px] font-bold uppercase tracking-wide text-rose-700">Missing / TBC</p>
          <p className="mt-1 text-2xl font-extrabold text-rose-800">{record.missing.length}</p>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('ambiguity')}
          className="rounded-xl border border-purple-200 bg-purple-50/70 p-3.5 text-left hover:bg-purple-50 transition"
        >
          <p className="text-[11px] font-bold uppercase tracking-wide text-purple-700">Ambiguities</p>
          <p className="mt-1 text-2xl font-extrabold text-purple-800">
            {record.ambiguity_radar.length}
          </p>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('checklist')}
          className="col-span-2 sm:col-span-1 rounded-xl border border-slate-200 bg-white p-3.5 text-left hover:border-purple-300 transition"
        >
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">Checklist</p>
          <p className="mt-1 text-2xl font-extrabold text-slate-900">
            {checklistStats.pct}%
            <span className="ml-1.5 text-xs font-medium text-slate-500">
              ({checklistStats.completed}/{checklistStats.total})
            </span>
          </p>
        </button>
      </div>

      {/* Tab Bar */}
      <div className="mt-6 overflow-x-auto border-b border-slate-200">
        <div className="flex min-w-max gap-1" role="tablist">
          {tabs.map((tab) => {
            const Icon = tab.icon
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition whitespace-nowrap ${
                  active
                    ? 'border-purple-600 text-purple-700'
                    : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                      active ? 'bg-purple-100 text-purple-800' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>

      {/* Tab Panels */}
      <div className="mt-6 animate-fade-up">
        {/* 1. OVERVIEW: Confirmed / Unclear / Missing + Original Request */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Preserved Original Request */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                  <Quote className="h-4 w-4 text-purple-600" />
                  <span>Original Client Request (Preserved Verbatim)</span>
                </div>
                <CopyButton text={record.original_request} label="Copy Request" toastMessage="Original request copied." />
              </div>
              <p className="mt-3 whitespace-pre-wrap rounded-xl border-l-4 border-purple-500 bg-slate-50 p-4 text-sm text-slate-800 leading-relaxed">
                {record.original_request}
              </p>
            </div>

            {record.verification_notes.length > 0 && (
              <div className="rounded-2xl border border-indigo-200 bg-indigo-50 p-4 text-xs text-indigo-950">
                <p className="font-bold flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-indigo-700" />
                  No-Guess Mode Verification Log
                </p>
                <ul className="mt-2 list-disc pl-5 space-y-1 text-indigo-900">
                  {record.verification_notes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* 3-Column Findings */}
            <div className="grid gap-5 lg:grid-cols-3">
              {/* Confirmed */}
              <div className="rounded-2xl border border-emerald-200 bg-white overflow-hidden shadow-xs">
                <div className="border-b border-emerald-200 bg-emerald-50 px-5 py-3.5 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-emerald-900 flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Confirmed
                  </h2>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-800">
                    {record.confirmed.length}
                  </span>
                </div>
                <div className="p-4 space-y-3">
                  {record.confirmed.length === 0 ? (
                    <p className="text-sm text-slate-500 italic py-4 text-center">
                      No explicitly verifiable requirements found.
                    </p>
                  ) : (
                    record.confirmed.map((item, idx) => (
                      <div key={idx} className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3.5">
                        <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                          {item.category}
                        </span>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {item.requirement}
                        </p>
                        <p className="mt-2 border-l-2 border-emerald-400 pl-2.5 text-xs italic text-slate-600">
                          &ldquo;{item.evidence}&rdquo;
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Unclear */}
              <div className="rounded-2xl border border-amber-200 bg-white overflow-hidden shadow-xs">
                <div className="border-b border-amber-200 bg-amber-50 px-5 py-3.5 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-amber-900 flex items-center gap-2">
                    <HelpCircle className="h-4 w-4 text-amber-600" />
                    Unclear
                  </h2>
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                    {record.unclear.length}
                  </span>
                </div>
                <div className="p-4 space-y-3">
                  {record.unclear.length === 0 ? (
                    <p className="text-sm text-slate-500 italic py-4 text-center">
                      No unclear items flagged.
                    </p>
                  ) : (
                    record.unclear.map((item, idx) => (
                      <div key={idx} className="rounded-xl border border-amber-100 bg-amber-50/40 p-3.5">
                        <span className="text-[10px] font-bold uppercase tracking-wide text-amber-700">
                          {item.category}
                        </span>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {item.requirement}
                        </p>
                        <p className="mt-1.5 border-l-2 border-amber-400 pl-2.5 text-xs italic text-slate-600">
                          &ldquo;{item.evidence}&rdquo;
                        </p>
                        <p className="mt-2 text-xs text-slate-700">
                          <strong>Why:</strong> {item.reason}
                        </p>
                        <p className="mt-1 text-xs text-purple-800">
                          <strong>Ask:</strong> {item.suggested_clarification}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Missing */}
              <div className="rounded-2xl border border-rose-200 bg-white overflow-hidden shadow-xs">
                <div className="border-b border-rose-200 bg-rose-50 px-5 py-3.5 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-rose-900 flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-rose-600" />
                    Missing / TBC
                  </h2>
                  <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-800">
                    {record.missing.length}
                  </span>
                </div>
                <div className="p-4 space-y-3">
                  {record.missing.length === 0 ? (
                    <p className="text-sm text-slate-500 italic py-4 text-center">
                      All core decisions appear specified.
                    </p>
                  ) : (
                    record.missing.map((item, idx) => (
                      <div key={idx} className="rounded-xl border border-rose-100 bg-rose-50/40 p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-slate-900">{item.category}</span>
                          <StatusBadge status={item.status} />
                        </div>
                        <p className="mt-1.5 text-xs text-slate-700">{item.explanation}</p>
                        <p className="mt-1 text-[11px] text-rose-700">
                          <strong>Risk:</strong> {item.impact}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 2. AMBIGUITY RADAR */}
        {activeTab === 'ambiguity' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Radar className="h-5 w-5 text-purple-600" />
                  Ambiguity Radar
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Detects subjective and unmeasurable terms including modern, simple, professional,
                  user-friendly, ASAP, fast, and attractive.
                </p>
              </div>
              <span className="rounded-full bg-purple-100 px-3 py-1 text-xs font-bold text-purple-800">
                {record.ambiguity_radar.length} flagged
              </span>
            </div>

            {record.ambiguity_radar.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500" />
                <p className="mt-2 font-semibold text-slate-800">No ambiguous buzzwords detected</p>
                <p className="mt-1 text-xs text-slate-500">
                  Check the Missing Details tab to verify no critical project decisions were omitted.
                </p>
              </div>
            ) : (
              <div className="mt-6 grid gap-4 md:grid-cols-2">
                {record.ambiguity_radar.map((item, idx) => (
                  <div
                    key={`${item.term}-${idx}`}
                    className="rounded-2xl border border-purple-200/80 bg-gradient-to-br from-white to-purple-50/40 p-5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center rounded-lg bg-purple-700 px-2.5 py-1 text-xs font-bold text-white">
                        &ldquo;{item.term}&rdquo;
                      </span>
                      <span className="text-[11px] font-medium text-slate-500 capitalize">
                        {item.source === 'both'
                          ? 'Radar + AI verified'
                          : item.source === 'radar'
                            ? 'Radar scan'
                            : 'AI detected'}
                      </span>
                    </div>

                    <div className="mt-3 rounded-lg border-l-3 border-slate-300 bg-slate-50 px-3 py-2 text-xs italic text-slate-700">
                      {item.sentence}
                    </div>

                    <div className="mt-3 space-y-2 text-xs leading-relaxed">
                      <p className="text-slate-700">
                        <strong className="text-slate-900">Why it is unclear:</strong>{' '}
                        {item.why_unclear}
                      </p>
                      <p className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5 text-emerald-900">
                        <strong>Suggested clarification:</strong> {item.suggested_clarification}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 3. MISSING DETAILS DETECTOR */}
        {activeTab === 'missing' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <SearchCheck className="h-5 w-5 text-purple-600" />
                  Missing Details Detector (10-Point Audit)
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Every essential scoping decision is marked Missing or To be confirmed unless
                  explicitly supported by verbatim client text.
                </p>
              </div>
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1 self-start">
                <button
                  type="button"
                  onClick={() => setMissingOnly(false)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    !missingOnly ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  All 10 Checks
                </button>
                <button
                  type="button"
                  onClick={() => setMissingOnly(true)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    missingOnly ? 'bg-white text-rose-700 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  Missing &amp; TBC Only
                </button>
              </div>
            </div>

            <div className="mt-6 grid gap-3.5 md:grid-cols-2">
              {filteredMissingDetails.map((detail) => (
                <div
                  key={detail.category}
                  className={`rounded-xl border p-4 ${
                    detail.status === 'Confirmed'
                      ? 'border-emerald-200 bg-emerald-50/40'
                      : detail.status === 'To be confirmed'
                        ? 'border-amber-200 bg-amber-50/40'
                        : 'border-rose-200 bg-rose-50/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{detail.category}</h3>
                    <StatusBadge status={detail.status} />
                  </div>
                  <p className="mt-2 text-xs text-slate-700 leading-relaxed">{detail.explanation}</p>
                  {detail.evidence && (
                    <p className="mt-2 border-l-2 border-emerald-500 pl-2.5 text-xs italic text-slate-600">
                      Evidence: &ldquo;{detail.evidence}&rdquo;
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. SMART PROJECT BRIEF */}
        {activeTab === 'brief' && briefDraft && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="h-5 w-5 text-purple-600" />
                  Smart Project Brief
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Only confirmed facts are stated. All unknown fields default to &ldquo;To be
                  confirmed&rdquo;. Click Edit Brief to modify any section.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <CopyButton
                  text={formatBriefAsText(record)}
                  label="Copy Brief"
                  toastMessage="Project brief copied to clipboard."
                  size="sm"
                />
                {!editingBrief ? (
                  <button
                    type="button"
                    onClick={() => setEditingBrief(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-purple-700 transition"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit Brief</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleCancelBriefEdit}
                      disabled={savingBrief}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <X className="h-3.5 w-3.5" />
                      <span>Cancel</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleSaveBrief}
                      disabled={savingBrief || !briefIsDirty}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-purple-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-purple-600 disabled:opacity-50 transition"
                    >
                      {savingBrief ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Save className="h-3.5 w-3.5" />
                      )}
                      <span>{savingBrief ? 'Saving...' : 'Save Changes'}</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {editingBrief && briefIsDirty && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-800">
                You have unsaved edits. Click &ldquo;Save Changes&rdquo; to persist to your history.
              </div>
            )}

            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {BRIEF_SECTION_FIELDS.map((field) => {
                const value = briefDraft[field.key] || 'To be confirmed'
                const isTbc = value.trim().toLowerCase() === 'to be confirmed'
                const fullWidth =
                  field.key === 'project_overview' ||
                  field.key === 'confirmed_requirements' ||
                  field.key === 'pending_decisions'
                return (
                  <div
                    key={field.key}
                    className={`rounded-xl border border-slate-200 bg-slate-50/50 p-4 ${
                      fullWidth ? 'md:col-span-2' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <label
                        htmlFor={`brief-${field.key}`}
                        className="text-xs font-bold uppercase tracking-wide text-purple-800"
                      >
                        {field.label}
                      </label>
                      {!editingBrief && (
                        <CopyButton
                          text={`${field.label}\n${value}`}
                          label="Copy"
                          toastMessage={`Copied "${field.label}".`}
                        />
                      )}
                    </div>

                    {editingBrief ? (
                      <textarea
                        id={`brief-${field.key}`}
                        rows={field.rows}
                        value={briefDraft[field.key]}
                        onChange={(e) =>
                          setBriefDraft({ ...briefDraft, [field.key]: e.target.value })
                        }
                        className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-900 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                      />
                    ) : (
                      <p
                        className={`whitespace-pre-wrap text-sm leading-relaxed ${
                          isTbc ? 'italic text-amber-800 font-medium' : 'text-slate-800'
                        }`}
                      >
                        {value}
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* 5. INTERACTIVE CHECKLIST */}
        {activeTab === 'checklist' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <CheckSquare className="h-5 w-5 text-purple-600" />
                  Interactive Deliverables Checklist
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Generated from confirmed requirements and scoping confirmations. Add, edit, check
                  off, or delete tasks anytime — changes save automatically.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {savingChecklist && (
                  <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Saving...
                  </span>
                )}
                <CopyButton
                  text={formatChecklistAsText(
                    record.checklist,
                    record.brief.project_title || record.title
                  )}
                  label="Copy Checklist"
                  toastMessage="Checklist copied to clipboard."
                  size="sm"
                />
              </div>
            </div>

            {/* Live Progress Bar */}
            <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between text-sm font-semibold">
                <span className="text-slate-700">
                  {checklistStats.completed} of {checklistStats.total} completed
                </span>
                <span className="text-purple-700 font-extrabold">{checklistStats.pct}%</span>
              </div>
              <div className="mt-2.5 h-3 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-700 to-purple-600 transition-all duration-300"
                  style={{ width: `${checklistStats.pct}%` }}
                />
              </div>
            </div>

            {/* Add custom task */}
            <form onSubmit={handleAddTask} className="mt-5 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Add a custom deliverable or scoping task..."
                className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
              />
              <button
                type="submit"
                disabled={!newTaskTitle.trim()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-purple-700 disabled:opacity-40 transition"
              >
                <Plus className="h-4 w-4" />
                <span>Add Task</span>
              </button>
            </form>

            {/* Task List */}
            <div className="mt-5 space-y-2.5">
              {record.checklist.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                  No tasks yet. Add your first deliverable above.
                </div>
              ) : (
                record.checklist.map((task) => (
                  <div
                    key={task.id}
                    className={`flex items-start gap-3 rounded-xl border p-3.5 transition ${
                      task.completed
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : 'border-slate-200 bg-white hover:border-purple-200'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleTask(task.id)}
                      className="mt-0.5 shrink-0 text-slate-500 hover:text-purple-700"
                      aria-label={task.completed ? `Mark "${task.title}" incomplete` : `Mark "${task.title}" complete`}
                    >
                      {task.completed ? (
                        <CheckSquare className="h-5 w-5 text-emerald-600" />
                      ) : (
                        <Square className="h-5 w-5" />
                      )}
                    </button>

                    <div className="flex-1 min-w-0">
                      {editingTaskId === task.id ? (
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <input
                            type="text"
                            value={editingTaskText}
                            onChange={(e) => setEditingTaskText(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault()
                                handleSaveEditTask()
                              }
                              if (e.key === 'Escape') {
                                setEditingTaskId(null)
                              }
                            }}
                            autoFocus
                            className="flex-1 rounded-lg border border-purple-400 bg-white px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/20"
                          />
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={handleSaveEditTask}
                              className="inline-flex items-center gap-1 rounded-lg bg-purple-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-purple-600"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingTaskId(null)}
                              className="inline-flex items-center rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-sm ${
                              task.completed ? 'line-through text-slate-500' : 'text-slate-900 font-medium'
                            }`}
                          >
                            {task.title}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                              task.source === 'custom'
                                ? 'bg-purple-100 text-purple-700'
                                : task.source === 'scoping'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {task.source}
                          </span>
                        </div>
                      )}
                    </div>

                    {editingTaskId !== task.id && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleStartEditTask(task)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          aria-label={`Edit "${task.title}"`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTask(task.id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          aria-label={`Delete "${task.title}"`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* 6. SMART CLIENT QUESTIONS */}
        {activeTab === 'questions' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <HelpCircle className="h-5 w-5 text-purple-600" />
                  Smart Client Questions
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Prioritized directly from unclear and missing requirements — ready to copy into
                  your next client email or Slack message.
                </p>
              </div>
              <CopyButton
                text={formatQuestionsAsText(
                  filteredQuestions,
                  record.brief.project_title || record.title
                )}
                label="Copy All Questions"
                toastMessage={`Copied ${filteredQuestions.length} client questions.`}
                size="sm"
              />
            </div>

            {/* Priority Filters */}
            <div className="mt-5 flex flex-wrap gap-2">
              {(['All', 'High Priority', 'Medium Priority', 'Low Priority'] as const).map((level) => {
                const count =
                  level === 'All'
                    ? record.client_questions.length
                    : record.client_questions.filter((q) => q.priority === level).length
                const active = priorityFilter === level
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setPriorityFilter(level)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-purple-600 bg-purple-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-purple-300 hover:bg-purple-50'
                    }`}
                  >
                    {level} ({count})
                  </button>
                )
              })}
            </div>

            {filteredQuestions.length === 0 ? (
              <div className="mt-6 rounded-xl border border-dashed border-slate-200 p-10 text-center text-sm text-slate-500">
                No questions in this priority level.
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                {filteredQuestions.map((q: ClientQuestion, idx: number) => (
                  <div
                    key={q.id}
                    className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/50 p-4 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <PriorityBadge priority={q.priority} />
                        <span className="text-xs font-medium text-slate-500">{q.category}</span>
                        {q.related_item && (
                          <span className="rounded bg-white border border-slate-200 px-2 py-0.5 text-[11px] text-slate-600">
                            Related: {q.related_item}
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-sm font-medium text-slate-900 leading-relaxed">
                        {idx + 1}. {q.question}
                      </p>
                    </div>
                    <CopyButton
                      text={q.question}
                      label="Copy"
                      toastMessage="Question copied."
                      className="self-start shrink-0"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <ConfirmModal
        open={deleteOpen}
        title="Delete this analysis?"
        description={`"${record.brief.project_title || record.title}" and all saved edits, checklist tasks, and questions will be permanently removed.`}
        busy={deleting}
        onConfirm={handleDeleteAnalysis}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  )
}
