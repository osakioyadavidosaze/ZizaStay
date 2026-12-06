'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import type { Hotel, Room } from '@/lib/types'
import { genRefCode } from '@/lib/utils'
import { toast } from 'sonner'
import { X } from 'lucide-react'

export default function WalkInModal({ hotel, rooms, staffName, onClose }: { hotel: Hotel; rooms: Room[]; staffName: string; onClose: () => void }) {
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState({
    guest_name: '', guest_phone: '', id_type: 'NIN', id_number: '',
    checkin_date: new Date().toISOString().split('T')[0],
    checkout_date: '', room_id: '', payment_method: 'cash',
  })

  const set = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.guest_name || !form.guest_phone || !form.room_id || !form.checkout_date) {
      toast.error('Fill all required fields')
      return
    }
    if (new Date(`${form.checkout_date}T00:00:00`) <= new Date(`${form.checkin_date}T00:00:00`)) {
      toast.error('Check-out must be after check-in')
      return
    }
    setLoading(true)
    const code = genRefCode()
    const room = rooms.find(r => r.id === form.room_id)
    if (!room) {
      toast.error('Select an available room')
      setLoading(false)
      return
    }
    const nights = Math.max(1, Math.ceil((new Date(form.checkout_date).getTime() - new Date(form.checkin_date).getTime()) / 86400000))

    const { data: updatedRoom, error: roomError } = await supabase.from('rooms')
      .update({ status: 'occupied' }).eq('id', form.room_id).eq('status', 'available').select('id').maybeSingle()
    if (roomError || !updatedRoom) {
      toast.error(roomError?.message ?? 'That room is no longer available')
      setLoading(false)
      return
    }

    const { error: reservationError } = await supabase.from('reservations').insert({
      hotel_id: hotel.id,
      room_id: form.room_id,
      ref_code: code,
      guest_name: form.guest_name,
      guest_phone: form.guest_phone,
      id_type: form.id_type,
      id_number: form.id_number,
      checkin_date: form.checkin_date,
      checkout_date: form.checkout_date,
      payment_method: form.payment_method,
      payment_status: 'paid',
      status: 'checked_in',
      total_amount: room.nightly_rate * nights,
    })
    if (reservationError) {
      const { error: rollbackError } = await supabase.from('rooms').update({ status: 'available' }).eq('id', form.room_id)
      toast.error(rollbackError?.message ?? reservationError.message)
      setLoading(false)
      return
    }
    const { error: auditError } = await supabase.from('audit_logs').insert({
      hotel_id: hotel.id,
      staff_name: staffName,
      action: 'walk_in_checkin',
      details: { ref_code: code, room: room.room_number, guest: form.guest_name },
    })
    if (auditError) toast.error(`Checked in, but audit log could not be saved: ${auditError.message}`)
    else toast.success(`Walk-in ${form.guest_name} checked in — ${code}`)
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="card p-6 w-full max-w-md">
        <div className="flex justify-between items-center mb-4">
          <h2 className="font-bold text-lg">Walk-In Express Check-In</h2>
          <button onClick={onClose}><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <input className="input" placeholder="Guest Full Name *" value={form.guest_name} onChange={e => set('guest_name', e.target.value)} required />
          <input className="input" placeholder="Phone / WhatsApp *" value={form.guest_phone} onChange={e => set('guest_phone', e.target.value)} required />
          <div className="grid grid-cols-2 gap-2">
            <select className="input" value={form.id_type} onChange={e => set('id_type', e.target.value)}>
              {['NIN', "Voter's Card", "Driver's License", 'Passport'].map(t => <option key={t}>{t}</option>)}
            </select>
            <input className="input" placeholder="ID Number" value={form.id_number} onChange={e => set('id_number', e.target.value)} />
          </div>
          <select className="input" value={form.room_id} onChange={e => set('room_id', e.target.value)} required>
            <option value="">Select Available Room *</option>
            {rooms.map(r => <option key={r.id} value={r.id}>Room {r.room_number} — {r.category}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs mb-1 block" style={{ color: 'var(--muted)' }}>Check-in</label>
              <input className="input" type="date" value={form.checkin_date} onChange={e => set('checkin_date', e.target.value)} />
            </div>
            <div>
              <label className="text-xs mb-1 block" style={{ color: 'var(--muted)' }}>Check-out *</label>
              <input className="input" type="date" value={form.checkout_date} onChange={e => set('checkout_date', e.target.value)} required />
            </div>
          </div>
          <select className="input" value={form.payment_method} onChange={e => set('payment_method', e.target.value)}>
            {['cash', 'pos', 'transfer', 'online'].map(m => <option key={m}>{m}</option>)}
          </select>
          <button type="submit" className="btn-primary w-full" disabled={loading}>
            {loading ? 'Checking in…' : 'Check In Guest'}
          </button>
        </form>
      </div>
    </div>
  )
}
