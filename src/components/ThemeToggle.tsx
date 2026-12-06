'use client'
import dynamic from 'next/dynamic'
import { Sun, Moon } from 'lucide-react'

// useTheme must come from the dynamically loaded inner provider
// We use a self-contained toggle that reads/writes the DOM directly
export default function ThemeToggle() {
  function toggle() {
    const isDark = document.documentElement.classList.toggle('dark')
    localStorage.setItem('ziza-theme', isDark ? 'dark' : 'light')
  }

  return (
    <button onClick={toggle} className="p-2 rounded-lg btn-secondary" aria-label="Toggle theme">
      <Sun size={16} className="hidden dark:block" />
      <Moon size={16} className="block dark:hidden" />
    </button>
  )
}

// Suppress hydration mismatch — render only on client
export const ThemeToggleDynamic = dynamic(() => Promise.resolve(ThemeToggle), { ssr: false })
