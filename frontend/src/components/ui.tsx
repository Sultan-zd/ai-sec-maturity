import { useEffect, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode,
  type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { animate, motion, useInView, useReducedMotion } from 'motion/react'
import { AlertTriangle, Inbox, Loader2, type LucideIcon } from 'lucide-react'
import { ApiError } from '../api/client'
import { levelColor, levelNames } from '../lib/format'
import { buttonSizes as sizes, buttonVariants as variants, type ButtonSize as Size, type ButtonVariant as Variant } from '../lib/styles'

/** Composants d'interface partagés : même API qu'avant la refonte, plus quelques nouveaux. */

// ---------------------------------------------------------------- boutons

export function Button({ variant = 'primary', size = 'md', loading, children, className = '', disabled, ...props }:
  ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean }) {
  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200
        active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none
        ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {loading && <Loader2 className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  )
}

// ---------------------------------------------------------------- cartes et mise en page

export function Card({ title, subtitle, icon: Icon, actions, children, className = '', interactive = false }:
  { title?: ReactNode; subtitle?: ReactNode; icon?: LucideIcon; actions?: ReactNode; children: ReactNode;
    className?: string; interactive?: boolean }) {
  return (
    <section className={`rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] sm:p-6
      ${interactive ? 'transition-all duration-300 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-[var(--shadow-lift)]' : ''} ${className}`}>
      {(title || actions) && (
        <header className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            {Icon && <IconBadge icon={Icon} />}
            <div>
              {title && <h2 className="text-base font-semibold text-ink">{title}</h2>}
              {subtitle && <p className="mt-0.5 text-sm text-ink-3">{subtitle}</p>}
            </div>
          </div>
          {actions}
        </header>
      )}
      {children}
    </section>
  )
}

/** Pastille d'icône dégradée (en-têtes de cartes, fonctionnalités). */
export function IconBadge({ icon: Icon, tone = 'brand' }: { icon: LucideIcon; tone?: 'brand' | 'soft' }) {
  return (
    <span className={`inline-flex size-9 shrink-0 items-center justify-center rounded-xl ${tone === 'brand'
      ? 'bg-brand-gradient text-on-brand shadow-[var(--shadow-soft)]'
      : 'bg-[color-mix(in_oklab,var(--brand)_12%,transparent)] text-brand'}`}>
      <Icon className="size-[18px]" aria-hidden />
    </span>
  )
}

/** En-tête de page : sur-titre, titre, description et actions. */
export function PageHeader({ eyebrow, title, description, actions }:
  { eyebrow?: ReactNode; title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: 'easeOut' }}
      className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1 text-xs font-semibold uppercase tracking-[0.14em] text-brand">{eyebrow}</div>}
        <h1 className="text-2xl font-semibold text-ink sm:text-3xl">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm text-ink-2 sm:text-base">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </motion.div>
  )
}

/** Apparition douce quand l'élément entre dans l'écran. */
export function Reveal({ children, delay = 0, className = '', y = 16 }:
  { children: ReactNode; delay?: number; className?: string; y?: number }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y }} whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }} transition={{ duration: 0.5, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  )
}

// ---------------------------------------------------------------- données

/** Nombre qui s'anime de 0 à sa valeur à l'apparition (valeur finale immédiate si animations réduites). */
export function CountUp({ value, decimals = 0, suffix = '' }: { value: number; decimals?: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true })
  const reduce = useReducedMotion()
  const format = (v: number) => v.toLocaleString('fr-FR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + suffix
  const [text, setText] = useState(() => format(reduce ? value : 0))
  useEffect(() => {
    if (!inView) return
    if (reduce) { setText(format(value)); return }
    const controls = animate(0, value, { duration: 1.1, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setText(format(v)) })
    return () => controls.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, value, reduce])
  return <span ref={ref} className="tabular-nums">{text}</span>
}

/** Carte de chiffre clé. */
export function StatCard({ label, value, detail, icon: Icon, accent = false }:
  { label: string; value: ReactNode; detail?: ReactNode; icon?: LucideIcon; accent?: boolean }) {
  return (
    <div className={`relative overflow-hidden rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)] ${accent ? 'ring-gradient' : ''}`}>
      {accent && <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 size-32 rounded-full bg-[var(--glow-1)] blur-2xl" />}
      <div className="flex items-start justify-between gap-2">
        <div className="text-xs font-semibold uppercase tracking-[0.12em] text-ink-3">{label}</div>
        {Icon && <Icon className="size-4 text-ink-3" aria-hidden />}
      </div>
      <div className="mt-2 font-display text-3xl font-semibold text-ink">{value}</div>
      {detail && <div className="mt-1.5 text-xs text-ink-2">{detail}</div>}
    </div>
  )
}

/** Anneau de progression (0 à 100 %). */
export function ProgressRing({ value, size = 56, stroke = 6, label, color = 'var(--brand)' }:
  { value: number; size?: number; stroke?: number; label?: ReactNode; color?: string }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}
      role="img" aria-label={`${Math.round(v)} %`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} />
        <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - v / 100) }}
          transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }} />
      </svg>
      <span className="absolute text-xs font-semibold tabular-nums text-ink">{label ?? `${Math.round(v)}%`}</span>
    </div>
  )
}

