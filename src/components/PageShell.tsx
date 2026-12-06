'use client'
import { Toaster } from 'sonner'
import ThemeToggle from './ThemeToggle'

export default function PageShell({ children, title, subtitle }: { children: React.ReactNode; title?: string; subtitle?: string }) {
  return (
    <>
      {(title || subtitle) && (
        <header className="mb-6">
          {title && <h1 className="text-2xl font-bold">{title}</h1>}
          {subtitle && <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>{subtitle}</p>}
        </header>
      )}
      {children}
      <Toaster position="top-right" toastOptions={{ style: { background: '#18181b', color: '#f0ede8', border: '1px solid #2a2a2e' } }} />
    </>
  )
}

export { ThemeToggle }
