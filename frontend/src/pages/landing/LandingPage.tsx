import { Suspense, lazy, useState } from 'react'
import { Link } from 'react-router'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import {
  ArrowRight, BadgeCheck, Bot, ChartNoAxesCombined, ClipboardList, FileText, FlaskConical, GitCompareArrows,
  Layers, Route, ScanSearch, ShieldAlert, Sparkles, Target, type LucideIcon,
} from 'lucide-react'
import { useAuth } from '../../auth/context'
import { Logo, ThemeToggle } from '../../components/Brand'
import { CountUp, Reveal } from '../../components/ui'
import { buttonLinkClass } from '../../lib/styles'
import { DEMO_DOMAINS, supportsWebGL } from './demoData'
import { RadarFallback } from './RadarFallback'

const HeroScene = lazy(() => import('./HeroScene'))

const STANDARDS = ['ISO/IEC 42001', 'ISO/IEC 27001', 'ISO/IEC 23894', 'ISO/IEC 38507', 'NIST AI RMF', 'NIST AI 600-1',
  'OWASP LLM 2026', 'OWASP Agentic 2026', 'EU AI Act']

const STEPS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: ClipboardList, title: 'Évaluer', text: '67 questions concrètes : pour chacune, l\'organisation choisit la situation qu\'elle constate vraiment, de 1 à 5.' },
  { icon: BadgeCheck, title: 'Auditer', text: 'Un auditeur confirme ou corrige chaque réponse au vu des preuves. Chaque correction est justifiée.' },
  { icon: FlaskConical, title: 'Mesurer', text: 'Le labo red-team attaque le système (injection, fuite, outils…) et remplace le déclaratif par du mesuré.' },
  { icon: Route, title: 'Piloter', text: 'Scores, radar, écarts à la cible et feuille de route priorisée en 4 horizons, du quick win au long terme.' },
]

const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: ShieldAlert, title: 'Règle du maillon faible', text: 'Une faille critique plafonne son domaine : de bonnes notes ailleurs ne peuvent plus la masquer.' },
  { icon: ScanSearch, title: 'Déclaré, officiel, prouvé', text: 'Trois scores pour séparer ce qui est affirmé de ce qui est démontré par une preuve, un audit ou un test.' },
  { icon: Bot, title: 'Agents IA', text: 'Un domaine dédié à l\'OWASP Agentic Top 10 2026 : détournement d\'objectif, privilèges, MCP, arrêt d\'urgence.' },
  { icon: Target, title: 'Feuille de route priorisée', text: 'Priorité = écart × criticité × poids. Les actions critiques et faciles remontent en quick wins.' },
  { icon: Layers, title: 'Profils sectoriels', text: 'Banque, santé, secteur public, technologie : les poids des domaines s\'adaptent au contexte.' },
  { icon: GitCompareArrows, title: 'Progression dans le temps', text: 'Comparez deux évaluations : domaines en progrès, en recul, recommandations clôturées.' },
  { icon: FileText, title: 'Rapport PDF', text: 'Synthèse, radar vectoriel, résultats, feuille de route et annexe des preuves, prêts pour une direction.' },
  { icon: ChartNoAxesCombined, title: 'Scoring transparent', text: 'Moteur déterministe, calculs décimaux exacts, chaque résultat est vérifiable à la main.' },
]

