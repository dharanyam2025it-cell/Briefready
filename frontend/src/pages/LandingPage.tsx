import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  FileDown,
  HelpCircle,
  Radar,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  AlertTriangle,
  FileText,
  History,
  ListChecks,
} from 'lucide-react'

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Strict No-Guess AI Engine',
    description:
      'Separates explicitly confirmed facts from unclear phrasing and missing decisions. Every confirmed item must cite verbatim client evidence.',
    accent: 'from-slate-900 to-indigo-800',
  },
  {
    icon: Radar,
    title: 'Ambiguity Radar',
    description:
      'Automatically catches vague terms like “modern”, “simple”, “professional”, “user-friendly”, “ASAP”, “fast”, and “attractive” with clear follow-ups.',
    accent: 'from-purple-700 to-indigo-700',
  },
  {
    icon: SearchCheck,
    title: 'Missing Details Detector',
    description:
      'Audits 10 essential project decisions — from Pages, Features, and Budget to Content Responsibility and Definition of Done.',
    accent: 'from-indigo-700 to-purple-600',
  },
  {
    icon: FileText,
    title: 'Smart Project Brief Generator',
    description:
      'Produces an editable 10-section brief using only verified facts. Unknown fields explicitly read “To be confirmed”.',
    accent: 'from-slate-800 to-purple-700',
  },
  {
    icon: ListChecks,
    title: 'Interactive Deliverables Checklist',
    description:
      'Check off deliverables, add custom tasks, edit task names, delete items, and track live completion percentage — saved automatically.',
    accent: 'from-purple-600 to-fuchsia-600',
  },
  {
    icon: HelpCircle,
    title: 'Smart Client Questions',
    description:
      'Turns unclear and missing requirements into High, Medium, and Low priority questions with one-click individual and bulk copy.',
    accent: 'from-indigo-800 to-slate-900',
  },
  {
    icon: FileDown,
    title: 'Instant Copy & PDF Export',
    description:
      'Copy individual brief sections, the full brief, checklist, or client questions — or download a branded, client-ready PDF report.',
    accent: 'from-slate-900 to-purple-800',
  },
  {
    icon: History,
    title: 'Persistent Analysis History',
    description:
      'Every analysis is saved in SQLite so you can revisit, search, delete, or keep editing past briefs anytime.',
    accent: 'from-purple-700 to-slate-900',
  },
]

const STEPS = [
  {
    step: '01',
    title: 'Paste the Client Request',
    description: 'Drop in a raw email, Slack message, RFP snippet, or one-line brief exactly as the client sent it.',
    icon: FileText,
  },
  {
    step: '02',
    title: 'No-Guess AI Analysis',
    description: 'BriefReady extracts Confirmed, Unclear, and Missing items with verbatim evidence plus Ambiguity Radar flags.',
    icon: Sparkles,
  },
  {
    step: '03',
    title: 'Review Brief & Checklist',
    description: 'Edit the structured 10-section brief, refine deliverables, and check off completed items as you scope.',
    icon: ClipboardCheck,
  },
  {
    step: '04',
    title: 'Ask Questions & Export',
    description: 'Copy prioritized client questions, save your edits, or export a polished PDF before kickoff.',
    icon: FileDown,
  },
]

