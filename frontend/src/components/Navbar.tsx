import React, { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { Menu, X, Sparkles, ShieldCheck, AlertCircle } from 'lucide-react'
import { Logo } from './Logo'
import type { ConfigStatus } from '../types'

interface NavbarProps {
  configStatus: ConfigStatus | null
}

const navLinks = [
  { to: '/', label: 'Home', end: true },
  { to: '/dashboard', label: 'Dashboard', end: false },
  { to: '/analyze', label: 'Analyze', end: false },
  { to: '/history', label: 'History', end: false },
]

export const Navbar: React.FC<NavbarProps> = ({ configStatus }) => {
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link to="/" className="focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 rounded-lg">
          <Logo />
        </Link>

        <nav className="hidden md:flex items-center gap-1" aria-label="Main navigation">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.end}
              className={({ isActive }) =>
                `rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-purple-50 text-purple-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`
              }
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          {configStatus && (
            <Link
              to="/analyze"
              title={configStatus.message}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                configStatus.configured
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  : 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
              }`}
            >
              {configStatus.configured ? (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>{configStatus.provider_label}</span>
                </>
              ) : (
                <>
                  <AlertCircle className="h-3.5 w-3.5" />
                  <span>API Key Needed</span>
                </>
              )}
            </Link>
          )}
          <Link
            to="/analyze"
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-slate-900 to-purple-700 px-4 py-2 text-sm font-semibold text-white shadow-sm shadow-purple-900/20 transition hover:from-slate-800 hover:to-purple-600"
          >
            <Sparkles className="h-4 w-4" />
            <span>Analyze Request</span>
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex md:hidden items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 pb-4 pt-2 md:hidden animate-fade-up">
          <div className="flex flex-col gap-1">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2.5 text-sm font-medium ${
                    isActive
                      ? 'bg-purple-50 text-purple-700'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`
                }
              >
                {link.label}
              </NavLink>
            ))}
          </div>
          {configStatus && (
            <div
              className={`mt-3 flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium ${
                configStatus.configured
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              {configStatus.configured ? (
                <ShieldCheck className="h-4 w-4 shrink-0" />
              ) : (
                <AlertCircle className="h-4 w-4 shrink-0" />
              )}
              <span>
                {configStatus.configured
                  ? `${configStatus.provider_label} (${configStatus.model})`
                  : 'Configure LLM API key in backend/.env'}
              </span>
            </div>
          )}
          <Link
            to="/analyze"
            onClick={() => setMobileOpen(false)}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-slate-900 to-purple-700 px-4 py-2.5 text-sm font-semibold text-white"
          >
            <Sparkles className="h-4 w-4" />
            <span>Analyze Your Request</span>
          </Link>
        </div>
      )}
    </header>
  )
}
