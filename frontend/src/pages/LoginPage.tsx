import { useState, type FormEvent } from 'react'
import { Link, Navigate } from 'react-router'
import { motion } from 'motion/react'
import { ArrowLeft, BadgeCheck, Eye, EyeOff, FlaskConical, Lock, Mail, Route } from 'lucide-react'
import { useAuth } from '../auth/context'
import { Logo, ThemeToggle } from '../components/Brand'
import { Button, ErrorBox, Field, Input } from '../components/ui'
import { RadarFallback } from './landing/RadarFallback'

const POINTS = [
  { icon: BadgeCheck, text: 'Auto-évaluation guidée, puis revue par un auditeur' },
  { icon: FlaskConical, text: 'Niveaux mesurés par le labo red-team' },
  { icon: Route, text: 'Feuille de route priorisée et rapport PDF' },
]

export function LoginPage() {
  const { user, login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [pending, setPending] = useState(false)

  if (user) return <Navigate to="/evaluations" replace />

  async function submit(event: FormEvent) {
    event.preventDefault()
    setPending(true)
    setError(null)
    try {
      await login(email.trim(), password)
    } catch (e) {
      setError(e)
    } finally {
      setPending(false)
    }
  }

  return (
    <div className="grid min-h-screen bg-surface-2 lg:grid-cols-2">
      {/* Panneau de marque */}
      <aside className="bg-brand-gradient relative hidden overflow-hidden p-12 text-on-brand lg:flex lg:flex-col">
        <div aria-hidden className="bg-grid pointer-events-none absolute inset-0 opacity-40" />
        <div aria-hidden className="absolute -bottom-24 -right-24 size-96 rounded-full bg-white/10 blur-3xl" />
        <Link to="/" className="relative inline-flex w-fit items-center gap-2 rounded-xl bg-white/10 px-3 py-2 text-sm font-medium backdrop-blur hover:bg-white/15">
          <ArrowLeft className="size-4" aria-hidden />Accueil
        </Link>
        <div className="relative my-auto">
          <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8 }}
            className="mx-auto mb-10 w-72 rounded-3xl bg-surface/95 p-3 shadow-2xl animate-float">
            <RadarFallback />
          </motion.div>
          <h2 className="text-3xl font-bold leading-tight">La maturité de votre IA,<br />mesurée et prouvée.</h2>
          <ul className="mt-8 space-y-4">
            {POINTS.map((p, i) => (
              <motion.li key={p.text} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.1 }}
                className="flex items-center gap-3 text-white/90">
                <span className="inline-flex size-8 items-center justify-center rounded-lg bg-white/15"><p.icon className="size-4" aria-hidden /></span>
                {p.text}
              </motion.li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/70">ISO/IEC 42001 · NIST AI RMF · OWASP LLM &amp; Agentic 2026 · EU AI Act</p>
      </aside>

      {/* Formulaire */}
      <main className="relative flex flex-col px-4 py-6 sm:px-10">
        <div className="flex items-center justify-between">
          <Link to="/" aria-label="AIMA — accueil"><Logo /></Link>
          <ThemeToggle />
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }} className="w-full max-w-sm">
            <h1 className="text-3xl font-bold text-ink">Connexion</h1>
            <p className="mt-2 text-sm text-ink-2">Accédez à vos évaluations de maturité en cybersécurité et gouvernance de l’IA.</p>

            <form onSubmit={submit} className="mt-8 space-y-5">
              <Field label="Adresse e-mail">
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
                  <Input type="email" autoComplete="username" required value={email} className="pl-10"
                    placeholder="nom@entreprise.ma" onChange={(e) => setEmail(e.target.value)} autoFocus />
                </div>
              </Field>
              <Field label="Mot de passe">
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
                  <Input type={showPassword ? 'text' : 'password'} autoComplete="current-password" required value={password}
                    className="pl-10 pr-11" onChange={(e) => setPassword(e.target.value)} />
                  <button type="button" onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-ink-3 hover:bg-surface-3 hover:text-ink">
                    {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                </div>
              </Field>
              <ErrorBox error={error} />
              <Button type="submit" size="lg" loading={pending} className="w-full">Se connecter</Button>
            </form>
            <p className="mt-8 text-center text-xs text-ink-3">
              Les comptes sont créés par l’administrateur de la plateforme.
            </p>
          </motion.div>
        </div>
      </main>
    </div>
  )
}
