'use client'
import { useState } from 'react'
import { supabase } from '@/lib/supabase/client'
import { toast } from 'sonner'
import { X } from 'lucide-react'

const AMENITIES = ['AC', 'Wi-Fi', '24/7 Power', 'TV', 'Hot Water', 'Mini Bar']

export default function AddRoomModal({ hotelId, staffName, onClose }: { hotelId: string; staffName: string; onClose: () => void }) {
  const [form, setForm] = useState({ room_number: '', category: 'Standard', nightly_rate: '', short_rest_rate: '', amenities: [] as string[], photo_url: '' })
  const [uploading, setUploading] = useState(false)
  const [loading, setLoading] = useState(false)

  const set = (k: string, v: unknown) => setForm(f => ({ ...f, [k]: v }))

  async function uploadPhoto(file: File) {
    setUploading(true)
    const path = `rooms/${hotelId}/${Date.now()}-${file.name}`
    const { error } = await supabase.storage.from('hotel-media').upload(path, file)
    if (error) { toast.error(error.message); setUploading(false); return }
    const { data } = supabase.storage.from('hotel-media').getPublicUrl(path)
    set('photo_url', data.publicUrl)
    setUploading(false)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.room_number || !form.nightly_rate) { toast.error('Room number and rate required'); return }
    setLoading(true)
    const { error } = await supabase.from('rooms').insert({
      hotel_id: hotelId,
      room_number: form.room_number,
      category: form.category,
      nightly_rate: parseFloat(form.nightly_rate),
      short_rest_rate: form.short_rest_rate ? parseFloat(form.short_rest_rate) : null,
      amenities: form.amenities,
      photo_url: form.photo_url || null,
      status: 'available',
    })
    if (error) { toast.error(error.message); setLoading(false); return }
    const { error: auditError } = await supabase.from('audit_logs').insert({
      hotel_id: hotelId,
      staff_name: staffName,
      action: 'add_room',
      details: { room: form.room_number },
    })
    if (auditError) toast.error(`Room added, but audit log could not be saved: ${auditError.message}`)
    else toast.success(`Room ${form.room_number} added`)
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="card p-6 w-full max-w-md">
        <div className="flex justify-between items-center mb-4">
          <h2 className="font-bold text-lg">Add New Room</h2>
          <button onClick={onClose}><X size={20} /></button>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <input className="input" placeholder="Room Number (e.g. 102)" value={form.room_number} onChange={e => set('room_number', e.target.value)} required />
          <select className="input" value={form.category} onChange={e => set('category', e.target.value)}>
            {['Standard', 'Deluxe', 'Executive', 'VIP Suite'].map(c => <option key={c}>{c}</option>)}
          </select>
          <input className="input" type="number" placeholder="Nightly Rate (₦)" value={form.nightly_rate} onChange={e => set('nightly_rate', e.target.value)} required />
          <input className="input" type="number" min="0" placeholder="Short-rest Rate (₦, optional)" value={form.short_rest_rate} onChange={e => set('short_rest_rate', e.target.value)} />
          <div>
            <label className="text-sm mb-2 block" style={{ color: 'var(--muted)' }}>Amenities</label>
            <div className="flex flex-wrap gap-2">
              {AMENITIES.map(a => (
                <label key={a} className="flex items-center gap-1 text-sm cursor-pointer">
                  <input type="checkbox" checked={form.amenities.includes(a)}
                    onChange={e => set('amenities', e.target.checked ? [...form.amenities, a] : form.amenities.filter(x => x !== a))}
                    className="accent-amber-600" />
                  {a}
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="text-sm mb-1 block" style={{ color: 'var(--muted)' }}>Room Photo</label>
            <input type="file" accept="image/*" className="input text-sm" onChange={e => e.target.files?.[0] && uploadPhoto(e.target.files[0])} />
            {uploading && <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>Uploading…</p>}
          </div>
          <button type="submit" className="btn-primary w-full" disabled={loading || uploading}>
            {loading ? 'Adding…' : 'Add Room'}
          </button>
        </form>
      </div>
    </div>
  )
}
