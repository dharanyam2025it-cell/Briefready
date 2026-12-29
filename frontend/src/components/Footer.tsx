import React from 'react'
import { Link } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { Logo } from './Logo'

export const Footer: React.FC = () => {
  return (
    <footer className="border-t border-slate-800 bg-slate-950 text-slate-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <Logo variant="light" />
            <p className="mt-3 max-w-md text-sm font-medium text-purple-300">
              No Guess. No Confusion. No Scope Creep.
            </p>
            <p className="mt-2 max-w-md text-sm text-slate-400 leading-relaxed">
              BriefReady turns vague client requests into evidence-backed requirements, ambiguity
              radars, structured briefs, deliverables checklists, and prioritized client questions.
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Product
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm">
              <li>
                <Link to="/analyze" className="text-slate-300 hover:text-white transition-colors">
                  Request Analyzer
                </Link>
              </li>
              <li>
                <Link to="/dashboard" className="text-slate-300 hover:text-white transition-colors">
                  Dashboard
                </Link>
              </li>
              <li>
                <Link to="/history" className="text-slate-300 hover:text-white transition-colors">
                  Analysis History
                </Link>
              </li>
              <li>
                <a href="/#how-it-works" className="text-slate-300 hover:text-white transition-colors">
                  How It Works
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Trust & Safety
            </h3>
            <div className="mt-3 rounded-xl border border-slate-800 bg-slate-900/70 p-3.5 text-xs text-slate-400 leading-relaxed">
              <div className="flex items-center gap-1.5 font-semibold text-emerald-400">
                <ShieldCheck className="h-4 w-4" />
                <span>No-Guess Mode</span>
              </div>
              <p className="mt-1.5">
                Every confirmed item cites verbatim client evidence. API keys stay strictly in
                backend environment variables.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-slate-800 pt-6 text-xs text-slate-500 sm:flex-row">
          <p>&copy; {new Date().getFullYear()} BriefReady. Built for clear, confident scoping.</p>
          <p>React + Tailwind CSS &bull; FastAPI &bull; SQLite &bull; ReportLab PDF</p>
        </div>
      </div>
    </footer>
  )
}
