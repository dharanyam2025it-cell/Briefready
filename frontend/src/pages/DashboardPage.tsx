import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSearch,
  HelpCircle,
  Loader2,
  Plus,
  Radar,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { api, ApiError } from '../api/client'
import type { DashboardStats } from '../types'
import { formatRelativeDate } from '../utils/format'
import { ConfirmModal } from '../components/ConfirmModal'
import { useToast } from '../components/Toast'

export const DashboardPage: React.FC = () => {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; title: string } | null>(null)
  const [deleting, setDeleting] = useState(false)
  const { showToast } = useToast()

  const loadStats = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await api.getDashboardStats()
      setStats(data)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load dashboard metrics.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadStats()
  }, [])

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await api.deleteAnalysis(deleteTarget.id)
      showToast(`Deleted "${deleteTarget.title}".`, 'success')
      setDeleteTarget(null)
      await loadStats()
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Failed to delete analysis.', 'error')
    } finally {
      setDeleting(false)
    }
  }

  const checklistPct =
    stats && stats.total_checklist_items > 0
      ? Math.round((stats.completed_checklist_items / stats.total_checklist_items) * 100)
      : 0

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-purple-700">
            Live Workspace Metrics
          </span>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Real-time statistics calculated directly from your saved BriefReady analyses.
          </p>
        </div>
        <Link
          to="/analyze"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-slate-900 to-purple-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:brightness-110 transition"
        >
          <Plus className="h-4 w-4" />
          <span>New Analysis</span>
        </Link>
      </div>

      {loading ? (
        <div className="mt-16 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="h-7 w-7 animate-spin text-purple-600" />
          <p className="text-sm font-medium">Loading live dashboard statistics...</p>
        </div>
      ) : error ? (
        <div className="mt-8 rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-900">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <div>
              <h2 className="font-bold">Could not load dashboard</h2>
              <p className="mt-1 text-sm">{error}</p>
              <button
                type="button"
                onClick={loadStats}
                className="mt-3 rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Retry
              </button>
            </div>
          </div>
        </div>
      ) : stats ? (
        <>
          {/* Primary Stat Cards */}
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4 animate-fade-up">
            <div className="card-elevated rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Requests Analyzed
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <FileSearch className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-extrabold text-slate-900">{stats.total_requests}</p>
              <p className="mt-1 text-xs text-slate-500">Saved in local SQLite database</p>
            </div>

            <div className="card-elevated rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                  Confirmed Requirements
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-extrabold text-emerald-700">
                {stats.total_confirmed}
              </p>
              <p className="mt-1 text-xs text-slate-500">Verified with verbatim evidence</p>
            </div>

            <div className="card-elevated rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-amber-700">
                  Unclear Requirements
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                  <HelpCircle className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-extrabold text-amber-700">{stats.total_unclear}</p>
              <p className="mt-1 text-xs text-slate-500">
                {stats.total_ambiguities} ambiguity radar flags
              </p>
            </div>

            <div className="card-elevated rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-rose-700">
                  Missing Details
                </span>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-50 text-rose-700">
                  <AlertTriangle className="h-4 w-4" />
                </div>
              </div>
              <p className="mt-3 text-3xl font-extrabold text-rose-700">{stats.total_missing}</p>
              <p className="mt-1 text-xs text-slate-500">Decisions awaiting confirmation</p>
            </div>
          </div>

          {/* Checklist & Ambiguity Insights Bar */}
          <div className="mt-6 grid gap-5 lg:grid-cols-3">
            <div className="lg:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Overall Deliverables Checklist Progress
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {stats.completed_checklist_items} of {stats.total_checklist_items} tasks completed across all briefs
                  </p>
                </div>
                <span className="text-2xl font-extrabold text-purple-700">{checklistPct}%</span>
              </div>
              <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-indigo-700 to-purple-600 transition-all duration-500"
                  style={{ width: `${checklistPct}%` }}
                />
              </div>
            </div>

            <div className="rounded-2xl border border-purple-200 bg-gradient-to-br from-slate-900 to-purple-900 p-5 text-white shadow-sm flex flex-col justify-between">
              <div className="flex items-center gap-2 text-purple-200">
                <Radar className="h-4 w-4" />
                <span className="text-xs font-bold uppercase tracking-wide">Ambiguity Radar</span>
              </div>
              <div className="mt-2">
                <p className="text-3xl font-extrabold">{stats.total_ambiguities}</p>
                <p className="text-xs text-purple-100/80 mt-0.5">
                  Vague terms flagged before they caused scope creep
                </p>
              </div>
            </div>
          </div>

          {/* Recent Analysis History */}
          <div className="mt-10">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">Recent Analysis History</h2>
              {stats.recent_analyses.length > 0 && (
                <Link
                  to="/history"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-purple-700 hover:text-purple-800"
                >
                  <span>View all</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>

            {stats.recent_analyses.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-purple-50 text-purple-700">
                  <Sparkles className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-slate-900">No analyses yet</h3>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">
                  Paste your first client request to extract confirmed facts, ambiguity alerts, a
                  structured project brief, and client questions.
                </p>
                <Link
                  to="/analyze"
                  className="mt-6 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-slate-900 to-purple-700 px-5 py-2.5 text-sm font-semibold text-white hover:brightness-110 transition"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Analyze Your First Request</span>
                </Link>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {stats.recent_analyses.map((item) => {
                  const pct =
                    item.checklist_total > 0
                      ? Math.round((item.checklist_completed / item.checklist_total) * 100)
                      : 0
                  return (
                    <div
                      key={item.id}
                      className="card-elevated rounded-2xl p-5 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <Link
                            to={`/analyses/${item.id}`}
                            className="text-base font-bold text-slate-900 hover:text-purple-700 transition-colors"
                          >
                            {item.title}
                          </Link>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget({ id: item.id, title: item.title })}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                            aria-label={`Delete ${item.title}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                        <p className="mt-1.5 text-sm text-slate-600 line-clamp-2">
                          {item.original_request_preview}
                        </p>

                        <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
                          <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-emerald-700">
                            {item.confirmed_count} confirmed
                          </span>
                          <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-amber-800">
                            {item.unclear_count} unclear
                          </span>
                          <span className="rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-rose-700">
                            {item.missing_count} missing
                          </span>
                          <span className="rounded-full bg-purple-50 border border-purple-200 px-2.5 py-0.5 text-purple-700">
                            {item.ambiguity_count} vague terms
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                        <span className="text-xs text-slate-500">
                          {formatRelativeDate(item.updated_at)} &bull; Checklist {pct}%
                        </span>
                        <Link
                          to={`/analyses/${item.id}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-purple-700 hover:text-purple-800"
                        >
                          <span>Open Brief</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </>
      ) : null}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete analysis?"
        description={`"${deleteTarget?.title ?? ''}" and its saved brief, checklist, and client questions will be permanently removed.`}
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
