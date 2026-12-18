import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { AnimatePresence, motion } from 'motion/react'
import { Building2, ClipboardCheck, LogOut, Menu, TrendingUp, Users, X, type LucideIcon } from 'lucide-react'
import { useAuth } from '../auth/context'
import { roleLabels } from '../lib/format'
import { Logo, ThemeToggle } from './Brand'

interface NavItem { to: string; label: string; icon: LucideIcon; end?: boolean }

/** Gabarit de l'application connectée : en-tête collant (verre dépoli), navigation selon le rôle, transitions. */
export function Layout() {
  const { user, logout, hasRole } = useAuth()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)

  const items: NavItem[] = [
    { to: '/evaluations', label: 'Évaluations', icon: ClipboardCheck, end: true },
    { to: '/progression', label: 'Progression', icon: TrendingUp },
    ...(hasRole('ADMIN') ? [
      { to: '/organisations', label: 'Organisations', icon: Building2 },
      { to: '/utilisateurs', label: 'Utilisateurs', icon: Users },
    ] : []),
  ]
  const initials = user?.fullName.split(/\s+/).filter((w) => /^[A-Za-zÀ-ÿ]/.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase()

  return (
    <div className="bg-mesh min-h-screen">
      <header className="glass sticky top-0 z-40 border-b border-line">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4 sm:px-6">
          <Link to="/" aria-label="AIMA — accueil"><Logo /></Link>

          <nav aria-label="Navigation principale" className="hidden flex-1 items-center gap-1 md:flex">
            {items.map((item) => (
              <NavLink key={item.to} to={item.to} end={item.end}
                className={({ isActive }) => `relative rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${isActive ? 'text-ink' : 'text-ink-2 hover:text-ink'}`}>
                {({ isActive }) => (
                  <>
                    {isActive && <motion.span layoutId="nav-active" className="absolute inset-0 rounded-xl bg-surface-3"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                    <span className="relative inline-flex items-center gap-2"><item.icon className="size-4" aria-hidden />{item.label}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <ThemeToggle />
            {user && (
              <div className="hidden items-center gap-3 rounded-2xl border border-line bg-surface py-1 pl-1 pr-1.5 sm:flex">
                <span className="inline-flex size-8 items-center justify-center rounded-xl bg-brand-gradient text-xs font-bold text-on-brand">{initials}</span>
                <span className="max-w-48 leading-tight">
                  <span className="block truncate text-sm font-medium text-ink">{user.fullName}</span>
                  <span className="block truncate text-[11px] text-ink-3">
                    {roleLabels[user.role]}{user.organizationName ? ` · ${user.organizationName}` : ''}
                  </span>
                </span>
                <button onClick={logout} title="Se déconnecter" aria-label="Se déconnecter"
                  className="rounded-lg p-2 text-ink-3 transition hover:bg-surface-3 hover:text-[var(--status-critical)]">
                  <LogOut className="size-4" />
                </button>
              </div>
            )}
            <button className="inline-flex size-9 items-center justify-center rounded-xl border border-line bg-surface text-ink md:hidden"
              onClick={() => setMobileOpen((o) => !o)} aria-expanded={mobileOpen} aria-label="Menu">
              {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
            </button>
          </div>
        </div>

        <AnimatePresence>
          {mobileOpen && (
            <motion.nav aria-label="Navigation mobile" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-line md:hidden">
              <div className="space-y-1 px-4 py-3">
                {items.map((item) => (
                  <NavLink key={item.to} to={item.to} end={item.end} onClick={() => setMobileOpen(false)}
                    className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-surface-3 text-ink' : 'text-ink-2'}`}>
                    <item.icon className="size-4" aria-hidden />{item.label}
                  </NavLink>
                ))}
                {user && (
                  <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-ink-2">
                    <LogOut className="size-4" aria-hidden />Se déconnecter ({user.fullName})
                  </button>
                )}
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        {/* Animation d'entrée à chaque changement de page (pas de sortie : <Outlet/> afficherait déjà la nouvelle page) */}
        <motion.div key={location.pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: 'easeOut' }}>
          <Outlet />
        </motion.div>
      </main>

      <footer className="mx-auto max-w-7xl px-4 pb-8 pt-4 text-xs text-ink-3 sm:px-6">
        AIMA — AI Security Maturity Assessment · ISO/IEC 42001 · NIST AI RMF · OWASP LLM &amp; Agentic 2026 · EU AI Act
      </footer>
    </div>
  )
}
