import { useId } from 'react'
import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from '../lib/theme'

/** Logo AIMA : bouclier dégradé contenant un mini radar. */
export function LogoMark({ size = 32 }: { size?: number }) {
  const id = useId()
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
      <defs>
        <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--brand-solid)" />
          <stop offset="1" stopColor="var(--accent)" />
        </linearGradient>
      </defs>
      <path d="M16 2.5 4.5 6.8v8.4c0 7.2 4.9 12.4 11.5 14.3 6.6-1.9 11.5-7.1 11.5-14.3V6.8L16 2.5Z" fill={`url(#${id}-g)`} />
      <path d="M16 9.5 21.7 13.6 19.5 20.3h-7L10.3 13.6 16 9.5Z" fill="none" stroke="white" strokeOpacity=".55" strokeWidth="1" />
      <path d="M16 11.8 19.6 14.2 18.2 18.6h-4.4l-1.4-4.4L16 11.8Z" fill="white" fillOpacity=".92" />
    </svg>
  )
}

export function Logo({ subtitle = true }: { subtitle?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="leading-none">
        <span className="block font-display text-lg font-bold tracking-tight text-ink">AIMA</span>
        {subtitle && <span className="hidden text-[11px] font-medium text-ink-3 sm:block">AI Security Maturity</span>}
      </span>
    </span>
  )
}

const themeIcon = { system: Monitor, light: Sun, dark: Moon }
const themeLabel = { system: 'Thème du système', light: 'Thème clair', dark: 'Thème sombre' }

/** Bascule système → clair → sombre. */
export function ThemeToggle() {
  const { choice, cycle } = useTheme()
  const Icon = themeIcon[choice]
  return (
    <button onClick={cycle} title={`${themeLabel[choice]} (cliquer pour changer)`} aria-label={`${themeLabel[choice]}, changer de thème`}
      className="inline-flex size-9 items-center justify-center rounded-xl border border-line bg-surface text-ink-2 transition hover:border-line-strong hover:text-ink">
      <Icon className="size-4" aria-hidden />
    </button>
  )
}
