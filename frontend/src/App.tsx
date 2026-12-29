import React, { useCallback, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { api } from './api/client'
import type { ConfigStatus } from './types'
import { ToastProvider } from './components/Toast'
import { Navbar } from './components/Navbar'
import { Footer } from './components/Footer'
import { LandingPage } from './pages/LandingPage'
import { DashboardPage } from './pages/DashboardPage'
import { AnalyzerPage } from './pages/AnalyzerPage'
import { HistoryPage } from './pages/HistoryPage'
import { AnalysisDetailPage } from './pages/AnalysisDetailPage'

function AppShell() {
  const [configStatus, setConfigStatus] = useState<ConfigStatus | null>(null)

  const refreshConfig = useCallback(async () => {
    try {
      const status = await api.getConfigStatus()
      setConfigStatus(status)
    } catch {
      setConfigStatus(null)
    }
  }, [])

  useEffect(() => {
    refreshConfig()
  }, [refreshConfig])

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <Navbar configStatus={configStatus} />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route
            path="/analyze"
            element={
              <AnalyzerPage
                configStatus={configStatus}
                onRefreshConfig={refreshConfig}
              />
            }
          />
          <Route path="/history" element={<HistoryPage />} />
          <Route path="/analyses/:id" element={<AnalysisDetailPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <Footer />
    </div>
  )
}

export function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <AppShell />
      </BrowserRouter>
    </ToastProvider>
  )
}

export default App
