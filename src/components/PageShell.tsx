'use client'
import { Toaster } from 'sonner'
import ThemeToggle from './ThemeToggle'

export default function PageShell({ children, title, subtitle }: { children: React.ReactNode; title?: string; subtitle?: string }) {
  return (
    <>
      {children}
      <Toaster position="top-right" toastOptions={{ style: { background: '#18181b', color: '#f0ede8', border: '1px solid #2a2a2e' } }} />
    </>
  )
}

export { ThemeToggle }
