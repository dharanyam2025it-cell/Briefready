import React, { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Eraser,
  FileText,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Terminal,
} from 'lucide-react'
import { api, ApiError } from '../api/client'
import type { ConfigStatus } from '../types'
import { EXAMPLE_REQUESTS } from '../utils/examples'
import { useToast } from '../components/Toast'

const MIN_CHARS = 10
const MAX_CHARS = 15000

const LOADING_STAGES = [
  'Reading original client request verbatim...',
  'Scanning Ambiguity Radar for vague terms...',
  'Separating Confirmed, Unclear, and Missing details...',
  'Verifying every quoted phrase in No-Guess Mode...',
  'Generating structured brief, checklist, and questions...',
]

interface AnalyzerPageProps {
  configStatus: ConfigStatus | null
  onRefreshConfig: () => Promise<void>
}

export const AnalyzerPage: React.FC<AnalyzerPageProps> = ({
  configStatus,
  onRefreshConfig,
}) => {
  const [requestText, setRequestText] = useState('')
  const [exampleIndex, setExampleIndex] = useState(0)
  const [validationError, setValidationError] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<{
    message: string
    code?: string
  } | null>(null)
  const [analyzing, setAnalyzing] = useState(false)
  const [stageIndex, setStageIndex] = useState(0)
  const [refreshingConfig, setRefreshingConfig] = useState(false)

  const navigate = useNavigate()
  const { showToast } = useToast()

  useEffect(() => {
    if (!analyzing) {
      setStageIndex(0)
      return
    }
    const timer = window.setInterval(() => {
      setStageIndex((prev) => (prev + 1 < LOADING_STAGES.length ? prev + 1 : prev))
    }, 2400)
    return () => window.clearInterval(timer)
  }, [analyzing])

  const charCount = requestText.length
  const trimmedLen = requestText.trim().length

  const validateInput = (value: string): string | null => {
    const trimmed = value.trim()
    if (!trimmed) {
      return 'Please paste a client project request before analyzing.'
    }
    if (trimmed.length < MIN_CHARS) {
      return `Request is too short (${trimmed.length} characters). Please enter at least ${MIN_CHARS} characters.`
    }
    if (trimmed.length > MAX_CHARS) {
      return `Request exceeds the ${MAX_CHARS.toLocaleString()} character limit (${trimmed.length.toLocaleString()} characters).`
    }
    return null
  }

  const handleLoadExample = () => {
    const next = EXAMPLE_REQUESTS[exampleIndex % EXAMPLE_REQUESTS.length]
    setRequestText(next.text)
    setExampleIndex((prev) => prev + 1)
    setValidationError(null)
    setSubmitError(null)
    showToast(`Loaded "${next.label}" example.`, 'info')
  }

  const handleClear = () => {
    setRequestText('')
    setValidationError(null)
    setSubmitError(null)
  }

  const handleRefreshConfig = async () => {
    setRefreshingConfig(true)
    try {
      await onRefreshConfig()
      showToast('Checked backend AI configuration.', 'info')
    } finally {
      setRefreshingConfig(false)
    }
  }

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitError(null)
    const err = validateInput(requestText)
    if (err) {
      setValidationError(err)
      return
    }
    setValidationError(null)
    setAnalyzing(true)

    try {
      const record = await api.analyzeRequest(requestText.trim())
      showToast('Analysis complete! Saved to your history.', 'success')
      navigate(`/analyses/${record.id}`)
    } catch (error) {
      if (error instanceof ApiError) {
        setSubmitError({ message: error.message, code: error.errorCode })
        if (error.errorCode === 'LLM_NOT_CONFIGURED') {
          onRefreshConfig()
        }
      } else {
        setSubmitError({
          message: 'An unexpected error occurred during analysis. Please try again.',
        })
      }
    } finally {
      setAnalyzing(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-purple-50 border border-purple-200 px-3 py-1 text-xs font-semibold text-purple-700">
            <ShieldCheck className="h-3.5 w-3.5" />
            Strict No-Guess Mode Active
          </span>
          <h1 className="mt-2.5 text-3xl font-extrabold tracking-tight text-slate-900">
            Project Request Analyzer
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Paste a raw client email, chat message, or brief. Every confirmed requirement will
            cite exact original evidence.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRefreshConfig}
          disabled={refreshingConfig}
          className="inline-flex items-center gap-1.5 self-start sm:self-auto rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshingConfig ? 'animate-spin' : ''}`} />
          <span>Check AI Status</span>
        </button>
      </div>

      {/* Backend AI Configuration Status Banner */}
      {configStatus && !configStatus.configured && (
        <div className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-950 animate-fade-up">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <KeyRound className="h-5 w-5" />
            </div>
            <div className="flex-1 min-w-0">
              <h2 className="text-sm font-bold">LLM API Key Required for Real AI Analysis</h2>
              <p className="mt-1 text-sm text-amber-900/90 leading-relaxed">
                BriefReady never substitutes fake or hardcoded analysis results. To enable live AI
                analysis, copy{' '}
                <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold">
                  backend/.env.example
                </code>{' '}
                to{' '}
                <code className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold">
                  backend/.env
                </code>{' '}
                and add one of these API keys:
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {configStatus.required_env_vars.map((envVar) => (
                  <code
                    key={envVar}
                    className="rounded-lg border border-amber-200 bg-white px-2 py-1 text-xs font-semibold text-slate-800"
                  >
                    {envVar}
                  </code>
                ))}
              </div>
              <div className="mt-3 flex items-center gap-2 text-xs text-amber-900">
                <Terminal className="h-3.5 w-3.5 shrink-0" />
                <span>
                  Keys stay strictly on the FastAPI backend and are never exposed to the browser.
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {configStatus && configStatus.configured && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
            <span>
              Live AI ready: <strong>{configStatus.provider_label}</strong> ({configStatus.model})
            </span>
          </div>
          <span className="text-emerald-700">Structured JSON &bull; Evidence Verification ON</span>
        </div>
      )}

      {/* Main Analyzer Form */}
      <form onSubmit={handleAnalyze} className="mt-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <label
              htmlFor="client-request-input"
              className="flex items-center gap-2 text-sm font-bold text-slate-900"
            >
              <FileText className="h-4 w-4 text-purple-600" />
              <span>Client Project Request</span>
            </label>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleLoadExample}
                disabled={analyzing}
                className="inline-flex items-center gap-1.5 rounded-lg border border-purple-200 bg-purple-50 px-3 py-1.5 text-xs font-semibold text-purple-700 hover:bg-purple-100 disabled:opacity-50 transition"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Example Request</span>
              </button>
              <button
                type="button"
                onClick={handleClear}
                disabled={analyzing || !requestText}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40 transition"
              >
                <Eraser className="h-3.5 w-3.5" />
                <span>Clear</span>
              </button>
            </div>
          </div>

          <textarea
            id="client-request-input"
            value={requestText}
            onChange={(e) => {
              setRequestText(e.target.value)
              if (validationError) setValidationError(null)
              if (submitError) setSubmitError(null)
            }}
            disabled={analyzing}
            rows={10}
            maxLength={MAX_CHARS + 50}
            placeholder={'Paste the client request verbatim here...\n\nExample: "Build a modern e-commerce website ASAP."'}
            className={`w-full resize-y rounded-xl border bg-slate-50/60 p-4 text-sm sm:text-base text-slate-900 placeholder:text-slate-400 transition focus:bg-white focus:outline-none focus:ring-3 disabled:opacity-70 ${
              validationError
                ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                : 'border-slate-300 focus:border-purple-500 focus:ring-purple-500/15'
            }`}
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-3">
              <span
                className={`font-medium ${
                  charCount > MAX_CHARS
                    ? 'text-rose-600'
                    : trimmedLen >= MIN_CHARS
                      ? 'text-emerald-700'
                      : 'text-slate-500'
                }`}
              >
                {charCount.toLocaleString()} / {MAX_CHARS.toLocaleString()} characters
              </span>
              {trimmedLen > 0 && trimmedLen < MIN_CHARS && (
                <span className="text-amber-700">
                  Add {MIN_CHARS - trimmedLen} more characters
                </span>
              )}
            </div>
            <span className="text-slate-400">
              Minimum {MIN_CHARS} characters &bull; Original wording preserved
            </span>
          </div>

          {validationError && (
            <div
              role="alert"
              className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800 animate-fade-up"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{validationError}</span>
            </div>
          )}

          {submitError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900 animate-fade-up"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                <div>
                  <p className="font-bold">
                    {submitError.code === 'LLM_NOT_CONFIGURED'
                      ? 'AI API key not configured'
                      : submitError.code === 'NETWORK_ERROR'
                        ? 'Backend server unreachable'
                        : 'AI analysis could not be completed'}
                  </p>
                  <p className="mt-1 leading-relaxed">{submitError.message}</p>
                </div>
              </div>
            </div>
          )}

          {/* Loading progress banner */}
          {analyzing && (
            <div className="mt-5 rounded-xl border border-purple-200 bg-gradient-to-r from-slate-900 via-indigo-950 to-purple-900 p-5 text-white animate-fade-up">
              <div className="flex items-center gap-3.5">
                <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-purple-600/30">
                  <span className="absolute inset-0 rounded-full border border-purple-400/60 animate-pulse-ring" />
                  <Loader2 className="h-5 w-5 animate-spin text-purple-200" />
                </div>
                <div>
                  <p className="text-sm font-bold">Analyzing your request in No-Guess Mode…</p>
                  <p className="mt-0.5 text-xs text-purple-200">{LOADING_STAGES[stageIndex]}</p>
                </div>
              </div>
              <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-purple-400 to-emerald-400 transition-all duration-700"
                  style={{ width: `${((stageIndex + 1) / LOADING_STAGES.length) * 100}%` }}
                />
              </div>
            </div>
          )}

          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-slate-500">
              Output includes: Confirmed / Unclear / Missing, Ambiguity Radar, 10-point detector,
              Editable Brief, Checklist, Client Questions &amp; PDF.
            </p>
            <button
              type="submit"
              disabled={analyzing}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-slate-900 via-indigo-900 to-purple-700 px-7 py-3 text-sm font-bold text-white shadow-md shadow-purple-900/20 transition hover:brightness-110 disabled:opacity-60 disabled:cursor-not-allowed shrink-0"
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Analyzing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Analyze Request</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      {/* Quick Example Selector Cards */}
      <div className="mt-8">
        <h2 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-3">
          Or pick a sample client request
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {EXAMPLE_REQUESTS.map((example) => (
            <button
              key={example.label}
              type="button"
              disabled={analyzing}
              onClick={() => {
                setRequestText(example.text)
                setValidationError(null)
                setSubmitError(null)
              }}
              className="text-left rounded-xl border border-slate-200 bg-white p-4 hover:border-purple-300 hover:bg-purple-50/40 transition disabled:opacity-50"
            >
              <p className="text-xs font-bold text-purple-700">{example.label}</p>
              <p className="mt-1 text-xs text-slate-600 line-clamp-2">{example.text}</p>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
