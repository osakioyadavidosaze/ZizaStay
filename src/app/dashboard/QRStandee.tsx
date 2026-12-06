'use client'
import { useEffect, useRef } from 'react'
import type { Hotel } from '@/lib/types'
import { X, Printer } from 'lucide-react'
import QRCode from 'qrcode'

export default function QRStandee({ hotel, appUrl, onClose }: { hotel: Hotel; appUrl: string; onClose: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const bookingUrl = `${appUrl}/h/${hotel.slug}`

  useEffect(() => {
    if (canvasRef.current) {
      QRCode.toCanvas(canvasRef.current, bookingUrl, {
        width: 220,
        margin: 2,
        color: { dark: '#1a1208', light: '#fffdf7' },
      })
    }
  }, [bookingUrl])

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="card p-6 w-full max-w-sm text-center">
        <div className="flex justify-between items-center mb-4 no-print">
          <h2 className="font-bold text-lg">QR Reception Standee</h2>
          <button onClick={onClose}><X size={20} /></button>
        </div>

        {/* Printable area */}
        <div id="qr-standee" className="p-6 rounded-xl" style={{ background: 'linear-gradient(160deg, #1a1208 0%, #3d2b00 100%)' }}>
          <div className="text-amber-400 text-xs font-bold tracking-widest mb-1 uppercase">Scan to Book</div>
          <h3 className="text-white text-xl font-bold mb-1">{hotel.name}</h3>
          {hotel.tagline && <p className="text-amber-300 text-xs mb-4">{hotel.tagline}</p>}
          <div className="flex justify-center mb-4">
            <canvas ref={canvasRef} className="rounded-lg" />
          </div>
          <p className="text-amber-200 text-xs mb-1">Reserve your room instantly</p>
          <p className="text-amber-400 text-xs font-mono break-all">{bookingUrl}</p>
          {hotel.whatsapp && <p className="text-amber-300 text-xs mt-2">📞 {hotel.whatsapp}</p>}
          <div className="mt-4 pt-3 border-t border-amber-900/50">
            <p className="text-amber-600 text-xs">Powered by ZizaStay</p>
          </div>
        </div>

        <button
          className="btn-primary w-full mt-4 flex items-center justify-center gap-2 no-print"
          onClick={() => window.print()}
        >
          <Printer size={16} /> Print Standee
        </button>
      </div>
    </div>
  )
}
