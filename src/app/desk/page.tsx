'use client'
import { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/lib/supabase/client'
import type { Reservation, Room, Hotel } from '@/lib/types'
import { statusColor, formatNaira } from '@/lib/utils'
import { toast, Toaster } from 'sonner'
import ThemeToggle from '@/components/ThemeToggle'
import AddRoomModal from './AddRoomModal'
import WalkInModal from './WalkInModal'
import { LogOut, Plus, UserPlus } from 'lucide-react'
import { useRouter } from 'next/navigation'

type RoomFilter = 'all' | 'available' | 'occupied' | 'reserved' | 'cleaning' | 'maintenance'

export default function DeskPage() {
  const router = useRouter()
  const [hotel, setHotel] = useState<Hotel | null>(null)
  const [reservations, setReservations] = useState<Reservation[]>([])
  const [rooms, setRooms] = useState<Room[]>([])
  const [filter, setFilter] = useState<RoomFilter>('all')
  const [showAddRoom, setShowAddRoom] = useState(false)
  const [showWalkIn, setShowWalkIn] = useState(false)
  const [staffName, setStaffName] = useState('')
  const [assignMap, setAssignMap] = useState<Record<string, string>>({})

  const load = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }

    const { data: staff } = await supabase.from('hotel_staff').select('*, hotels(*)').eq('user_id', user.id).single()
    if (!staff) { toast.error('No hotel found for this account'); return }

    setStaffName(staff.full_name ?? 'Staff')
    const h = staff.hotels as unknown as Hotel
    setHotel(h)

    const [{ data: res }, { data: rm }] = await Promise.all([
      supabase.from('reservations').select('*, rooms(*)').eq('hotel_id', h.id).eq('status', 'pending').order('created_at', { ascending: false }),
      supabase.from('rooms').select('*').eq('hotel_id', h.id).order('room_number'),
    ])
    setReservations(res ?? [])
    setRooms(rm ?? [])
  }, [router])

  useEffect(() => { load() }, [load])

  async function approveReservation(res: Reservation) {
    const roomId = assignMap[res.id]
    if (!roomId) { toast.error('Select a room first'); return }
    const room = rooms.find(r => r.id === roomId)
    if (!room) return

    await Promise.all([
      supabase.from('reservations').update({ status: 'checked_in', room_id: roomId, approved_by: (await supabase.auth.getUser()).data.user?.id }).eq('id', res.id),
      supabase.from('rooms').update({ status: 'occupied' }).eq('id', roomId),
      supabase.from('audit_logs').insert({ hotel_id: hotel!.id, staff_name: staffName, action: 'check_in', details: { ref_code: res.ref_code, room: room.room_number, guest: res.guest_name } }),
    ])
    toast.success(`${res.guest_name} checked in to Room ${room.room_number}`)
    load()
  }

  async function denyReservation(res: Reservation) {
    await supabase.from('reservations').update({ status: 'denied' }).eq('id', res.id)
    await supabase.from('audit_logs').insert({ hotel_id: hotel!.id, staff_name: staffName, action: 'deny_reservation', details: { ref_code: res.ref_code } })
    toast.success('Reservation denied')
    load()
  }

  async function updateRoomStatus(room: Room, status: Room['status']) {
    await supabase.from('rooms').update({ status }).eq('id', room.id)
    await supabase.from('audit_logs').insert({ hotel_id: hotel!.id, staff_name: staffName, action: `room_status_${status}`, details: { room: room.room_number } })
    if (status === 'available' || status === 'cleaning') {
      await supabase.from('reservations').update({ status: 'checked_out' }).eq('room_id', room.id).eq('status', 'checked_in')
    }
    load()
  }

  const filteredRooms = filter === 'all' ? rooms : rooms.filter(r => r.status === filter)
  const availableRooms = rooms.filter(r => r.status === 'available')

  if (!hotel) return <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--bg)' }}>Loading…</div>

  return (
    <div className="min-h-screen" style={{ background: 'var(--bg)' }}>
      {/* Header */}
      <header className="card border-x-0 border-t-0 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
        <div>
          <h1 className="font-bold text-lg">{hotel.name}</h1>
          <p className="text-xs" style={{ color: 'var(--muted)' }}>Front-Desk Console · {staffName}</p>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <button className="btn-secondary text-sm flex items-center gap-1" onClick={() => router.push('/dashboard')}><LogOut size={14} /> Dashboard</button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto p-4 md:p-6 space-y-8">
        {/* Reservation Queue */}
        <section>
          <h2 className="font-bold text-lg mb-3">📥 Incoming Reservations ({reservations.length})</h2>
          {reservations.length === 0 && <p className="text-sm" style={{ color: 'var(--muted)' }}>No pending reservations.</p>}
          <div className="space-y-3">
            {reservations.map(res => (
              <div key={res.id} className="card p-4">
                <div className="flex flex-wrap gap-4 justify-between items-start">
                  <div className="space-y-1">
                    <div className="font-bold">{res.guest_name} <span className="text-sm font-normal" style={{ color: 'var(--muted)' }}>· {res.ref_code}</span></div>
                    <div className="text-sm" style={{ color: 'var(--muted)' }}>📞 {res.guest_phone} · {res.id_type}: {res.id_number}</div>
                    <div className="text-sm" style={{ color: 'var(--muted)' }}>📅 {res.checkin_date} → {res.checkout_date}</div>
                    <div className="flex gap-2 mt-1">
                      <span className={`badge ${statusColor(res.payment_method)}`}>{res.payment_method}</span>
                      <span className={`badge ${statusColor(res.payment_status)}`}>{res.payment_status}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <select className="input w-40 text-sm" value={assignMap[res.id] ?? ''} onChange={e => setAssignMap(m => ({ ...m, [res.id]: e.target.value }))}>
                      <option value="">Assign Room</option>
                      {availableRooms.map(r => <option key={r.id} value={r.id}>Room {r.room_number} ({r.category})</option>)}
                    </select>
                    <button className="btn-primary text-sm" onClick={() => approveReservation(res)}>✓ Approve & Check-In</button>
                    <button className="btn-secondary text-sm" onClick={() => denyReservation(res)}>✗ Deny</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Room Management Board */}
        <section>
          <div className="flex flex-wrap gap-3 items-center justify-between mb-4">
            <h2 className="font-bold text-lg">🛏️ Room Management Board</h2>
            <div className="flex gap-2">
              <button className="btn-primary text-sm flex items-center gap-1" onClick={() => setShowAddRoom(true)}><Plus size={14} /> Add Room</button>
              <button className="btn-secondary text-sm flex items-center gap-1" onClick={() => setShowWalkIn(true)}><UserPlus size={14} /> Walk-In</button>
            </div>
          </div>

          {/* Filter tabs */}
          <div className="flex gap-2 flex-wrap mb-4">
            {(['all', 'available', 'occupied', 'reserved', 'cleaning', 'maintenance'] as RoomFilter[]).map(f => (
              <button key={f} onClick={() => setFilter(f)}
                className={`px-3 py-1 rounded-full text-sm font-medium border transition-colors capitalize ${filter === f ? 'border-amber-600 text-amber-600' : 'border-transparent'}`}
                style={{ background: filter === f ? 'rgba(180,140,11,0.1)' : 'var(--card)' }}>
                {f} {f === 'all' ? `(${rooms.length})` : `(${rooms.filter(r => r.status === f).length})`}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredRooms.map(room => (
              <div key={room.id} className="card p-4">
                <div className="flex justify-between items-start mb-2">
                  <div>
                    <span className="font-bold">Room {room.room_number}</span>
                    <span className="ml-2 text-xs" style={{ color: 'var(--muted)' }}>{room.category}</span>
                  </div>
                  <span className={`badge ${statusColor(room.status)}`}>{room.status}</span>
                </div>
                <div className="text-sm mb-3" style={{ color: '#b8860b' }}>{formatNaira(room.nightly_rate)}/night</div>
                <div className="flex gap-1 flex-wrap">
                  {room.status === 'occupied' && (
                    <button className="btn-secondary text-xs py-1 px-2" onClick={() => updateRoomStatus(room, 'cleaning')}>Check Out</button>
                  )}
                  {(room.status === 'cleaning' || room.status === 'maintenance' || room.status === 'reserved') && (
                    <button className="btn-secondary text-xs py-1 px-2" onClick={() => updateRoomStatus(room, 'available')}>Mark Available</button>
                  )}
                  {room.status === 'available' && (
                    <button className="btn-secondary text-xs py-1 px-2" onClick={() => updateRoomStatus(room, 'cleaning')}>Set Cleaning</button>
                  )}
                  {room.status !== 'maintenance' && (
                    <button className="btn-secondary text-xs py-1 px-2" onClick={() => updateRoomStatus(room, 'maintenance')}>Maintenance</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {showAddRoom && <AddRoomModal hotelId={hotel.id} staffName={staffName} onClose={() => { setShowAddRoom(false); load() }} />}
      {showWalkIn && <WalkInModal hotel={hotel} rooms={availableRooms} staffName={staffName} onClose={() => { setShowWalkIn(false); load() }} />}
      <Toaster position="top-right" toastOptions={{ style: { background: '#18181b', color: '#f0ede8', border: '1px solid #2a2a2e' } }} />
    </div>
  )
}
