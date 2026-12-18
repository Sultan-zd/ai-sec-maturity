import { motion } from 'motion/react'
import { CalendarClock, Flag, Rocket, Sparkles, Zap, type LucideIcon } from 'lucide-react'
import { useRoadmap } from '../../api/hooks'
import type { Horizon } from '../../api/types'
import { EmptyState, ErrorBox, Pill, Skeleton } from '../../components/ui'
import { criticalityLabels, effortLabels, fmt2 } from '../../lib/format'

/** Couleur et icône de chaque horizon : du plus urgent (quick wins) au plus lointain. */
const HORIZON_STYLE: Record<Horizon, { icon: LucideIcon; color: string }> = {
  QUICK_WIN: { icon: Zap, color: 'var(--status-critical)' },
  SHORT_TERM: { icon: Rocket, color: 'var(--status-serious)' },
  MEDIUM_TERM: { icon: CalendarClock, color: 'var(--series-actual)' },
  LONG_TERM: { icon: Flag, color: 'var(--accent)' },
}

/** Feuille de route : une colonne par horizon, actions triées par priorité décroissante. */
export function RoadmapTab({ assessmentId }: { assessmentId: string }) {
  const { data, isLoading, error } = useRoadmap(assessmentId)
  if (isLoading) return <div className="grid gap-4 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-80" />)}</div>
  if (error || !data) return <ErrorBox error={error} />
  if (data.totalActions === 0) {
    return <EmptyState icon={Sparkles} title="Aucune action à planifier"
      description="Tous les domaines évalués atteignent leur cible, ou aucune réponse n’est encore saisie." />
  }

  return (
    <div className="space-y-5">
      <p className="rounded-2xl border border-line bg-surface px-4 py-3 text-sm text-ink-2 shadow-[var(--shadow-soft)]">
        <strong className="text-ink">{data.totalActions} actions</strong> générées.
        Priorité = (cible − niveau) × criticité × poids du domaine × 100. Une action critique et facile est toujours un quick win.
      </p>
      <div className="grid gap-5 lg:grid-cols-4">
        {data.phases.map((phase, col) => {
          const style = HORIZON_STYLE[phase.horizon]
          return (
            <section key={phase.horizon} className="space-y-3">
              <header className="relative overflow-hidden rounded-2xl border border-line bg-surface p-4 shadow-[var(--shadow-soft)]">
                <div aria-hidden className="absolute inset-x-0 top-0 h-1" style={{ background: style.color }} />
                <div className="flex items-center gap-3">
                  <span className="inline-flex size-9 items-center justify-center rounded-xl text-white" style={{ background: style.color }}>
                    <style.icon className="size-4" aria-hidden />
                  </span>
                  <div>
                    <h2 className="font-semibold text-ink">{phase.label}</h2>
                    <p className="text-xs text-ink-3">{phase.period} · {phase.actions.length} action(s)</p>
                  </div>
                </div>
              </header>
              {phase.actions.map((a, i) => (
                <motion.article key={a.questionCode} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: col * 0.05 + Math.min(i, 10) * 0.03, duration: 0.3 }}
                  className="group space-y-2.5 rounded-2xl border border-line bg-surface p-4 text-sm shadow-[var(--shadow-soft)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-surface-3 px-1.5 py-0.5 font-mono text-xs font-semibold text-ink">{a.questionCode}</span>
                    <span className="text-xs text-ink-3">Priorité <strong className="font-display text-sm text-ink">{fmt2(a.priority)}</strong></span>
                  </div>
                  <p className="font-medium leading-snug text-ink">{a.action}</p>
                  {a.followUpActions.length > 0 && (
                    <ul className="space-y-1 border-l-2 border-line pl-3 text-xs text-ink-2">
                      {a.followUpActions.map((f) => <li key={f}>Ensuite : {f}</li>)}
                    </ul>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    <Pill>Niveau {a.currentLevel} → {a.targetLevel}</Pill>
                    <Pill tone={a.criticality === 3 ? 'critical' : 'neutral'} dot={a.criticality === 3}>{criticalityLabels[a.criticality]}</Pill>
                    <Pill>Effort {effortLabels[a.effort].toLowerCase()}</Pill>
                  </div>
                </motion.article>
              ))}
            </section>
          )
        })}
      </div>
    </div>
  )
}
