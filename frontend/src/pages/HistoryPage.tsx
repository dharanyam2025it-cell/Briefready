import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Clock,
  FileText,
  Loader2,
  Plus,
  Search,
  Trash2,
} from 'lucide-react'
import { api, ApiError } from '../api/client'
import type { AnalysisSummary } from '../types'
import { formatDateTime } from '../utils/format'
import { ConfirmModal } from '../components/ConfirmModal'
import { useToast } from '../components/Toast'

export const HistoryPage: React.FC = () => {
  const [items, setItems] = useState<AnalysisSummary[]>([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<AnalysisSummary | null>(null)
  const [deleting, setDeleting] = useState(false)
  const { showToast } = useToast()

  const loadHistory = async (query?: string) => {
    setLoading(true)
    setError(null)
    try {
      const data = await api.listAnalyses(query)
      setItems(data)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load analysis history.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      loadHistory(search)
    }, 200)
    return () => window.clearTimeout(timer)
  }, [search])

  const handleDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await api.deleteAnalysis(deleteTarget.id)
      showToast(`Deleted "${deleteTarget.title}".`, 'success')
      setDeleteTarget(null)
      await loadHistory(search)
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not delete item.', 'error')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-purple-700">
            Saved Analyses
          </span>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-slate-900">
            Analysis History
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Reopen, search, continue editing, export, or delete any saved project brief.
          </p>
        </div>
        <Link
          to="/analyze"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-slate-900 to-purple-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:brightness-110 transition"
        >
          <Plus className="h-4 w-4" />
          <span>Analyze New Request</span>
        </Link>
      </div>

      {/* Search bar */}
      <div className="mt-6 relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by project title or request text..."
          className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-500/20"
        />
      </div>

      {loading ? (
        <div className="mt-14 flex items-center justify-center gap-2 text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-purple-600" />
          <span className="text-sm font-medium">Loading saved briefs...</span>
        </div>
      ) : error ? (
        <div className="mt-8 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-800">
          {error}
        </div>
      ) : items.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <FileText className="mx-auto h-10 w-10 text-slate-300" />
          <h2 className="mt-3 text-lg font-bold text-slate-900">
            {search.trim() ? 'No matching briefs found' : 'Your history is empty'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {search.trim()
              ? 'Try clearing your search query or analyzing a new client request.'
              : 'Every request you analyze will automatically be saved here.'}
          </p>
          {search.trim() ? (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="mt-4 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Clear Search
            </button>
          ) : (
            <Link
              to="/analyze"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-purple-700 transition"
            >
              <span>Go to Analyzer</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      ) : (
        <div className="mt-6 space-y-3.5 animate-fade-up">
          {items.map((item) => {
            const pct =
              item.checklist_total > 0
                ? Math.round((item.checklist_completed / item.checklist_total) * 100)
                : 0
            return (
              <div
                key={item.id}
                className="card-elevated rounded-2xl p-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    to={`/analyses/${item.id}`}
                    className="text-lg font-bold text-slate-900 hover:text-purple-700 transition-colors"
                  >
                    {item.title}
                  </Link>
                  <p className="mt-1 text-sm text-slate-600 line-clamp-2">
                    {item.original_request_preview}
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5" />
                      Updated {formatDateTime(item.updated_at)}
                    </span>
                    <span className="font-medium text-emerald-700">
                      {item.confirmed_count} confirmed
                    </span>
                    <span className="font-medium text-amber-700">
                      {item.unclear_count} unclear
                    </span>
                    <span className="font-medium text-rose-700">
                      {item.missing_count} missing
                    </span>
                    <span className="font-medium text-purple-700">
                      {item.checklist_completed}/{item.checklist_total} tasks ({pct}%)
                    </span>
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                      {item.provider_used}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Link
                    to={`/analyses/${item.id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-700 transition"
                  >
                    <span>Open &amp; Edit</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition"
                    aria-label={`Delete ${item.title}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Delete</span>
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete saved brief?"
        description={`Are you sure you want to delete "${deleteTarget?.title ?? ''}"? This cannot be undone.`}
        busy={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
