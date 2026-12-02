import { lazy } from 'react'

// Pages chargées à la demande (code splitting) : le premier écran reste léger.
export const AssessmentPage = lazy(() =>
  import('./assessment/AssessmentPage').then((m) => ({ default: m.AssessmentPage })))
export const OrganizationsPage = lazy(() => import('./AdminPages').then((m) => ({ default: m.OrganizationsPage })))
export const UsersPage = lazy(() => import('./AdminPages').then((m) => ({ default: m.UsersPage })))
export const ProgressPage = lazy(() => import('./ProgressPage').then((m) => ({ default: m.ProgressPage })))
export const LandingPage = lazy(() => import('./landing/LandingPage').then((m) => ({ default: m.LandingPage })))
export const LoginPage = lazy(() => import('./LoginPage').then((m) => ({ default: m.LoginPage })))
export const AssessmentsPage = lazy(() => import('./AssessmentsPage').then((m) => ({ default: m.AssessmentsPage })))
