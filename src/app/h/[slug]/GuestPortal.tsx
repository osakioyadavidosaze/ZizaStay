'use client'
import { useState } from 'react'
import Image from 'next/image'
import { toast, Toaster } from 'sonner'
import { supabase } from '@/lib/supabase/client'
import type { Hotel, Room } from '@/lib/types'
import { genRefCode, formatNaira } from '@/lib/utils'
import ThemeToggle from '@/components/ThemeToggle'
import { Wifi, Zap, Wind, CheckCircle } from 'lucide-react'

const AMENITY_ICONS: Record<string, React.ReactNode> = {
  'Wi-Fi': <Wifi size={14} />, 'AC': <Wind size={14} />, '24/7 Power': <Zap size={14} />,
}

declare global { interface Window { PaystackPop: { setup: (opts: Record<string, unknown>) => { openIframe: () => void } } } }

export default function GuestPortal({ hotel, rooms }: { hotel: Hotel; rooms: Room[] }) {
  const [selected, setSelected] = useState<Room | null>(null)
  const [step, setStep] = useState<'browse' | 'form' | 'confirm'>('browse')
  const [refCode, setRefCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    guest_name: '', guest_phone: '', id_type: 'NIN', id_number: '',
    checkin_date: '', checkout_date: '', payment_method: 'cash' as 'cash' | 'pos' | 'transfer' | 'online',
  })

  const nights = form.checkin_date && form.checkout_date
    ? Math.max(1, Math.ceil((new Date(form.checkout_date).getTime() - new Date(form.checkin_date).getTime()) / 86400000))
    : 1
  const total = selected ? selected.nightly_rate * nights : 0

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  async function submitBooking(paystackRef?: string) {
    setLoading(true)
    const code = genRefCode()
    const { error } = await supabase.from('reservations').insert({
      hotel_id: hotel.id,
      ref_code: code,
      ...form,
      total_amount: total,
      payment_status: paystackRef ? 'paid' : 'pending',
      paystack_ref: paystackRef,
      status: 'pending',
    })
    setLoading(false)
    if (error) { toast.error(error.message); return }
    setRefCode(code)
    setStep('confirm')
  }

  function payOnline() {
    const script = document.createElement('script')
    script.src = 'https://js.paystack.co/v1/inline.js'
    script.onload = () => {
      const handler = window.PaystackPop.setup({
        key: process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY,
        email: `${form.guest_phone}@guest.ziza.invalid`,
        amount: total * 100,
        currency: 'NGN',
        ref: `ZS-${Date.now()}`,
        callback: (res: { reference: string }) => submitBooking(res.reference),
        onClose: () => toast.info('Payment cancelled'),
      })
      handler.openIframe()
    }
    document.head.appendChild(script)
  }

  async function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.guest_name || !form.guest_phone || !form.checkin_date || !form.checkout_date) {
      toast.error('Please fill all required fields'); return
    }
    if (form.payment_method === 'online') { payOnline(); return }
    await submitBooking()
  }

  const whatsappMsg = `Hello, I just made a reservation at ${hotel.name}. My booking code is *${refCode}*. Please confirm my check-in.`
  const whatsappUrl = `https://wa.me/${hotel.whatsapp?.replace(/\D/g, '')}?text=${encodeURIComponent(whatsappMsg)}`

  return (
    <>
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      {/* Hero Banner */}
      <div className="relative h-64 md:h-80 overflow-hidden">
        {hotel.banner_url
          ? <Image src={hotel.banner_url} alt="banner" fill className="object-cover" />
          : <div className="w-full h-full" style={{ background: 'linear-gradient(135deg, #1a1208, #3d2b00)' }} />}
        <div className="absolute inset-0 bg-black/50 flex flex-col items-center justify-center text-white text-center p-4">
          {hotel.logo_url && <Image src={hotel.logo_url} alt="logo" width={64} height={64} className="rounded-full mb-3 border-2 border-amber-400" />}
          <h1 className="text-3xl md:text-4xl font-bold">{hotel.name}</h1>
          {hotel.tagline && <p className="text-amber-300 mt-1">{hotel.tagline}</p>}
          {hotel.promo_headline && (
            <div className="mt-2 px-4 py-1 rounded-full text-sm font-semibold" style={{ background: 'rgba(180,140,11,0.8)' }}>{hotel.promo_headline}</div>
          )}
        </div>
        <div className="absolute top-3 right-3"><ThemeToggle /></div>
      </div>

      <div className="max-w-4xl mx-auto p-4 md:p-6">
        {hotel.welcome_msg && (
          <p className="text-center mb-6 text-sm" style={{ color: 'var(--muted)' }}>{hotel.welcome_msg}</p>
        )}

        {step === 'browse' && (
          <>
            <h2 className="text-xl font-bold mb-4">Available Rooms ({rooms.length})</h2>
            {rooms.length === 0 && <p style={{ color: 'var(--muted)' }}>No rooms available at the moment. Please check back later.</p>}
            <div className="grid gap-4 md:grid-cols-2">
              {rooms.map(room => (
                <div key={room.id} className="card overflow-hidden hover:border-amber-600/50 transition-colors">
                  {room.photo_url && (
                    <div className="relative h-40">
                      <Image src={room.photo_url} alt={`Room ${room.room_number}`} fill className="object-cover" />
                    </div>
                  )}
                  <div className="p-4">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <span className="font-bold text-lg">Room {room.room_number}</span>
                        <span className="ml-2 text-sm px-2 py-0.5 rounded" style={{ background: 'rgba(180,140,11,0.15)', color: '#b8860b' }}>{room.category}</span>
                      </div>
                      <div className="text-right">
                        <div className="font-bold" style={{ color: '#b8860b' }}>{formatNaira(room.nightly_rate)}</div>
                        <div className="text-xs" style={{ color: 'var(--muted)' }}>per night</div>
                      </div>
                    </div>
                    {room.amenities.length > 0 && (
                      <div className="flex gap-2 flex-wrap mb-3">
                        {room.amenities.map(a => (
                          <span key={a} className="flex items-center gap-1 text-xs px-2 py-0.5 rounded-full" style={{ background: 'var(--card-border)', color: 'var(--muted)' }}>
                            {AMENITY_ICONS[a] ?? null}{a}
                          </span>
                        ))}
                      </div>
                    )}
                    <button className="btn-primary w-full text-sm" onClick={() => { setSelected(room); setStep('form') }}>
                      Book This Room
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {step === 'form' && selected && (
          <div className="max-w-lg mx-auto">
            <button className="btn-secondary mb-4 text-sm" onClick={() => setStep('browse')}>← Back to Rooms</button>
            <div className="card p-4 mb-4 flex justify-between items-center">
              <div>
                <div className="font-bold">Room {selected.room_number} — {selected.category}</div>
                <div className="text-sm" style={{ color: 'var(--muted)' }}>{nights} night{nights > 1 ? 's' : ''}</div>
              </div>
              <div className="font-bold text-lg" style={{ color: '#b8860b' }}>{formatNaira(total)}</div>
            </div>
            <form onSubmit={handleFormSubmit} className="card p-6 space-y-4">
              <h2 className="font-bold text-lg">Guest Details</h2>
              <input className="input" placeholder="Full Name *" value={form.guest_name} onChange={e => set('guest_name', e.target.value)} required />
              <input className="input" placeholder="Phone / WhatsApp *" value={form.guest_phone} onChange={e => set('guest_phone', e.target.value)} required />
              <div className="grid grid-cols-2 gap-3">
                <select className="input" value={form.id_type} onChange={e => set('id_type', e.target.value)}>
                  {['NIN', 'Voters Card', 'Drivers License', 'Passport'].map(t => <option key={t}>{t}</option>)}
                </select>
                <input className="input" placeholder="ID Number" value={form.id_number} onChange={e => set('id_number', e.target.value)} />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs mb-1 block" style={{ color: 'var(--muted)' }}>Check-in *</label>
                  <input className="input" type="date" value={form.checkin_date} onChange={e => set('checkin_date', e.target.value)} required />
                </div>
                <div>
                  <label className="text-xs mb-1 block" style={{ color: 'var(--muted)' }}>Check-out *</label>
                  <input className="input" type="date" value={form.checkout_date} onChange={e => set('checkout_date', e.target.value)} required />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium mb-2 block">Payment Method</label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { value: 'cash', label: '💵 Cash' },
                    { value: 'pos', label: '💳 POS' },
                    { value: 'transfer', label: '🏦 Transfer' },
                    { value: 'online', label: '🔒 Pay Online (Paystack)' },
                  ].map(opt => (
                    <label key={opt.value} className={`card p-3 cursor-pointer text-sm flex items-center gap-2 transition-colors ${form.payment_method === opt.value ? 'border-amber-600' : ''}`}>
                      <input type="radio" name="payment" value={opt.value} checked={form.payment_method === opt.value} onChange={e => set('payment_method', e.target.value)} className="accent-amber-600" />
                      {opt.label}
                    </label>
                  ))}
                </div>
              </div>
              <button type="submit" className="btn-primary w-full" disabled={loading}>
                {loading ? 'Processing…' : form.payment_method === 'online' ? `Pay ${formatNaira(total)} Now` : 'Reserve Room'}
              </button>
            </form>
          </div>
        )}

        {step === 'confirm' && (
          <div className="max-w-md mx-auto text-center">
            <div className="card p-8">
              <CheckCircle size={48} className="mx-auto mb-4" style={{ color: '#10b981' }} />
              <h2 className="text-2xl font-bold mb-2">Booking Confirmed!</h2>
              <p style={{ color: 'var(--muted)' }} className="mb-4">Your reservation code is:</p>
              <div className="text-4xl font-bold mb-6 py-4 rounded-xl" style={{ background: 'rgba(180,140,11,0.1)', color: '#b8860b', letterSpacing: '0.1em' }}>
                {refCode}
              </div>
              <p className="text-sm mb-6" style={{ color: 'var(--muted)' }}>
                Show this code at the front desk. A receptionist will assign your room.
              </p>
              {hotel.whatsapp && (
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn-primary inline-flex items-center gap-2 w-full justify-center">
                  📲 Send Booking Code on WhatsApp
                </a>
              )}
              <button className="btn-secondary w-full mt-3" onClick={() => { setStep('browse'); setSelected(null) }}>
                Make Another Booking
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
    <Toaster position="top-right" toastOptions={{ style: { background: '#18181b', color: '#f0ede8', border: '1px solid #2a2a2e' } }} />
    </>
  )
}
