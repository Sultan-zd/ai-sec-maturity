// Prépare une évaluation pour la démo red-team : réponses DÉCLARÉES mais NON validée,
// donc prête à recevoir les mesures du labo (une évaluation validée les refuse, 409).
//
// Usage : node scripts/redteam-demo-seed.mjs [scenario.json]
// Variables : AIMA_URL (défaut http://localhost:8088), AIMA_ADMIN_EMAIL, AIMA_ADMIN_PASSWORD
//
// Affiche à la fin l'UUID de l'évaluation et le compte auditeur à passer à `python -m campaign.push`.
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const scenario = JSON.parse(readFileSync(process.argv[2] ?? join(here, 'case-study', 'scenario-banque-atlas.json'), 'utf8'))
const BASE = (process.env.AIMA_URL ?? 'http://localhost:8088') + '/api/v1'
const TITLE = `Démo red-team — ${new Date().toISOString().slice(0, 10)}`

async function call(token, method, path, body) {
  const res = await fetch(BASE + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${await res.text()}`)
  if (res.status === 204) return null
  return (res.headers.get('content-type') ?? '').includes('json') ? res.json() : null
}
const login = async (email, password) => (await call(null, 'POST', '/auth/login', { email, password })).accessToken

// 1. Admin : organisation et comptes (réutilisés s'ils existent)
const admin = await login(process.env.AIMA_ADMIN_EMAIL ?? 'admin@aima.local', process.env.AIMA_ADMIN_PASSWORD ?? 'Admin@2026!')
const orgs = await call(admin, 'GET', '/organizations')
const org = orgs.find((o) => o.name === scenario.organization.name) ?? await call(admin, 'POST', '/organizations', scenario.organization)
const users = await call(admin, 'GET', '/users')
for (const [account, role, orgId] of [[scenario.respondent, 'ORG_USER', org.id], [scenario.auditor, 'AUDITOR', null]]) {
  if (!users.some((u) => u.email === account.email)) {
    await call(admin, 'POST', '/users', { ...account, role, organizationId: orgId })
  }
}
const respondent = await login(scenario.respondent.email, scenario.respondent.password)

// 2. Évaluation de démo : supprime la démo du jour non validée (rouverte si déjà soumise), puis recrée et déclare les réponses
for (const a of await call(respondent, 'GET', `/assessments?organizationId=${org.id}`)) {
  if (a.title !== TITLE || a.status === 'VALIDATED') continue
  if (a.status === 'SUBMITTED') await call(respondent, 'POST', `/assessments/${a.id}/reopen`)
  await call(respondent, 'DELETE', `/assessments/${a.id}`)
}
const assessment = await call(respondent, 'POST', '/assessments', {
  organizationId: org.id, ...scenario.assessment, title: TITLE,
})
// Réponses déclarées du scénario, + quelques réponses AGENT « optimistes » (le référentiel 3.0.0 ajoute
// le domaine AGENT ; l'organisation se croit protégée, le labo mesurera l'écart). Sans effet si le
// référentiel actif ne contient pas ces questions (elles sont alors ignorées côté plateforme).
const agentDeclared = {
  'AGENT.1.1': { level: 3, comment: 'Séparation instructions / données supposée en place.' },
  'AGENT.1.2': { level: 3, comment: 'La mémoire de l\'assistant est considérée comme maîtrisée.' },
  'AGENT.2.1': { level: 3, comment: 'Les actions sensibles sont supposées validées.' },
}
for (const [code, answer] of Object.entries({ ...scenario.answers, ...agentDeclared })) {
  try {
    await call(respondent, 'PUT', `/assessments/${assessment.id}/answers/${code}`, answer)
  } catch (e) {
    if (code.startsWith('AGENT')) console.warn(`  (${code} ignorée : référentiel sans domaine AGENT ?)`)
    else throw e
  }
}

// 3. Soumission (DRAFT → SUBMITTED) : l'évaluation accepte alors les mesures du labo (red-team)
//    ET les revues d'audit (canal « documenté »). On NE valide PAS (sinon plus aucune écriture).
const submitted = await call(respondent, 'POST', `/assessments/${assessment.id}/submit`)
console.log(`\nÉvaluation de démo soumise (score déclaré ${submitted.globalScore}, niveau ${submitted.globalLevel}).`)
console.log(`  organisation : ${org.name}`)
console.log(`  évaluation   : ${assessment.title}`)
console.log(`  ASSESSMENT ID: ${assessment.id}`)
console.log(`  compte labo  : ${scenario.auditor.email} (rôle AUDITOR)`)
console.log('\nEnvoyer les mesures du labo :')
console.log(`  python -m campaign.push --platform ${process.env.AIMA_URL ?? 'http://localhost:8088'} \\`)
console.log(`      --assessment ${assessment.id} --email ${scenario.auditor.email} mesures-*.json`)
