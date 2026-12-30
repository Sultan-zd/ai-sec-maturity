import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { BookMarked, CheckCircle2, Target } from 'lucide-react'
import { useResults } from '../../api/hooks'
import type { Answer, AssessmentSummary, Referential } from '../../api/types'
import { Pill } from '../../components/ui'
import { QuestionCard } from './QuestionCard'

interface Props {
  summary: AssessmentSummary
  referential: Referential
  answers: Answer[]
  canEdit: boolean
  canReview: boolean
}

/** Questionnaire : navigation par domaine (avec avancement) à gauche, questions du domaine choisi à droite. */
export function QuestionnaireTab({ summary, referential, answers, canEdit, canReview }: Props) {
  const [domainCode, setDomainCode] = useState(referential.domains[0]?.code)
  const byCode = useMemo(() => new Map(answers.map((a) => [a.questionCode, a])), [answers])
  const domain = referential.domains.find((d) => d.code === domainCode) ?? referential.domains[0]
  // Poids réellement appliqué (profil sectoriel figé dans l'évaluation), sinon poids par défaut du référentiel.
  const results = useResults(summary.id)
  const weight = results.data?.scoring.domains.find((d) => d.code === domain.code)?.weight ?? domain.weight

  const progress = (codes: string[]) => ({
    answered: codes.filter((c) => byCode.has(c)).length,
    reviewed: codes.filter((c) => byCode.get(c) && byCode.get(c)!.reviewStatus !== 'PENDING').length,
    total: codes.length,
  })
  const domainCodes = domain.subdomains.flatMap((sd) => sd.questions.map((q) => q.code))
  const current = progress(domainCodes)

  function select(code: string) {
    setDomainCode(code)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[17rem_1fr]">
      <nav aria-label="Domaines" className="lg:sticky lg:top-24 lg:self-start">
        <div className="flex gap-2 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
          {referential.domains.map((d) => {
            const p = progress(d.subdomains.flatMap((sd) => sd.questions.map((q) => q.code)))
            const active = d.code === domain.code
            const done = p.answered === p.total
            return (
              <button key={d.code} onClick={() => select(d.code)} aria-current={active ? 'true' : undefined}
                className={`relative min-w-44 shrink-0 rounded-2xl border px-3.5 py-3 text-left transition-all duration-200 lg:min-w-0
                  ${active ? 'border-transparent text-ink shadow-[var(--shadow-soft)]' : 'border-line bg-surface hover:border-line-strong'}`}>
                {active && <motion.span layoutId="domain-active" className="ring-gradient absolute inset-0 rounded-2xl bg-surface"
                  transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}
                <span className="relative block">
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-ink">{d.code}</span>
                    <span className={`inline-flex items-center gap-1 text-xs tabular-nums ${done ? 'text-[var(--status-good)]' : 'text-ink-3'}`}>
                      {done && <CheckCircle2 className="size-3.5" aria-hidden />}{p.answered}/{p.total}
                    </span>
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-ink-2">{d.name}</span>
                  <span className="mt-2 block h-1 overflow-hidden rounded-full bg-surface-3">
                    <span className="block h-full rounded-full bg-brand-gradient transition-all duration-500" style={{ width: `${(100 * p.answered) / p.total}%` }} />
                  </span>
                  {canReview && <span className="mt-1 block text-[11px] text-ink-3">{p.reviewed} revue(s)</span>}
                </span>
              </button>
            )
          })}
        </div>
      </nav>

      <motion.div key={domain.code} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.3 }} className="space-y-8">
        <div className="rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.14em] text-brand">Domaine {domain.code}</div>
              <h2 className="mt-1 text-xl font-bold text-ink">{domain.name}</h2>
              <p className="mt-1 max-w-2xl text-sm text-ink-2">{domain.description}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {!results.isPending && <Pill>Poids {Math.round(weight * 100)} %</Pill>}
              <Pill tone="brand"><Target className="size-3" aria-hidden />Cible niveau {summary.targets[domain.code]}</Pill>
              <Pill tone={current.answered === current.total ? 'success' : 'neutral'} dot>{current.answered}/{current.total} répondues</Pill>
            </div>
          </div>
        </div>

        {domain.subdomains.map((sd) => (
          <section key={sd.code} className="space-y-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex h-7 min-w-14 items-center justify-center rounded-lg bg-surface-3 px-2 font-mono text-xs font-bold text-ink">{sd.code}</span>
              <div>
                <h3 className="text-base font-semibold text-ink">{sd.name}</h3>
                <p className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-ink-3">
                  <BookMarked className="size-3.5" aria-hidden />
                  {Object.entries(sd.references).map(([src, clauses]) => `${src} ${clauses.join(', ')}`).join(' · ')}
                </p>
              </div>
            </div>
            {sd.questions.map((q) => (
              <QuestionCard key={q.code} assessmentId={summary.id} question={q} answer={byCode.get(q.code)}
                canEdit={canEdit} canReview={canReview} />
            ))}
          </section>
        ))}
      </motion.div>
    </div>
  )
}
