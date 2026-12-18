import { Suspense, lazy, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { motion } from 'motion/react'
import { ArrowLeft, Building2, CalendarDays, ChartNoAxesCombined, Download, ListChecks, RotateCcw, Route, Send, ShieldCheck } from 'lucide-react'
import { api } from '../../api/client'
import { useAnswers, useAssessment, useAssessmentAction, useReferential } from '../../api/hooks'
import { useAuth } from '../../auth/context'
import { Button, ErrorBox, LevelBadge, Pill, ProgressRing, Skeleton, Spinner, Tabs } from '../../components/ui'
import { fmtDate, sectorLabels, statusLabels } from '../../lib/format'
import { QuestionnaireTab } from './QuestionnaireTab'
import { RoadmapTab } from './RoadmapTab'

// Les graphiques (Recharts) ne sont téléchargés qu'à l'ouverture de l'onglet Résultats.
const ResultsTab = lazy(() => import('./ResultsTab').then((m) => ({ default: m.ResultsTab })))

type TabKey = 'questionnaire' | 'resultats' | 'feuille-de-route'

export function AssessmentPage() {
  const { id = '' } = useParams()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('onglet') ?? 'questionnaire') as TabKey
  const { hasRole } = useAuth()

  const summary = useAssessment(id)
  const referential = useReferential(summary.data?.referentialId)
  const answers = useAnswers(id)
  const action = useAssessmentAction(id)
  const [downloadError, setDownloadError] = useState<unknown>(null)
  const [downloading, setDownloading] = useState(false)

  if (summary.isLoading || referential.isLoading || answers.isLoading) return <PageSkeleton />
  if (summary.error || !summary.data) return <ErrorBox error={summary.error} />
  if (referential.error || !referential.data) return <ErrorBox error={referential.error} />

  const a = summary.data
  const isRespondent = hasRole('ADMIN', 'ORG_USER')
  const isAuditor = hasRole('ADMIN', 'AUDITOR')
  const canEdit = isRespondent && a.status === 'DRAFT'
  const canReview = isAuditor && a.status === 'SUBMITTED'
  const allReviewed = a.answeredCount > 0 && a.reviewedCount === a.answeredCount

  async function downloadPdf() {
    setDownloading(true)
    setDownloadError(null)
    try {
      await api.download(`/assessments/${id}/report.pdf`, 'rapport-aima.pdf')
    } catch (e) {
      setDownloadError(e)
    } finally {
      setDownloading(false)
    }
  }

  function run(kind: 'submit' | 'reopen' | 'validate', confirmation: string) {
    if (window.confirm(confirmation)) action.mutate(kind)
  }

  const reviewedPct = a.answeredCount ? (100 * a.reviewedCount) / a.answeredCount : 0

  return (
    <div className="space-y-6">
      <Link to="/evaluations" className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-2 transition hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> Toutes les évaluations
      </Link>

      {/* En-tête */}
      <motion.header initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35 }}
        className="ring-gradient relative overflow-hidden rounded-3xl border border-line bg-surface p-6 shadow-[var(--shadow-soft)] sm:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-[var(--glow-1)] blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -bottom-24 left-1/3 size-64 rounded-full bg-[var(--glow-2)] blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="min-w-0 max-w-3xl space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <Pill tone={a.status === 'VALIDATED' ? 'success' : a.status === 'SUBMITTED' ? 'info' : 'neutral'} dot>{statusLabels[a.status]}</Pill>
              <Pill>Référentiel v{a.referentialVersion}</Pill>
              {a.weightingSector && <Pill tone="brand">Profil {sectorLabels[a.weightingSector]}</Pill>}
            </div>
            <h1 className="text-2xl font-bold text-ink sm:text-3xl">{a.title}</h1>
            <p className="flex items-center gap-2 text-sm font-medium text-ink-2">
              <Building2 className="size-4 text-ink-3" aria-hidden />{a.organizationName}
            </p>
            {a.scope && <p className="max-w-3xl text-sm text-ink-3"><span className="font-medium text-ink-2">Périmètre : </span>{a.scope}</p>}
            <p className="flex items-center gap-1.5 text-xs text-ink-3">
              <CalendarDays className="size-3.5" aria-hidden />
              Créée le {fmtDate(a.createdAt)}
              {a.submittedAt && ` · soumise le ${fmtDate(a.submittedAt)}`}
              {a.validatedAt && ` · validée le ${fmtDate(a.validatedAt)}`}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={downloadPdf} loading={downloading}>
              <Download className="size-4" aria-hidden /> Rapport PDF
            </Button>
            {isRespondent && a.status === 'DRAFT' && (
              <Button loading={action.isPending} disabled={a.answeredCount < a.totalQuestions}
                title={a.answeredCount < a.totalQuestions ? 'Répondez à toutes les questions avant de soumettre' : undefined}
                onClick={() => run('submit', 'Soumettre l’évaluation ? Les réponses seront verrouillées jusqu’à une éventuelle réouverture.')}>
                <Send className="size-4" aria-hidden /> Soumettre
              </Button>
            )}
            {isRespondent && a.status === 'SUBMITTED' && (
              <Button variant="secondary" loading={action.isPending}
                onClick={() => run('reopen', 'Rouvrir l’évaluation ? Les revues déjà effectuées par l’auditeur seront annulées.')}>
                <RotateCcw className="size-4" aria-hidden /> Rouvrir
              </Button>
            )}
            {isAuditor && a.status === 'SUBMITTED' && (
              <Button loading={action.isPending} disabled={!allReviewed}
                title={!allReviewed ? 'Revoyez toutes les réponses avant de valider' : undefined}
                onClick={() => run('validate', 'Valider l’audit ? Le score audité sera figé et l’évaluation ne sera plus modifiable.')}>
                <ShieldCheck className="size-4" aria-hidden /> Valider l’audit
              </Button>
            )}
          </div>
        </div>

        <div className="relative mt-6 grid gap-4 border-t border-line pt-6 sm:grid-cols-3">
          <div className="flex items-center gap-4">
            <ProgressRing value={a.completionPercent} size={64} />
            <div>
              <div className="text-sm font-semibold text-ink">Complétion</div>
              <div className="text-xs text-ink-3">{a.answeredCount} / {a.totalQuestions} réponses</div>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <ProgressRing value={reviewedPct} size={64} color="var(--accent)" />
            <div>
              <div className="text-sm font-semibold text-ink">Revue de l’auditeur</div>
              <div className="text-xs text-ink-3">{a.status === 'DRAFT' ? 'Après soumission' : `${a.reviewedCount} / ${a.answeredCount} réponses revues`}</div>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="inline-flex size-16 items-center justify-center rounded-2xl bg-surface-3 font-display text-xl font-bold text-ink">
              {a.globalScore != null ? a.globalScore.toFixed(2).replace('.', ',') : '—'}
            </span>
            <div>
              <div className="text-sm font-semibold text-ink">Score figé</div>
              <div className="mt-1"><LevelBadge level={a.globalLevel} /></div>
            </div>
          </div>
        </div>
        {Boolean(action.error || downloadError) && <div className="relative mt-4"><ErrorBox error={action.error ?? downloadError} /></div>}
      </motion.header>

      <Tabs label="Sections de l’évaluation" active={tab} onChange={(k) => setParams({ onglet: k }, { replace: true })}
        tabs={[
          { key: 'questionnaire', label: 'Questionnaire', icon: ListChecks },
          { key: 'resultats', label: 'Résultats', icon: ChartNoAxesCombined },
          { key: 'feuille-de-route', label: 'Feuille de route', icon: Route },
        ]} />

      <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
        {tab === 'questionnaire' && (
          <QuestionnaireTab summary={a} referential={referential.data} answers={answers.data ?? []}
            canEdit={canEdit} canReview={canReview} />
        )}
        {tab === 'resultats' && (
          <Suspense fallback={<Spinner />}><ResultsTab summary={a} canEditTargets={canEdit} /></Suspense>
        )}
        {tab === 'feuille-de-route' && <RoadmapTab assessmentId={id} />}
      </motion.div>
    </div>
  )
}

function PageSkeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Chargement">
      <Skeleton className="h-5 w-48" />
      <Skeleton className="h-64 w-full rounded-3xl" />
      <Skeleton className="h-11 w-96 max-w-full" />
      <Skeleton className="h-96 w-full" />
    </div>
  )
}
