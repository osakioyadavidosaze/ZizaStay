export function genRefCode(): string {
  return `RES-${globalThis.crypto.randomUUID().slice(0, 8).toUpperCase()}`
}

export function formatNaira(amount: number): string {
  return new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', minimumFractionDigits: 0 }).format(amount)
}

export function statusColor(status: string): string {
  const map: Record<string, string> = {
    available:   'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
    occupied:    'bg-red-500/20 text-red-400 border-red-500/30',
    reserved:    'bg-amber-500/20 text-amber-400 border-amber-500/30',
    cleaning:    'bg-blue-500/20 text-blue-400 border-blue-500/30',
    maintenance: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
    pending:     'bg-amber-500/20 text-amber-400 border-amber-500/30',
    approved:    'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
    checked_in:  'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
    checked_out: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
    denied:      'bg-red-500/20 text-red-400 border-red-500/30',
  }
  return map[status] ?? 'bg-gray-500/20 text-gray-400'
}