export const LandingPage: React.FC = () => {
  const [previewTab, setPreviewTab] = useState<'after' | 'before'>('after')

  return (
    <div className="bg-white">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-200/80 bg-hero-grid">
        <div className="mx-auto max-w-7xl px-4 pb-20 pt-16 sm:px-6 lg:px-8 lg:pb-28 lg:pt-24">
          <div className="mx-auto max-w-3xl text-center animate-fade-up">
            <div className="inline-flex items-center gap-2 rounded-full border border-purple-200 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-purple-800 shadow-xs">
              <ShieldCheck className="h-3.5 w-3.5 text-purple-600" />
              <span>Evidence-backed AI scoping &bull; Strict No-Guess Mode</span>
            </div>

            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl leading-[1.08]">
              No Guess. No Confusion.{' '}
              <span className="text-gradient">No Scope Creep.</span>
            </h1>

            <p className="mt-6 text-lg text-slate-600 sm:text-xl leading-relaxed">
              Paste any messy client request. BriefReady separates{' '}
              <strong className="font-semibold text-slate-900">what is actually confirmed</strong>{' '}
              from what is vague or missing — generating an editable project brief, deliverables
              checklist, and prioritized client questions in seconds.
            </p>

            <div className="mt-9 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
              <Link
                to="/analyze"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-slate-900 via-indigo-900 to-purple-700 px-7 py-3.5 text-base font-semibold text-white shadow-lg shadow-purple-900/20 transition hover:brightness-110 sm:w-auto"
              >
                <Sparkles className="h-4.5 w-4.5" />
                <span>Analyze Your Request</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/dashboard"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 py-3.5 text-base font-semibold text-slate-800 transition hover:border-purple-300 hover:bg-purple-50 hover:text-purple-800 sm:w-auto"
              >
                <span>Open Dashboard</span>
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Verbatim evidence required
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Never invents budgets or deadlines
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Branded PDF export included
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Before & After Sample Showcase */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-purple-700">
            Sample Transformation
          </span>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            From vague one-liner to crystal-clear scope
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Illustrative example showing how BriefReady exposes risk instead of guessing.
            Live analysis runs on your configured backend LLM API.
          </p>
        </div>

        <div className="mt-8 flex justify-center md:hidden">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setPreviewTab('before')}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold ${
                previewTab === 'before' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Before (Raw)
            </button>
            <button
              type="button"
              onClick={() => setPreviewTab('after')}
              className={`rounded-lg px-4 py-1.5 text-xs font-semibold ${
                previewTab === 'after' ? 'bg-white text-purple-700 shadow-xs' : 'text-slate-600'
              }`}
            >
              After (BriefReady)
            </button>
          </div>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-12 items-stretch">
          {/* Before Card */}
          <div
            className={`md:col-span-5 rounded-2xl border border-slate-200 bg-slate-50 p-6 flex flex-col justify-between ${
              previewTab === 'before' ? 'block' : 'hidden md:flex'
            }`}
          >
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-700">
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>BEFORE &bull; Raw Client Request</span>
              </div>
              <blockquote className="mt-5 rounded-xl border-l-4 border-rose-400 bg-white p-5 text-lg font-medium text-slate-800 shadow-xs leading-relaxed">
                &ldquo;Build a <mark className="rounded bg-amber-100 px-1 text-amber-900">modern</mark>{' '}
                e-commerce website <mark className="rounded bg-rose-100 px-1 text-rose-800">ASAP</mark>.&rdquo;
              </blockquote>
              <ul className="mt-5 space-y-2.5 text-sm text-slate-600">
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                  <span>No product count, payment gateway, or checkout flow defined.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                  <span>“Modern” and “ASAP” mean completely different things to each stakeholder.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-500" />
                  <span>Budget, target audience, content owner, and deliverables completely absent.</span>
                </li>
              </ul>
            </div>
            <p className="mt-6 text-xs font-medium text-slate-400">
              High risk of underquoting, rework, and missed expectations.
            </p>
          </div>

          {/* After Card */}
          <div
            className={`md:col-span-7 rounded-2xl border border-purple-200 bg-gradient-to-br from-slate-900 via-indigo-950 to-purple-950 p-6 text-white shadow-xl shadow-slate-900/15 ${
              previewTab === 'after' ? 'block' : 'hidden md:block'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 px-3 py-1 text-xs font-semibold text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>AFTER &bull; BriefReady No-Guess Output</span>
              </div>
              <span className="text-[11px] font-medium text-purple-200/80">
                Illustrative sample preview
              </span>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-300">
                  Confirmed
                </p>
                <p className="mt-1.5 text-sm font-medium text-white">E-commerce website project</p>
                <p className="mt-1 text-[11px] text-slate-300 italic">
                  Quote: &ldquo;e-commerce website&rdquo;
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-300">
                  Ambiguity Radar
                </p>
                <p className="mt-1.5 text-sm font-medium text-white">&ldquo;modern&rdquo;, &ldquo;ASAP&rdquo;</p>
                <p className="mt-1 text-[11px] text-slate-300">
                  Both flagged with concrete clarification prompts.
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-300">
                  Missing / TBC
                </p>
                <p className="mt-1.5 text-sm font-medium text-white">Budget, Deadline, Pages…</p>
                <p className="mt-1 text-[11px] text-slate-300">
                  Marked strictly &ldquo;To be confirmed&rdquo;.
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-purple-400/25 bg-white/5 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-purple-200">
                Sample Prioritized Questions Ready to Copy
              </p>
              <div className="mt-2.5 space-y-2 text-sm text-slate-100">
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 rounded bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-bold text-rose-200 shrink-0">
                    HIGH
                  </span>
                  <span>What exact target launch date does &ldquo;ASAP&rdquo; refer to?</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 rounded bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-bold text-rose-200 shrink-0">
                    HIGH
                  </span>
                  <span>What is your approved budget range for design and development?</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="mt-0.5 rounded bg-amber-500/25 px-1.5 py-0.5 text-[10px] font-bold text-amber-200 shrink-0">
                    MED
                  </span>
                  <span>Can you share 2–3 reference stores that match what you mean by &ldquo;modern&rdquo;?</span>
                </div>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-300">
                Try it live with your own client request using the analyzer.
              </p>
              <Link
                to="/analyze"
                className="inline-flex items-center gap-1.5 rounded-lg bg-purple-600 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-500 transition"
              >
                <span>Try Live Analyzer</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-y border-slate-200 bg-slate-50/80 py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-widest text-purple-700">
              How It Works
            </span>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              Four steps to bulletproof project scope
            </h2>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((item) => {
              const Icon = item.icon
              return (
                <div key={item.step} className="card-elevated rounded-2xl p-6 relative">
                  <div className="flex items-center justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-50 text-purple-700">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="text-2xl font-extrabold text-slate-200">{item.step}</span>
                  </div>
                  <h3 className="mt-4 text-base font-bold text-slate-900">{item.title}</h3>
                  <p className="mt-2 text-sm text-slate-600 leading-relaxed">{item.description}</p>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-xs font-bold uppercase tracking-widest text-purple-700">
            Capabilities
          </span>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Everything you need before writing a proposal
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Designed for agencies, freelancers, product managers, and consultants who refuse to guess.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feat) => {
            const Icon = feat.icon
            return (
              <div key={feat.title} className="card-elevated rounded-2xl p-6">
                <div
                  className={`inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${feat.accent} text-white shadow-sm`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-slate-900">{feat.title}</h3>
                <p className="mt-2 text-sm text-slate-600 leading-relaxed">{feat.description}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* Final CTA */}
      <section className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-900 via-indigo-950 to-purple-800 px-6 py-14 text-center text-white shadow-2xl sm:px-12">
          <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Ready to eliminate scope creep on your next project?
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-base text-purple-100/90">
            Paste a client request and get evidence-backed clarity, editable briefs, checklists,
            and client-ready questions in one workflow.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              to="/analyze"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 text-sm font-bold text-slate-900 shadow-lg hover:bg-purple-50 transition"
            >
              <Sparkles className="h-4 w-4 text-purple-700" />
              <span>Analyze Your Request</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/history"
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white hover:bg-white/20 transition"
            >
              <span>View Saved Briefs</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  )
}
