/** Styles partagés (boutons et liens présentés comme des boutons). */

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost'
export type ButtonSize = 'sm' | 'md' | 'lg'

export const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-brand-gradient text-on-brand shadow-[var(--shadow-soft)] hover:shadow-[var(--shadow-lift)] hover:brightness-110',
  secondary: 'border border-line bg-surface text-ink shadow-[var(--shadow-soft)] hover:border-line-strong hover:bg-surface-2',
  danger: 'bg-[var(--status-critical)] text-white hover:brightness-110',
  ghost: 'text-ink-2 hover:bg-surface-3 hover:text-ink',
}
export const buttonSizes: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs',
  md: 'px-4 py-2 text-sm',
  lg: 'px-5 py-3 text-base',
}

/** Classes d'un lien présenté comme un bouton (react-router <Link>). */
export const buttonLinkClass = (variant: ButtonVariant = 'primary', size: ButtonSize = 'md') =>
  `inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-all duration-200 active:scale-[0.98] ${buttonVariants[variant]} ${buttonSizes[size]}`
