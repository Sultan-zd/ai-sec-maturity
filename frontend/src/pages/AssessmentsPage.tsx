import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUpRight, CheckCircle2, ClipboardList, FilePenLine, Plus, Send, TrendingUp } from 'lucide-react'
import { useAssessments, useCreateAssessment, useOrganizations } from '../api/hooks'
import type { AssessmentStatus, AssessmentSummary } from '../api/types'
import { useAuth } from '../auth/context'
import {
  Button, Card, CountUp, EmptyState, ErrorBox, Field, Input, LevelBadge, PageHeader, Pill, Progress, ProgressRing, Select,
  Skeleton, StatCard, Textarea,
} from '../components/ui'
import { fmtDate, sectorLabels, statusLabels } from '../lib/format'
import { buttonLinkClass } from '../lib/styles'

const statusTone: Record<AssessmentStatus, 'neutral' | 'info' | 'success'> = {
  DRAFT: 'neutral',
  SUBMITTED: 'info',
  VALIDATED: 'success',
}

export function AssessmentsPage() {
  const { hasRole, user } = useAuth()
  const { data, isLoading, error } = useAssessments()
  const [creating, setCreating] = useState(false)
  const count = (s: AssessmentStatus) => data?.filter((a) => a.status === s).length ?? 0

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={user?.organizationName ?? 'Espace de travail'}
        title="Évaluations"
        description={hasRole('AUDITOR') ? 'Évaluations soumises à revoir et historique des audits.'
          : 'Auto-évaluations de maturité en cybersécurité et gouvernance de l’IA.'}
        actions={<>
          {data && data.length >= 2 && (
            <Link to="/progression" className={buttonLinkClass('secondary')}><TrendingUp className="size-4" aria-hidden />Comparer</Link>
          )}
          {hasRole('ADMIN', 'ORG_USER') && !creating && (
            <Button onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden />Nouvelle évaluation</Button>
          )}
        </>}
      />

      {/* Chiffres clés */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total" icon={ClipboardList} value={<CountUp value={data?.length ?? 0} />} detail="évaluation(s)" accent />
        <StatCard label="Brouillons" icon={FilePenLine} value={<CountUp value={count('DRAFT')} />} detail="en cours de saisie" />
        <StatCard label="Soumises" icon={Send} value={<CountUp value={count('SUBMITTED')} />} detail="en attente d’audit" />
        <StatCard label="Validées" icon={CheckCircle2} value={<CountUp value={count('VALIDATED')} />} detail="score audité figé" />
      </div>

      <AnimatePresence>
        {creating && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <CreateAssessmentForm onClose={() => setCreating(false)} />
          </motion.div>
        )}
      </AnimatePresence>

      <ErrorBox error={error} />
      {isLoading && (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-56" />)}
        </div>
      )}

      {data && data.length === 0 && (
        <EmptyState title="Aucune évaluation pour le moment"
          description="Créez une première évaluation : 67 questions guidées, un score par domaine et une feuille de route priorisée."
          action={hasRole('ADMIN', 'ORG_USER') && <Button onClick={() => setCreating(true)}><Plus className="size-4" aria-hidden />Nouvelle évaluation</Button>} />
      )}

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {data?.map((a, i) => <AssessmentCard key={a.id} a={a} index={i} />)}
      </div>
    </div>
  )
}

function AssessmentCard({ a, index }: { a: AssessmentSummary; index: number }) {
  const reviewed = a.answeredCount ? (100 * a.reviewedCount) / a.answeredCount : 0
  return (
    <motion.div className="h-full" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: Math.min(index, 8) * 0.05, duration: 0.35 }}>
      <Link to={`/evaluations/${a.id}`}
        className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface p-5 shadow-[var(--shadow-soft)]
          transition-all duration-300 hover:-translate-y-1 hover:border-line-strong hover:shadow-[var(--shadow-lift)]">
        <div aria-hidden className="pointer-events-none absolute -right-16 -top-16 size-40 rounded-full bg-[var(--glow-1)] opacity-0 blur-2xl transition-opacity duration-500 group-hover:opacity-100" />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-1.5">
              <Pill tone={statusTone[a.status]} dot>{statusLabels[a.status]}</Pill>
              <Pill>v{a.referentialVersion}</Pill>
              {a.weightingSector && <Pill tone="brand">{sectorLabels[a.weightingSector]}</Pill>}
            </div>
            <h2 className="line-clamp-2 text-lg font-semibold leading-snug text-ink">{a.title}</h2>
            <p className="mt-0.5 truncate text-sm text-ink-3">{a.organizationName}</p>
          </div>
          <ProgressRing value={a.completionPercent} />
        </div>

        <div className="mt-5 space-y-3">
          <Progress value={a.completionPercent} label={`${a.answeredCount} / ${a.totalQuestions} réponses`} />
          {a.status !== 'DRAFT' && <Progress value={reviewed} label={`${a.reviewedCount} réponses revues par l’auditeur`} />}
        </div>

        <div aria-hidden className="min-h-5 flex-1" />
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
          <LevelBadge level={a.globalLevel} score={a.globalScore} />
          <span className="ml-auto inline-flex items-center gap-1 whitespace-nowrap text-xs text-ink-3">
            {fmtDate(a.updatedAt)}
            <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-brand" aria-hidden />
          </span>
        </div>
      </Link>
    </motion.div>
  )
}

function CreateAssessmentForm({ onClose }: { onClose: () => void }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const organizations = useOrganizations()
  const create = useCreateAssessment()
  const [organizationId, setOrganizationId] = useState(user?.organizationId ?? '')
  const [title, setTitle] = useState(() => `Évaluation ${new Date().getFullYear()}`)
  const [scope, setScope] = useState('')

  async function submit(event: FormEvent) {
    event.preventDefault()
    const created = await create.mutateAsync({ organizationId, title, scope: scope || undefined })
    navigate(`/evaluations/${created.id}`)
  }

  return (
    <Card title="Nouvelle évaluation" subtitle="Le référentiel actif et, s’il existe, le profil de poids du secteur seront figés dans l’évaluation." icon={Plus}>
      <form onSubmit={submit} className="grid gap-5 md:grid-cols-2">
        {user?.role === 'ADMIN' && (
          <Field label="Organisation">
            <Select required value={organizationId} onChange={(e) => setOrganizationId(e.target.value)}>
              <option value="">— Choisir —</option>
              {organizations.data?.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Titre">
          <Input required maxLength={255} value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <div className="md:col-span-2">
          <Field label="Périmètre (optionnel)" hint="Ex. : chatbot client, scoring crédit, copilote interne…">
            <Textarea rows={2} maxLength={2000} value={scope} onChange={(e) => setScope(e.target.value)} />
          </Field>
        </div>
        <div className="md:col-span-2"><ErrorBox error={create.error} /></div>
        <div className="flex gap-2 md:col-span-2">
          <Button type="submit" loading={create.isPending}>Créer et commencer</Button>
          <Button type="button" variant="ghost" onClick={onClose}>Annuler</Button>
        </div>
      </form>
    </Card>
  )
}
