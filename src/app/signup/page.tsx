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
    if (!form.username || !form.password || !form.hotelName || !form.slug) return toast.error('All fields required')
    setLoading(true)
    const email = `${form.username}@login.ziza.invalid`
    const { data, error } = await supabase.auth.signUp({ email, password: form.password })
    if (error || !data.user) { toast.error(error?.message ?? 'Signup failed'); setLoading(false); return }

    const userId = data.user.id
    const { data: hotel, error: hErr } = await supabase.from('hotels').insert({
      slug: form.slug.toLowerCase().replace(/\s+/g, '-'),
      name: form.hotelName,
      owner_id: userId,
    }).select().single()

    if (hErr) { toast.error(hErr.message); setLoading(false); return }

    await supabase.from('hotel_staff').insert({ hotel_id: hotel.id, user_id: userId, role: 'owner', full_name: form.username })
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
            <h1 className="text-2xl font-bold" style={{ color: '#b8860b' }}>Register Your Hotel</h1>
            <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>Create your ZizaStay account</p>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">Username</label>
              <input className="input" placeholder="e.g. grandhotel_admin" value={form.username} onChange={e => set('username', e.target.value)} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Password</label>
              <input className="input" type="password" placeholder="Min 6 characters" value={form.password} onChange={e => set('password', e.target.value)} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Hotel / Lodge Name</label>
              <input className="input" placeholder="e.g. Grand Palace Hotel" value={form.hotelName} onChange={e => set('hotelName', e.target.value)} />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Hotel URL Slug</label>
              <div className="flex items-center gap-2">
                <span className="text-sm" style={{ color: 'var(--muted)' }}>/h/</span>
                <input className="input" placeholder="grand-palace" value={form.slug} onChange={e => set('slug', e.target.value)} />
              </div>
            </div>
            <button type="submit" className="btn-primary w-full" disabled={loading}>
              {loading ? 'Creating…' : 'Create Hotel Account'}
            </button>
          </form>
          <p className="text-center text-sm mt-4" style={{ color: 'var(--muted)' }}>
            Already have an account? <Link href="/login" className="underline" style={{ color: '#b8860b' }}>Sign in</Link>
          </p>
        </div>
      </main>
      <Toaster position="top-right" toastOptions={{ style: { background: '#18181b', color: '#f0ede8', border: '1px solid #2a2a2e' } }} />
    </>
  )
}
