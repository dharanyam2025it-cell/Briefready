import type {
  AnalysisRecord,
  AnalysisSummary,
  AnalysisUpdatePayload,
  ConfigStatus,
  DashboardStats,
} from '../types'

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '')

export class ApiError extends Error {
  status: number
  errorCode?: string
  requiredEnvVars?: string[]

  constructor(message: string, status: number, errorCode?: string, requiredEnvVars?: string[]) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errorCode = errorCode
    this.requiredEnvVars = requiredEnvVars
  }
}

async function parseErrorResponse(res: Response): Promise<ApiError> {
  let message = `Request failed (${res.status})`
  let errorCode: string | undefined
  let requiredEnvVars: string[] | undefined

  try {
    const data = await res.json()
    if (typeof data?.detail === 'string') {
      message = data.detail
    } else if (Array.isArray(data?.detail) && data.detail[0]?.msg) {
      message = String(data.detail[0].msg).replace(/^Value error,\s*/i, '')
    } else if (typeof data?.message === 'string') {
      message = data.message
    }
    if (typeof data?.error_code === 'string') {
      errorCode = data.error_code
    }
    if (Array.isArray(data?.required_env_vars)) {
      requiredEnvVars = data.required_env_vars
    }
  } catch {
    const text = await res.text().catch(() => '')
    if (text.trim()) {
      message = text.trim().slice(0, 260)
    }
  }

  return new ApiError(message, res.status, errorCode, requiredEnvVars)
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response
  try {
    res = await fetch(`${API_BASE}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers || {}),
      },
      ...init,
    })
  } catch {
    throw new ApiError(
      'Unable to reach the BriefReady backend server. Make sure FastAPI is running on http://localhost:8000.',
      0,
      'NETWORK_ERROR'
    )
  }

  if (!res.ok) {
    throw await parseErrorResponse(res)
  }
  if (res.status === 204) {
    return undefined as T
  }
  return res.json() as Promise<T>
}

export const api = {
  getConfigStatus(): Promise<ConfigStatus> {
    return requestJson<ConfigStatus>('/api/config/status')
  },

  getDashboardStats(): Promise<DashboardStats> {
    return requestJson<DashboardStats>('/api/dashboard/stats')
  },

  analyzeRequest(requestText: string): Promise<AnalysisRecord> {
    return requestJson<AnalysisRecord>('/api/analyze', {
      method: 'POST',
      body: JSON.stringify({ request_text: requestText }),
    })
  },

  listAnalyses(search?: string, limit?: number): Promise<AnalysisSummary[]> {
    const params = new URLSearchParams()
    if (search && search.trim()) params.set('search', search.trim())
    if (limit) params.set('limit', String(limit))
    const qs = params.toString()
    return requestJson<AnalysisSummary[]>(`/api/analyses${qs ? `?${qs}` : ''}`)
  },

  getAnalysis(id: string): Promise<AnalysisRecord> {
    return requestJson<AnalysisRecord>(`/api/analyses/${encodeURIComponent(id)}`)
  },

  updateAnalysis(id: string, payload: AnalysisUpdatePayload): Promise<AnalysisRecord> {
    return requestJson<AnalysisRecord>(`/api/analyses/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  deleteAnalysis(id: string): Promise<void> {
    return requestJson<void>(`/api/analyses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
  },

  async downloadPdf(id: string, suggestedTitle: string): Promise<void> {
    let res: Response
    try {
      res = await fetch(`${API_BASE}/api/analyses/${encodeURIComponent(id)}/pdf`)
    } catch {
      throw new ApiError(
        'Unable to reach the backend server to generate the PDF.',
        0,
        'NETWORK_ERROR'
      )
    }
    if (!res.ok) {
      throw await parseErrorResponse(res)
    }
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    const slug = (suggestedTitle || 'briefready-project')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60)
    link.href = url
    link.download = `briefready-${slug || 'project'}.pdf`
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  },
}
