'use client'
import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase/client'
import type { Hotel, AuditLog, Reservation, Room } from '@/lib/types'
import { formatNaira } from '@/lib/utils'
import { toast, Toaster } from 'sonner'
import ThemeToggle from '@/components/ThemeToggle'
import QRStandee from './QRStandee'
import { useRouter } from 'next/navigation'
import { LogOut, Save, Upload, QrCode } from 'lucide-react'
import Image from 'next/image'

export default function DashboardPage() {
  const router = useRouter()
  const [hotel, setHotel] = useState<Hotel | null>(null)
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [showQR, setShowQR] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({ name: '', tagline: '', promo_headline: '', welcome_msg: '', checkin_rules: '', whatsapp: '' })

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }

    const { data: staff } = await supabase.from('hotel_staff').select('*, hotels(*)').eq('user_id', user.id).single()
    if (!staff) { router.push('/signup'); return }

    const h = staff.hotels as unknown as Hotel
    setHotel(h)
    setForm({ name: h.name, tagline: h.tagline ?? '', promo_headline: h.promo_headline ?? '', welcome_msg: h.welcome_msg ?? '', checkin_rules: h.checkin_rules ?? '', whatsapp: h.whatsapp ?? '' })

    const today = new Date().toISOString().split('T')[0]
    const [{ data: logsData }, { data: resData }, { data: roomsData }] = await Promise.all([
      supabase.from('audit_logs').select('*').eq('hotel_id', h.id).order('created_at', { ascending: false }).limit(50),
      supabase.from('reservations').select('*').eq('hotel_id', h.id).gte('created_at', today),
      supabase.from('rooms').select('*').eq('hotel_id', h.id),
    ])
    setLogs(logsData ?? [])
    setReservations(resData ?? [])
    setRooms(roomsData ?? [])
  }, [router])

  useEffect(() => { load() }, [load])

  async function saveHotel() {
    if (!hotel) return
    setSaving(true)
    const { error } = await supabase.from('hotels').update(form).eq('id', hotel.id)
    setSaving(false)
    if (error) { toast.error(error.message); return }
    toast.success('Hotel profile saved & published!')
    load()
  }

  async function uploadFile(file: File, field: 'banner_url' | 'logo_url') {
    const path = `${field === 'banner_url' ? 'banners' : 'logos'}/${hotel!.id}/${Date.now()}-${file.name}`
    const { error } = await supabase.storage.from('hotel-media').upload(path, file, { upsert: true })
    if (error) { toast.error(error.message); return }
    const { data } = supabase.storage.from('hotel-media').getPublicUrl(path)
    await supabase.from('hotels').update({ [field]: data.publicUrl }).eq('id', hotel!.id)
    toast.success(`${field === 'banner_url' ? 'Banner' : 'Logo'} updated!`)
    load()
  }

  // Revenue stats
  const todayRevenue = reservations.filter(r => r.status === 'checked_in' || r.status === 'checked_out').reduce((s, r) => s + (r.total_amount ?? 0), 0)
  const occupiedCount = rooms.filter(r => r.status === 'occupied').length
  const paymentBreakdown = (['cash', 'pos', 'transfer', 'online'] as const).map(method => ({
    method,
    amount: reservations.filter(r => r.payment_method === method && (r.status === 'checked_in' || r.status === 'checked_out')).reduce((s, r) => s + (r.total_amount ?? 0), 0),
  }))

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'

  if (!hotel) return <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg)' }}>Loading…</div>

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      {/* Header */}
      <header className="card border-x-0 border-t-0 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <div>
          <h1 className="font-bold text-lg">{hotel.name}</h1>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>Owner Dashboard · /h/{hotel.slug}</p>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button className="btn-secondary text-sm flex items-center gap-1" onClick={() => router.push('/desk')}><LogOut size={14} /> Front Desk</button>
          <button className="btn-secondary text-sm" onClick={async () => { await supabase.auth.signOut(); router.push('/login') }}>Sign Out</button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-8">

        {/* Revenue Cards */}
        <section>
          <h2 className="font-bold text-lg mb-4">📊 Today&apos;s Revenue</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="card p-4 col-span-2 md:col-span-1">
              <p className="text-xs mb-1" style={{ color: 'var(--muted)' }}>Total Revenue Today</p>
              <p className="text-2xl font-bold" style={{ color: '#b8860b' }}>{formatNaira(todayRevenue)}</p>
            </div>
            <div className="card p-4">
              <p className="text-xs mb-1" style={{ color: 'var(--muted)' }}>Occupancy</p>
              <p className="text-2xl font-bold">{occupiedCount} <span className="text-base font-normal" style={{ color: 'var(--muted)' }}>/ {rooms.length}</span></p>
            </div>
            {paymentBreakdown.map(({ method, amount }) => (
              <div key={method} className="card p-4">
                <p className="text-xs mb-1 capitalize" style={{ color: 'var(--muted)' }}>{method}</p>
                <p className="text-lg font-bold">{formatNaira(amount)}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Branding Customizer */}
        <section>
          <h2 className="font-bold text-lg mb-4">🎨 Banner & Branding</h2>
          <div className="card p-6 space-y-4">
            {/* Banner upload */}
            <div>
              <label className="text-sm font-medium mb-2 block">Hero Banner Image</label>
              {hotel.banner_url && (
                <div className="relative h-32 rounded-lg overflow-hidden mb-2">
                  <Image src={hotel.banner_url} alt="banner" fill className="object-cover" />
                </div>
              )}
              <label className="btn-secondary text-sm flex items-center gap-2 w-fit cursor-pointer">
                <Upload size={14} /> Upload Banner
                <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && uploadFile(e.target.files[0], 'banner_url')} />
              </label>
            </div>

            {/* Logo upload */}
            <div>
              <label className="text-sm font-medium mb-2 block">Hotel Logo</label>
              {hotel.logo_url && (
                <Image src={hotel.logo_url} alt="logo" width={64} height={64} className="rounded-full border-2 mb-2" style={{ borderColor: '#b8860b' }} />
              )}
              <label className="btn-secondary text-sm flex items-center gap-2 w-fit cursor-pointer">
                <Upload size={14} /> Upload Logo
                <input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && uploadFile(e.target.files[0], 'logo_url')} />
              </label>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="text-sm mb-1 block" style={{ color: 'var(--muted)' }}>Hotel Name</label>
                <input className="input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} />
              </div>
              <div>
                <label className="text-sm mb-1 block" style={{ color: 'var(--muted)' }}>Tagline</label>
                <input className="input" placeholder="e.g. Comfort Redefined" value={form.tagline} onChange={e => setForm(f => ({ ...f, tagline: e.target.value }))} />
              </div>
              <div>
                <label className="text-sm mb-1 block" style={{ color: 'var(--muted)' }}>Promo Banner Headline</label>
                <input className="input" placeholder="e.g. 🎉 20% Off This Weekend!" value={form.promo_headline} onChange={e => setForm(f => ({ ...f, promo_headline: e.target.value }))} />
              </div>
              <div>
                <label className="text-sm mb-1 block" style={{ color: 'var(--muted)' }}>WhatsApp Contact</label>
                <input className="input" placeholder="+2348012345678" value={form.whatsapp} onChange={e => setForm(f => ({ ...f, whatsapp: e.target.value }))} />
              </div>
              <div>
                <label className="text-sm mb-1 block" style={{ color: 'var(--muted)' }}>Welcome Message</label>
                <textarea className="input" rows={2} placeholder="Welcome to our hotel…" value={form.welcome_msg} onChange={e => setForm(f => ({ ...f, welcome_msg: e.target.value }))} />
              </div>
              <div>
                <label className="text-sm mb-1 block" style={{ color: 'var(--muted)' }}>Check-in / Check-out Rules</label>
                <textarea className="input" rows={2} placeholder="Check-in: 2PM · Check-out: 12PM" value={form.checkin_rules} onChange={e => setForm(f => ({ ...f, checkin_rules: e.target.value }))} />
              </div>
            </div>

            <div className="flex gap-3">
              <button className="btn-primary flex items-center gap-2" onClick={saveHotel} disabled={saving}>
                <Save size={14} /> {saving ? 'Saving…' : 'Save & Publish Live'}
              </button>
              <button className="btn-secondary flex items-center gap-2" onClick={() => setShowQR(true)}>
                <QrCode size={14} /> Generate QR Standee
              </button>
            </div>
          </div>
        </section>

        {/* Audit Log */}
        <section>
          <h2 className="font-bold text-lg mb-4">📋 Staff Activity & Audit Log</h2>
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--card-border)' }}>
                    {['Timestamp', 'Staff', 'Action', 'Details'].map(h => (
                      <th key={h} className="text-left px-4 py-3 font-semibold" style={{ color: 'var(--muted)' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {logs.length === 0 && (
                    <tr><td colSpan={4} className="px-4 py-6 text-center" style={{ color: 'var(--muted)' }}>No activity yet.</td></tr>
                  )}
                  {logs.map(log => (
                    <tr key={log.id} style={{ borderBottom: '1px solid var(--card-border)' }}>
                      <td className="px-4 py-3 whitespace-nowrap" style={{ color: 'var(--muted)' }}>{new Date(log.created_at).toLocaleString()}</td>
                      <td className="px-4 py-3 font-medium">{log.staff_name ?? '—'}</td>
                      <td className="px-4 py-3 capitalize">{log.action.replace(/_/g, ' ')}</td>
                      <td className="px-4 py-3" style={{ color: 'var(--muted)' }}>{log.details ? JSON.stringify(log.details) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </div>

      {showQR && <QRStandee hotel={hotel} appUrl={appUrl} onClose={() => setShowQR(false)} />}
      <Toaster position="top-right" toastOptions={{ style: { background: '#18181b', color: '#f0ede8', border: '1px solid #2a2a2e' } }} />
    </div>
  )
}
