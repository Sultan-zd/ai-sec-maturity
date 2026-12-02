import { useCallback, useSyncExternalStore } from 'react'

/** Thème choisi : « system » suit le réglage du système d'exploitation. */
export type ThemeChoice = 'system' | 'light' | 'dark'

const KEY = 'aima.theme'
const listeners = new Set<() => void>()

function read(): ThemeChoice {
  try {
    const value = localStorage.getItem(KEY)
    return value === 'light' || value === 'dark' ? value : 'system'
  } catch {
    return 'system'           // stockage indisponible (navigation privée…) : thème du système
  }
}

/** Applique le thème sur <html> (data-theme) ; à appeler avant le premier rendu pour éviter un flash. */
export function applyTheme(choice: ThemeChoice = read()) {
  const root = document.documentElement
  if (choice === 'system') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', choice)
}

function setTheme(choice: ThemeChoice) {
  try {
    if (choice === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, choice)
  } catch {
    // préférence non mémorisée, mais appliquée pour la session
  }
  applyTheme(choice)
  listeners.forEach((l) => l())
}

export function useTheme() {
  const choice = useSyncExternalStore(
    (onChange) => { listeners.add(onChange); return () => listeners.delete(onChange) },
    read,
    () => 'system' as ThemeChoice,
  )
  /** Cycle : système → clair → sombre → système */
  const cycle = useCallback(() => {
    setTheme(choice === 'system' ? 'light' : choice === 'light' ? 'dark' : 'system')
  }, [choice])
  return { choice, setTheme, cycle }
}
