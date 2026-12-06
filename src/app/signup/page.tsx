'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast, Toaster } from 'sonner'
import ThemeToggle from '@/components/ThemeToggle'

export default function SignupPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({ username: '', password: '', hotelName: '', slug: '' })

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.username.trim() || !form.password || !form.hotelName.trim() || !form.slug.trim()) {
      return toast.error('All fields are required')
    }
    if (form.password.length < 6) return toast.error('Password must be at least 6 characters')
    const slug = form.slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    if (!slug) return toast.error('Enter a valid hotel URL slug')

    setLoading(true)
    const username = form.username.trim()
    const email = username.includes('@') ? username : `${username}@login.ziza.invalid`
    const { data, error } = await supabase.auth.signUp({
      email,
      password: form.password,
      options: {
        data: {
          username,
          full_name: username,
          hotel_name: form.hotelName.trim(),
          hotel_slug: slug,
        },
      },
    })
    setLoading(false)
    if (error || !data.user) {
      toast.error(error?.message ?? 'Signup failed')
      return
    }
    if (!data.session) {
      toast.error('Email confirmation is enabled in Supabase. Disable it for username-based accounts before registering.')
      return
    }

    toast.success('Hotel registered! Redirecting…')
    router.push('/dashboard')
  }

  return (
    <>
      <main className="min-h-screen flex items-center justify-center p-4" style={{ background: 'var(--bg)' }}>
        <div className="absolute top-4 right-4"><ThemeToggle /></div>
        <div className="card p-8 w-full max-w-md">
          <div className="text-center mb-6">
            <div className="text-3xl mb-2">🏨</div>
            <h1 className="text-2xl font-bold" style={{ color: '#10b981' }}>Register Your Hotel</h1>
            <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>Create your ZizaStay account</p>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Username or email</label>
              <input className="input" autoComplete="username" placeholder="e.g. grandhotel_admin" value={form.username} onChange={e => set('username', e.target.value)} required />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Password</label>
              <input className="input" type="password" autoComplete="new-password" placeholder="Min 6 characters" value={form.password} onChange={e => set('password', e.target.value)} required />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Hotel / Lodge Name</label>
              <input className="input" placeholder="e.g. Grand Palace Hotel" value={form.hotelName} onChange={e => set('hotelName', e.target.value)} required />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Hotel URL Slug</label>
              <div className="flex items-center gap-2">
                <span className="text-sm" style={{ color: 'var(--muted)' }}>/h/</span>
                <input className="input" placeholder="grand-palace" value={form.slug} onChange={e => set('slug', e.target.value)} required />
              </div>
            </div>
            <button type="submit" className="btn-primary w-full" disabled={loading}>
              {loading ? 'Creating…' : 'Create Hotel Account'}
            </button>
          </form>
          <p className="text-center text-sm mt-4" style={{ color: 'var(--muted)' }}>
            Already have an account? <Link href="/login" className="underline" style={{ color: '#10b981' }}>Sign in</Link>
          </p>
        </div>
      </main>
      <Toaster position="top-right" toastOptions={{ style: { background: '#18181b', color: '#f0ede8', border: '1px solid #2a2a2e' } }} />
    </>
  )
}