export function LandingPage() {
  const { user } = useAuth()
  const reduce = useReducedMotion() ?? false
  const [webgl] = useState(supportsWebGL)
  const { scrollY } = useScroll()
  const heroShift = useTransform(scrollY, [0, 500], [0, reduce ? 0 : 70])
  const cta = user ? { to: '/evaluations', label: 'Ouvrir mon espace' } : { to: '/connexion', label: 'Se connecter' }

  return (
    <div className="bg-mesh min-h-screen overflow-x-hidden">
      {/* ------------------------------------------------------------ navigation */}
      <header className="glass sticky top-0 z-40 border-b border-line">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6">
          <Link to="/" aria-label="AIMA — accueil"><Logo /></Link>
          <nav aria-label="Sections" className="hidden flex-1 justify-center gap-1 text-sm font-medium text-ink-2 md:flex">
            {[['#methode', 'Méthode'], ['#fonctionnalites', 'Fonctionnalités'], ['#domaines', 'Domaines'], ['#normes', 'Normes']].map(([href, label]) => (
              <a key={href} href={href} className="rounded-xl px-3.5 py-2 transition hover:bg-surface-3 hover:text-ink">{label}</a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            <Link to={cta.to} className={buttonLinkClass('primary', 'sm')}>{cta.label}<ArrowRight className="size-3.5" aria-hidden /></Link>
          </div>
        </div>
      </header>

      {/* ------------------------------------------------------------ héro */}
      <section className="relative">
        <div aria-hidden className="bg-grid pointer-events-none absolute inset-0" />
        <div className="relative mx-auto grid max-w-7xl items-center gap-10 px-4 pb-16 pt-14 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-20">
          <div>
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
              className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-ink-2 shadow-[var(--shadow-soft)]">
              <Sparkles className="size-3.5 text-brand" aria-hidden />
              Référentiel v2.0.0 · OWASP LLM &amp; Agentic 2026
            </motion.div>
            <motion.h1 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.05 }}
              className="text-balance text-4xl font-bold leading-[1.05] text-ink sm:text-5xl lg:text-[3.6rem]">
              Mesurez la maturité de votre IA.<br />
              <span className="text-gradient">Sécurisez-la pour <span className="whitespace-nowrap">de vrai.</span></span>
            </motion.h1>
            <motion.p initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.15 }}
              className="mt-6 max-w-xl text-lg text-ink-2">
              AIMA transforme les normes ISO, NIST et OWASP en un score mesurable, vérifié par un auditeur, confronté à de vraies
              attaques — et en un plan d’action priorisé.
            </motion.p>
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.25 }}
              className="mt-8 flex flex-wrap gap-3">
              <Link to={cta.to} className={buttonLinkClass('primary', 'lg')}>{user ? 'Ouvrir mon espace' : 'Commencer une évaluation'}<ArrowRight className="size-4" aria-hidden /></Link>
              <a href="#methode" className={buttonLinkClass('secondary', 'lg')}>Découvrir la méthode</a>
            </motion.div>
            <motion.dl initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.4 }}
              className="mt-10 grid max-w-lg grid-cols-3 gap-6 border-t border-line pt-6">
              {[{ v: 67, l: 'questions' }, { v: 9, l: 'domaines' }, { v: 9, l: 'référentiels' }].map((s) => (
                <div key={s.l}>
                  <dt className="sr-only">{s.l}</dt>
                  <dd className="font-display text-3xl font-bold text-ink"><CountUp value={s.v} /></dd>
                  <dd className="text-sm text-ink-3">{s.l}</dd>
                </div>
              ))}
            </motion.dl>
          </div>

          {/* Scène 3D : radar de maturité (actuel = piliers pleins, cible = piliers en fil de fer) */}
          <motion.div style={{ y: heroShift }} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8, delay: 0.1 }} className="relative">
            <div aria-hidden className="absolute inset-6 rounded-full bg-[var(--glow-1)] blur-3xl" />
            <div className="ring-gradient relative overflow-hidden rounded-[2rem] border border-line bg-[color-mix(in_oklab,var(--surface)_70%,transparent)] shadow-[var(--shadow-lift)]">
              <div className="flex items-center justify-between border-b border-line px-5 py-3 text-xs">
                <span className="font-semibold text-ink">Profil de maturité — démonstration</span>
                <span className="flex items-center gap-3 text-ink-3">
                  <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-1.5 rounded-sm bg-actual" />Actuel</span>
                  <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-1.5 rounded-sm border border-target" />Cible</span>
                </span>
              </div>
              <div className="h-[340px] sm:h-[420px]" role="img"
                aria-label={`Radar de démonstration : ${DEMO_DOMAINS.map((d) => `${d.name} ${d.value} sur cible ${d.target}`).join(', ')}`}>
                {webgl ? (
                  <Suspense fallback={<RadarFallback />}><HeroScene reducedMotion={reduce} /></Suspense>
                ) : <RadarFallback />}
              </div>
              <div className="grid grid-cols-3 border-t border-line text-center text-xs sm:grid-cols-9">
                {DEMO_DOMAINS.map((d) => (
                  <div key={d.code} className="border-line px-1 py-2 [&:not(:last-child)]:border-r">
                    <div className="font-semibold text-ink">{d.code}</div>
                    <div className="tabular-nums text-ink-3">{d.value.toFixed(1).replace('.', ',')}</div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ------------------------------------------------------------ normes */}
      <section id="normes" className="border-y border-line bg-surface/60 py-6">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <p className="mb-4 text-center text-xs font-semibold uppercase tracking-[0.16em] text-ink-3">Fondé sur les référentiels internationaux</p>
          <div className="flex flex-wrap justify-center gap-2">
            {STANDARDS.map((s, i) => (
              <Reveal key={s} delay={i * 0.04} y={8}>
                <span className="inline-block rounded-full border border-line bg-surface px-3.5 py-1.5 text-sm font-medium text-ink-2">{s}</span>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ méthode */}
      <section id="methode" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-24 sm:px-6">
        <SectionTitle eyebrow="Méthode" title="De la déclaration à la preuve"
          text="Quatre étapes, du questionnaire au plan d'action. Chaque niveau vient de la source la plus fiable : mesuré, puis audité, puis déclaré." />
        <div className="relative mt-14 grid gap-6 md:grid-cols-4">
          <div aria-hidden className="absolute left-0 right-0 top-7 hidden h-px bg-gradient-to-r from-transparent via-[var(--border-strong)] to-transparent md:block" />
          {STEPS.map((s, i) => (
            <Reveal key={s.title} delay={i * 0.1}>
              <div className="relative">
                <span className="relative z-10 inline-flex size-14 items-center justify-center rounded-2xl border border-line bg-surface shadow-[var(--shadow-soft)]">
                  <s.icon className="size-6 text-brand" aria-hidden />
                  <span className="absolute -right-2 -top-2 inline-flex size-6 items-center justify-center rounded-full bg-brand-gradient text-xs font-bold text-on-brand">{i + 1}</span>
                </span>
                <h3 className="mt-5 text-lg font-semibold text-ink">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-2">{s.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------ fonctionnalités */}
      <section id="fonctionnalites" className="scroll-mt-20 border-y border-line bg-surface/50 py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionTitle eyebrow="Fonctionnalités" title="Tout ce qu'il faut pour piloter le risque IA"
            text="Une plateforme complète, du questionnaire guidé au rapport pour la direction générale." />
          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map((f, i) => (
              <Reveal key={f.title} delay={(i % 4) * 0.07}>
                <TiltCard>
                  <span className="inline-flex size-11 items-center justify-center rounded-xl bg-[color-mix(in_oklab,var(--brand)_12%,transparent)] text-brand transition-transform duration-300 group-hover:scale-110 group-hover:rotate-[-4deg]">
                    <f.icon className="size-5" aria-hidden />
                  </span>
                  <h3 className="mt-4 font-semibold text-ink">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-ink-2">{f.text}</p>
                </TiltCard>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ déclaré / officiel / prouvé */}
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 py-24 sm:px-6 lg:grid-cols-2">
        <Reveal>
          <SectionTitle align="left" eyebrow="Confiance" title="Ce qui est déclaré n'est pas ce qui est prouvé"
            text="Le labo red-team attaque le système et envoie ses mesures à la plateforme. L'écart entre déclaré et mesuré devient visible, chiffré, traçable." />
          <ul className="mt-8 space-y-3 text-sm text-ink-2">
            {['Mesuré par une attaque réelle > audité par un expert > déclaré par l\'organisation',
              'Une réponse sans preuve compte au niveau 1 dans le score prouvé',
              'Une organisation ne peut pas modifier les mesures qui la concernent'].map((t) => (
              <li key={t} className="flex gap-3"><BadgeCheck className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />{t}</li>
            ))}
          </ul>
        </Reveal>
        <Reveal delay={0.1}>
          <div className="ring-gradient rounded-[1.75rem] border border-line bg-surface p-6 shadow-[var(--shadow-lift)] sm:p-8">
            <div className="text-sm font-semibold text-ink">Exemple : chatbot bancaire</div>
            <div className="mt-6 space-y-5">
              {[{ l: 'Déclaré', v: 3.14, hint: 'réponses de l\'organisation', c: 'var(--ink-3)' },
                { l: 'Officiel', v: 2.5, hint: 'mesuré > audité > déclaré', c: 'var(--brand)' },
                { l: 'Prouvé', v: 2.0, hint: 'sans preuve = niveau 1', c: 'var(--accent)' }].map((r, i) => (
                <div key={r.l}>
                  <div className="mb-1.5 flex items-baseline justify-between">
                    <span className="text-sm font-medium text-ink">{r.l} <span className="text-xs font-normal text-ink-3">· {r.hint}</span></span>
                    <span className="font-display text-xl font-bold text-ink"><CountUp value={r.v} decimals={2} /></span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-surface-3">
                    <motion.div className="h-full rounded-full" style={{ background: r.c }} initial={{ width: 0 }}
                      whileInView={{ width: `${(r.v / 5) * 100}%` }} viewport={{ once: true }} transition={{ duration: 1, delay: 0.2 + i * 0.15, ease: [0.22, 1, 0.36, 1] }} />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-6 rounded-xl border border-[color-mix(in_oklab,var(--status-critical)_40%,transparent)] bg-[color-mix(in_oklab,var(--status-critical)_7%,transparent)] p-3 text-sm text-ink">
              <strong>Injection de prompt réussie :</strong> LLM.1.1 déclaré au niveau 4, mesuré au niveau 1 — écart <strong>+3</strong>.
            </div>
          </div>
        </Reveal>
      </section>

      {/* ------------------------------------------------------------ domaines */}
      <section id="domaines" className="scroll-mt-20 border-y border-line bg-surface/50 py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <SectionTitle eyebrow="Référentiel v2.0.0" title="9 domaines, 33 sous-domaines, 67 questions"
            text="De la gouvernance à la sécurité des agents autonomes : chaque domaine est relié aux normes qui le fondent." />
          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {DOMAINS.map((d, i) => (
              <Reveal key={d.code} delay={(i % 3) * 0.07}>
                <div className="group flex items-start gap-4 rounded-2xl border border-line bg-surface p-5 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[var(--shadow-lift)]">
                  <span className="inline-flex h-11 min-w-14 items-center justify-center rounded-xl bg-surface-3 font-display text-sm font-bold text-ink transition-colors group-hover:bg-brand-gradient group-hover:text-on-brand">{d.code}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-semibold text-ink">{d.name}</h3>
                      <span className="text-xs font-medium tabular-nums text-ink-3">{d.weight} %</span>
                    </div>
                    <p className="mt-1 text-sm text-ink-2">{d.text}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ appel à l'action */}
      <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6">
        <Reveal>
          <div className="bg-brand-gradient relative overflow-hidden rounded-[2rem] px-6 py-14 text-center text-on-brand shadow-[var(--shadow-lift)] sm:px-12">
            <div aria-hidden className="bg-grid pointer-events-none absolute inset-0 opacity-40" />
            <h2 className="relative text-3xl font-bold sm:text-4xl">Prêt à mesurer votre maturité IA ?</h2>
            <p className="relative mx-auto mt-3 max-w-xl text-base text-white/85">
              Lancez une évaluation, invitez un auditeur, branchez le labo red-team et obtenez votre feuille de route.
            </p>
            <Link to={cta.to} className="relative mt-8 inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 font-semibold text-[#1e1b4b] shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl">
              {cta.label}<ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-line py-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 text-sm text-ink-3 sm:px-6">
          <Logo subtitle={false} />
          <span>AI Security Maturity Assessment — projet PFS</span>
        </div>
      </footer>
    </div>
  )
}

const DOMAINS = [
  { code: 'GOV', name: 'Gouvernance & stratégie', weight: 15, text: 'Politique IA, rôles, inventaire, conformité.' },
  { code: 'RISK', name: 'Gestion des risques', weight: 13, text: 'Méthode, analyses d\'impact, traitement.' },
  { code: 'DATA', name: 'Données & vie privée', weight: 14, text: 'Qualité, protection, intégrité des données.' },
  { code: 'DEV', name: 'Cycle de vie des modèles', weight: 12, text: 'Développement sûr, chaîne d\'approvisionnement, tests.' },
  { code: 'LLM', name: 'Applications LLM', weight: 15, text: 'Injection, fuites, permissions, RAG.' },
  { code: 'AGENT', name: 'Agents IA', weight: 10, text: 'Objectifs, identités, outils MCP, arrêt d\'urgence.' },
  { code: 'OPS', name: 'Opérations & résilience', weight: 8, text: 'Accès, journalisation, continuité, incidents.' },
  { code: 'TRUST', name: 'IA de confiance', weight: 8, text: 'Transparence, biais, supervision humaine.' },
  { code: 'PEOPLE', name: 'Culture', weight: 5, text: 'Sensibilisation, shadow AI, audit interne.' },
]

function SectionTitle({ eyebrow, title, text, align = 'center' }: { eyebrow: string; title: string; text: string; align?: 'center' | 'left' }) {
  return (
    <div className={align === 'center' ? 'mx-auto max-w-2xl text-center' : 'max-w-xl'}>
      <div className="text-xs font-semibold uppercase tracking-[0.16em] text-brand">{eyebrow}</div>
      <h2 className="mt-3 text-balance text-3xl font-bold text-ink sm:text-4xl">{title}</h2>
      <p className="mt-4 text-base text-ink-2">{text}</p>
    </div>
  )
}

/** Carte qui s'incline légèrement en 3D vers la souris. */
function TiltCard({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion()
  const [tilt, setTilt] = useState({ x: 0, y: 0 })
  return (
    <div style={{ perspective: 900 }} className="h-full">
      <div
        onMouseMove={(e) => {
          if (reduce) return
          const r = e.currentTarget.getBoundingClientRect()
          setTilt({ x: ((e.clientY - r.top) / r.height - 0.5) * -8, y: ((e.clientX - r.left) / r.width - 0.5) * 8 })
        }}
        onMouseLeave={() => setTilt({ x: 0, y: 0 })}
        style={{ transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}
        className="group h-full rounded-2xl border border-line bg-surface p-6 shadow-[var(--shadow-soft)] transition-[transform,box-shadow] duration-200 ease-out hover:shadow-[var(--shadow-lift)]">
        {children}
      </div>
    </div>
  )
}
