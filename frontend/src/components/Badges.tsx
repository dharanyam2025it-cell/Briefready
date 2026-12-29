import React, { useState } from 'react'
import { Check, Copy } from 'lucide-react'
import { copyToClipboard } from '../utils/format'
import { useToast } from './Toast'
import type { DetailAuditStatus, PriorityLevel } from '../types'

export const StatusBadge: React.FC<{ status: DetailAuditStatus }> = ({ status }) => {
  const styles =
    status === 'Confirmed'
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : status === 'To be confirmed'
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-rose-50 text-rose-700 border-rose-200'

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles}`}>
      {status}
    </span>
  )
}

export const PriorityBadge: React.FC<{ priority: PriorityLevel }> = ({ priority }) => {
  const styles =
    priority === 'High Priority'
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : priority === 'Medium Priority'
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-slate-100 text-slate-700 border-slate-200'

  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles}`}>
      {priority}
    </span>
  )
}

interface CopyButtonProps {
  text: string
  label?: string
  toastMessage?: string
  size?: 'xs' | 'sm'
  className?: string
}

export const CopyButton: React.FC<CopyButtonProps> = ({
  text,
  label = 'Copy',
  toastMessage = 'Copied to clipboard.',
  size = 'xs',
  className = '',
}) => {
  const [copied, setCopied] = useState(false)
  const { showToast } = useToast()

  const handleCopy = async () => {
    const ok = await copyToClipboard(text)
    if (ok) {
      setCopied(true)
      showToast(toastMessage, 'success')
      window.setTimeout(() => setCopied(false), 1800)
    } else {
      showToast('Could not copy automatically. Please select and copy manually.', 'error')
    }
  }

  const sizeClass = size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-2.5 py-1 text-xs'

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`inline-flex items-center gap-1.5 rounded-lg border font-medium transition ${
        copied
          ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
          : 'border-slate-200 bg-white text-slate-700 hover:border-purple-300 hover:bg-purple-50 hover:text-purple-700'
      } ${sizeClass} ${className}`}
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      <span>{copied ? 'Copied' : label}</span>
    </button>
  )
}
