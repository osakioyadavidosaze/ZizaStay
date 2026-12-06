'use client'
import { Toaster } from 'sonner'

export default function ToastProvider() {
  return (
    <Toaster
      position="top-right"
      toastOptions={{
        style: { background: '#18181b', color: '#f0ede8', border: '1px solid #2a2a2e' },
      }}
    />
  )
}
