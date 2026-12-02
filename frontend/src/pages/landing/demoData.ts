/**
 * Profil de démonstration affiché sur la landing page (niveaux actuels et cibles par domaine).
 * Inspiré de l'étude de cas Banque Atlas (docs/09), complété pour le domaine AGENT de la v2.
 */
export const DEMO_DOMAINS = [
  { code: 'GOV', name: 'Gouvernance', value: 2.2, target: 3 },
  { code: 'RISK', name: 'Risques', value: 2.0, target: 3 },
  { code: 'DATA', name: 'Données', value: 2.9, target: 4 },
  { code: 'DEV', name: 'Cycle de vie', value: 2.7, target: 3 },
  { code: 'LLM', name: 'Applications LLM', value: 2.0, target: 4 },
  { code: 'AGENT', name: 'Agents IA', value: 1.6, target: 3 },
  { code: 'OPS', name: 'Opérations', value: 3.0, target: 4 },
  { code: 'TRUST', name: 'IA de confiance', value: 2.0, target: 3 },
  { code: 'PEOPLE', name: 'Culture', value: 2.0, target: 3 },
] as const

/** Le navigateur sait-il afficher de la 3D (WebGL) ? */
export function supportsWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return !!(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}
