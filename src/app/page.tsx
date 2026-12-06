import Link from 'next/link'
import ThemeToggle from '@/components/ThemeToggle'
import { Toaster } from 'sonner'

export default function Home() {
  return (
    <>
      <main className="min-h-screen flex flex-col items-center justify-center p-8" style={{ background: 'var(--bg)' }}>
        <div className="absolute top-4 right-4"><ThemeToggle /></div>
        <div className="text-center max-w-xl">
          <div className="text-5xl mb-4">🏨</div>
          <h1 className="text-4xl font-bold mb-2" style={{ color: '#b8860b' }}>ZizaStay</h1>
          <p className="text-lg mb-2" style={{ color: 'var(--muted)' }}>Multi-Hotel QR Reservation & Front-Desk SaaS</p>
          <p className="text-sm mb-8" style={{ color: 'var(--muted)' }}>Onboard your hotel, manage rooms, and let guests book via QR code.</p>
          <div className="flex gap-3 justify-center flex-wrap">
            <Link href="/signup" className="btn-primary">Get Started — Register Hotel</Link>
            <Link href="/login" className="btn-secondary">Sign In</Link>
          </div>
          <div className="mt-10 grid grid-cols-3 gap-4 text-sm">
            {[
              { icon: '📱', label: 'Guest QR Portal', href: '/h/demo' },
              { icon: '🖥️', label: 'Front-Desk Console', href: '/desk' },
              { icon: '📊', label: 'Owner Dashboard', href: '/dashboard' },
            ].map(item => (
              <Link key={item.href} href={item.href} className="card p-4 text-center hover:border-amber-600/50 transition-colors">
                <div className="text-2xl mb-1">{item.icon}</div>
                <div style={{ color: 'var(--muted)' }}>{item.label}</div>
              </Link>
            ))}
          </div>
        </div>
      </main>
      <Toaster position="top-right" toastOptions={{ style: { background: '#18181b', color: '#f0ede8', border: '1px solid #2a2a2e' } }} />
    </>
  )
}
