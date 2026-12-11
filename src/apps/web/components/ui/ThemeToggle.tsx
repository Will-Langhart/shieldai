import { Monitor, Moon, Sun } from 'lucide-react'
import { useWarmTheme } from '../../hooks/useWarmTheme'
import { cn } from '../../utils/cn'

/** Cycles System → Light → Dark; the same control the chat sidebar uses. */
export function ThemeToggle({ className }: { className?: string }) {
  const { pref, cycle } = useWarmTheme()
  const Icon = pref === 'light' ? Sun : pref === 'dark' ? Moon : Monitor
  const label = pref === 'light' ? 'Light' : pref === 'dark' ? 'Dark' : 'System'
  return (
    <button
      type="button"
      onClick={cycle}
      title={`Theme: ${label}`}
      aria-label={`Theme: ${label}. Switch theme`}
      className={cn(
        'flex h-9 w-9 items-center justify-center rounded-lg text-shield-muted transition-colors hover:bg-shield-elevated hover:text-shield-fg',
        className
      )}
    >
      <Icon className="h-4 w-4" />
    </button>
  )
}
