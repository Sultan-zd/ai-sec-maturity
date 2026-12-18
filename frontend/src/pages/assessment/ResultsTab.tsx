import { AlertTriangle, FileCheck2, Gauge, ListChecks, Radar, Table2, Target, TrendingUp } from 'lucide-react'
import { useResults, useUpdateTargets } from '../../api/hooks'
import type { AssessmentSummary } from '../../api/types'
import { GapBars } from '../../components/charts/GapBars'
import { MaturityRadar } from '../../components/charts/MaturityRadar'
import { MeasurementsCard, ScoreRangeCard } from './EvidencePanels'
import { Card, CountUp, ErrorBox, LevelBadge, Select, Skeleton, StatCard } from '../../components/ui'
import { fmt2, levelColor, levelNames, sectorLabels } from '../../lib/format'

/** Résultats : chiffres clés, radar actuel/cible, écarts, tableau détaillé (avec réglage des cibles). */
export function ResultsTab({ summary, canEditTargets }: { summary: AssessmentSummary; canEditTargets: boolean }) {
  const { data, isLoading, error } = useResults(summary.id)
  const updateTargets = useUpdateTargets(summary.id)

  if (isLoading) return <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-32" />)}</div>
  if (error || !data) return <ErrorBox error={error} />
  const s = data.scoring
  const capped = s.domains.filter((d) => d.cappedBy)

  return (
    <div className="space-y-6">
      {/* Chiffres clés */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Sous le seuil de complétion, le score n'est qu'une estimation : on ne l'affiche pas comme un résultat */}
        {s.global && s.globalReliable ? (
          <>
            <StatCard accent icon={Gauge} label="Score global" value={<><CountUp value={s.global.value} decimals={2} /><span className="text-lg text-ink-3"> / 5</span></>} detail={<LevelBadge level={s.global.level} />} />
            <StatCard icon={TrendingUp} label="Maturité" value={<CountUp value={Math.round(s.global.percent)} suffix=" %" />} detail="0 % = niveau 1, 100 % = niveau 5" />
          </>
        ) : (
          <>
            <StatCard icon={Gauge} label="Score global" value="—"
              detail={s.global
                ? `Provisoire : ${fmt2(s.global.value)} / 5 (estimation sur ${Math.round(s.completionPercent)} % des questions)`
                : 'Répondez aux questions pour obtenir un score'} />
            <StatCard icon={TrendingUp} label="Maturité" value="—"
              detail={`Disponible à partir de ${Math.round(s.minCompletionPercent)} % de complétion`} />
          </>
        )}
        <StatCard icon={ListChecks} label="Complétion" value={<CountUp value={Math.round(s.completionPercent)} suffix=" %" />}
          detail={`${s.answered} évaluées · ${s.notApplicable} non applicables · ${s.total} au total`} />
        <StatCard icon={FileCheck2} label="Indice de confiance" value={<CountUp value={Math.round(data.evidenceRatePercent)} suffix=" %" />} detail="Réponses appuyées par une preuve" />
      </div>

      {capped.length > 0 && (
        <div role="alert" className="flex items-start gap-3 rounded-2xl border border-[color-mix(in_oklab,var(--status-critical)_45%,transparent)] bg-[color-mix(in_oklab,var(--status-critical)_7%,var(--surface))] p-4 text-sm text-ink">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl bg-[var(--status-critical)] text-white"><AlertTriangle className="size-4" aria-hidden /></span>
          <span>
            <strong>Maillon faible :</strong>{' '}
            {capped.map((d) => `${d.code} est plafonné à ${fmt2(d.cap)} par la question critique ${d.cappedBy} (score brut ${fmt2(d.rawScore)})`).join(' ; ')}.
          </span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Profil de maturité" subtitle="Niveau actuel et niveau cible par domaine" icon={Radar}><MaturityRadar domains={s.domains} /></Card>
        <Card title="Écart à la cible" subtitle="En niveaux, du plus grand au plus petit" icon={Target}><GapBars domains={s.domains} /></Card>
      </div>

      <ScoreRangeCard comparison={data.comparison} domains={s.domains} />
      <MeasurementsCard assessmentId={summary.id} />

      <Card title="Détail par domaine" subtitle="Sous-domaines, poids, niveaux et cibles" icon={Table2}>
        <p className="mb-2 text-xs text-ink-3">
          {summary.weightingSector
            ? `Poids des domaines : profil sectoriel « ${sectorLabels[summary.weightingSector]} » du référentiel v${summary.referentialVersion}.`
            : `Poids des domaines : valeurs par défaut du référentiel v${summary.referentialVersion}.`}
        </p>
        <ErrorBox error={updateTargets.error} />
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-ink-3">
                <th className="px-2 py-2">Domaine</th><th className="px-2 py-2">Poids</th><th className="px-2 py-2">Score</th>
                <th className="px-2 py-2">Niveau</th><th className="px-2 py-2">Cible</th><th className="px-2 py-2">Écart</th>
              </tr>
            </thead>
            <tbody>
              {s.domains.map((d) => (
                <tr key={d.code} className="border-b border-line align-top last:border-0">
                  <td className="px-2 py-2">
                    <div className="font-medium text-ink">{d.code} — {d.name}</div>
                    {d.subdomains.map((sd) => (
                      <div key={sd.code} className="text-xs text-ink-3">
                        {sd.code} {sd.name} : {sd.score ? fmt2(sd.score.value) : 'non évalué'} ({sd.answered}/{sd.total})
                      </div>
                    ))}
                  </td>
                  <td className="px-2 py-2 text-ink-2">{Math.round(d.weight * 100)} %</td>
                  <td className="px-2 py-2 text-ink">
                    {fmt2(d.score?.value)}
                    {d.cappedBy && <div className="text-xs text-[var(--status-critical)]">plafonné (brut {fmt2(d.rawScore)})</div>}
                  </td>
                  <td className="px-2 py-2">
                    {d.score ? (
                      <span className="inline-flex items-center gap-1.5 text-ink">
                        <span className="size-2.5 rounded-full" style={{ background: levelColor(d.score.level) }} aria-hidden />
                        {d.score.level} · {levelNames[d.score.level - 1]}
                      </span>
                    ) : <span className="text-ink-3">N/A</span>}
                  </td>
                  <td className="px-2 py-2">
                    {canEditTargets ? (
                      <Select aria-label={`Cible ${d.code}`} className="w-20 py-1" value={d.targetLevel}
                        disabled={updateTargets.isPending}
                        onChange={(e) => updateTargets.mutate({ [d.code]: Number(e.target.value) })}>
                        {[1, 2, 3, 4, 5].map((l) => <option key={l} value={l}>{l}</option>)}
                      </Select>
                    ) : <span className="text-ink">{d.targetLevel}</span>}
                  </td>
                  <td className={`px-2 py-2 font-medium ${d.gap ? 'text-[var(--status-critical)]' : 'text-ink-2'}`}>{fmt2(d.gap)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}

