'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast, Toaster } from 'sonner'
import ThemeToggle from '@/components/ThemeToggle'

export default function LoginPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({ username: '', password: '' })

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    const email = form.username.includes('@') ? form.username : `${form.username}@login.ziza.invalid`
    const { error } = await supabase.auth.signInWithPassword({ email, password: form.password })
    if (error) { toast.error(error.message); setLoading(false); return }
    toast.success('Welcome back!')
    router.push('/dashboard')
  }

  return (
    <>
      <main className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--bg)' }}>
        <div className="absolute top-4 right-4"><ThemeToggle /></div>
        <div className="card p-8 w-full max-w-md">
          <div className="text-center mb-6">
            <div className="text-3xl mb-2">🏨</div>
            <h1 className="text-2xl font-bold" style={{ color: '#b8860b' }}>Sign In to ZizaStay</h1>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Username</label>
              <input className="input" placeholder="your_username" value={form.username} onChange={e => setForm(f => ({ ...f, username: e.target.value }))} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Password</label>
              <input className="input" type="password" value={form.password} onChange={e => setForm(f => ({ ...f, password: e.target.value }))} />
            </div>
            <button type="submit" className="btn-primary w-full" disabled={loading}>
              {loading ? 'Signing in…' : 'Sign In'}
            </button>
          </form>
          <p className="text-center text-sm mt-4" style={{ color: 'var(--muted)' }}>
            No account? <Link href="/signup" className="underline" style={{ color: '#b8860b' }}>Register your hotel</Link>
          </p>
        </div>
      </main>
      <Toaster position="top-right" toastOptions={{ style: { background: '#18181b', color: '#f0ede8', border: '1px solid #2a2a2e' } }} />
    </>
  )
}
