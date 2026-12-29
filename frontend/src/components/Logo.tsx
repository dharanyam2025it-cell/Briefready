import React from 'react'

interface LogoProps {
  variant?: 'light' | 'dark'
  size?: 'sm' | 'md' | 'lg'
}

export const Logo: React.FC<LogoProps> = ({ variant = 'dark', size = 'md' }) => {
  const iconSize = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9'
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl'

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span
        className={`${iconSize} relative inline-flex items-center justify-center rounded-xl bg-gradient-to-br from-slate-900 via-indigo-900 to-purple-700 shadow-md shadow-purple-900/20`}
      >
        <svg viewBox="0 0 36 36" className="h-[72%] w-[72%]" fill="none" aria-hidden="true">
          <rect x="6" y="5" width="18" height="24" rx="4" stroke="rgba(255,255,255,0.45)" strokeWidth="2.2" />
          <path d="M11 12h8" stroke="rgba(255,255,255,0.7)" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="24" cy="24" r="8" fill="#7C3AED" stroke="#ffffff" strokeWidth="2" />
          <path d="M20.6 24.2l2.3 2.3 4.5-4.8" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span
        className={`${textSize} font-bold tracking-tight ${
          variant === 'light' ? 'text-white' : 'text-slate-900'
        }`}
        style={{ fontFamily: 'var(--font-display)' }}
      >
        Brief<span className={variant === 'light' ? 'text-purple-300' : 'text-purple-700'}>Ready</span>
      </span>
    </span>
  )
}