/** Niveau de maturité : pastille de couleur + texte (la couleur n'est jamais seule porteuse de sens). */
export function LevelBadge({ level, score }: { level: number | null | undefined; score?: number | null }) {
  if (!level) return <span className="text-sm text-ink-3">Non évalué</span>
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-line bg-surface-2 px-2.5 py-1 text-xs font-medium text-ink">
      <span className="size-2 rounded-full" style={{ background: levelColor(level) }} aria-hidden />
      Niveau {level} — {levelNames[level - 1]}
      {score != null && <span className="text-ink-3">({score.toFixed(2).replace('.', ',')})</span>}
    </span>
  )
}

type Tone = 'neutral' | 'info' | 'critical' | 'success' | 'warning' | 'brand'
const toneVar: Record<Exclude<Tone, 'neutral'>, string> = {
  info: 'var(--series-actual)', critical: 'var(--status-critical)', success: 'var(--status-good)',
  warning: 'var(--status-warning)', brand: 'var(--brand)',
}

export function Pill({ children, tone = 'neutral', dot = false }: { children: ReactNode; tone?: Tone; dot?: boolean }) {
  const style = tone === 'neutral' ? undefined : {
    background: `color-mix(in oklab, ${toneVar[tone]} 12%, transparent)`,
    borderColor: `color-mix(in oklab, ${toneVar[tone]} 38%, transparent)`,
  }
  return (
    <span style={style} className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium text-ink
      ${tone === 'neutral' ? 'border-line bg-surface-2 text-ink-2' : ''}`}>
      {dot && <span className="size-1.5 rounded-full" style={{ background: tone === 'neutral' ? 'var(--ink-3)' : toneVar[tone] }} aria-hidden />}
      {children}
    </span>
  )
}

/** Barre de progression avec valeur textuelle. */
export function Progress({ value, label }: { value: number; label?: string }) {
  const v = Math.max(0, Math.min(100, value))
  return (
    <div className="space-y-1.5">
      <div className="flex justify-between text-xs text-ink-2">
        <span>{label}</span>
        <span className="tabular-nums">{Math.round(v)} %</span>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface-3" role="progressbar" aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100}>
        <motion.div className="h-full rounded-full bg-brand-gradient" initial={{ width: 0 }} animate={{ width: `${v}%` }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
      </div>
    </div>
  )
}

/** Onglets avec indicateur glissant. */
export function Tabs<K extends string>({ tabs, active, onChange, label }:
  { tabs: { key: K; label: string; icon?: LucideIcon; badge?: ReactNode }[]; active: K; onChange: (k: K) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="inline-flex max-w-full gap-1 overflow-x-auto rounded-2xl border border-line bg-surface p-1 shadow-[var(--shadow-soft)]">
      {tabs.map((t) => {
        const selected = t.key === active
        return (
          <button key={t.key} role="tab" aria-selected={selected} onClick={() => onChange(t.key)}
            className={`relative inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors
              ${selected ? 'text-on-brand' : 'text-ink-2 hover:text-ink'}`}>
            {selected && (
              <motion.span layoutId={`tab-${label}`} className="absolute inset-0 rounded-xl bg-brand-gradient shadow-[var(--shadow-soft)]"
                transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
            )}
            <span className="relative inline-flex items-center gap-2">
              {t.icon && <t.icon className="size-4" aria-hidden />}
              {t.label}
              {t.badge}
            </span>
          </button>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------- états

export function Spinner({ label = 'Chargement…' }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 p-6 text-sm text-ink-2" role="status">
      <Loader2 className="size-4 animate-spin text-brand" aria-hidden /> {label}
    </div>
  )
}

/** Squelette de chargement (blocs gris animés). */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`skeleton ${className}`} aria-hidden />
}

export function EmptyState({ icon: Icon = Inbox, title, description, action }:
  { icon?: LucideIcon; title: string; description?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-surface px-6 py-14 text-center">
      <span className="mb-4 inline-flex size-14 items-center justify-center rounded-2xl bg-[color-mix(in_oklab,var(--brand)_10%,transparent)] text-brand animate-float">
        <Icon className="size-7" aria-hidden />
      </span>
      <h3 className="text-lg font-semibold text-ink">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-ink-2">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function ErrorBox({ error }: { error: unknown }) {
  if (!error) return null
  const message = error instanceof ApiError ? error.userMessage
    : error instanceof Error ? error.message : 'Erreur inattendue'
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-[color-mix(in_oklab,var(--status-critical)_45%,transparent)]
      bg-[color-mix(in_oklab,var(--status-critical)_8%,var(--surface))] p-3.5 text-sm text-ink">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-[var(--status-critical)]" aria-hidden />
      <span>{message}</span>
    </div>
  )
}

// ---------------------------------------------------------------- formulaires

const fieldClass = `w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-3
  shadow-[inset_0_1px_2px_hsl(var(--shadow-color)/0.04)] transition
  hover:border-line-strong focus:border-brand focus:outline-none focus:ring-4 focus:ring-[color-mix(in_oklab,var(--brand)_18%,transparent)]
  disabled:opacity-60`

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-sm font-medium text-ink">{label}</span>
      {children}
      {hint && <span className="block text-xs text-ink-3">{hint}</span>}
    </label>
  )
}

export const Input = (props: InputHTMLAttributes<HTMLInputElement>) => <input {...props} className={`${fieldClass} ${props.className ?? ''}`} />
export const Textarea = (props: TextareaHTMLAttributes<HTMLTextAreaElement>) => <textarea {...props} className={`${fieldClass} ${props.className ?? ''}`} />
export const Select = (props: SelectHTMLAttributes<HTMLSelectElement>) => <select {...props} className={`${fieldClass} ${props.className ?? ''}`} />
