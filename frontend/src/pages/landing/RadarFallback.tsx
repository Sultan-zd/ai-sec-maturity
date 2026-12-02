import { motion } from 'motion/react'
import { DEMO_DOMAINS } from './demoData'

/** Radar SVG : affiché pendant le chargement de la scène 3D, ou à sa place si WebGL n'est pas disponible. */
export function RadarFallback() {
  const n = DEMO_DOMAINS.length
  const cx = 200, cy = 200, R = 150
  const pt = (i: number, v: number) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2
    return [cx + Math.cos(a) * (R * v) / 5, cy + Math.sin(a) * (R * v) / 5]
  }
  const poly = (key: 'value' | 'target') => DEMO_DOMAINS.map((d, i) => pt(i, d[key]).join(',')).join(' ')
  return (
    <svg viewBox="0 0 400 400" className="mx-auto h-full max-h-[420px] w-full" aria-hidden>
      {[1, 2, 3, 4, 5].map((l) => (
        <polygon key={l} points={DEMO_DOMAINS.map((_, i) => pt(i, l).join(',')).join(' ')} fill="none" stroke="var(--grid)" />
      ))}
      {DEMO_DOMAINS.map((d, i) => {
        const [x, y] = pt(i, 5.6)
        return <text key={d.code} x={x} y={y} textAnchor="middle" dominantBaseline="middle" fontSize="12" fill="var(--ink-3)" fontWeight="600">{d.code}</text>
      })}
      <polygon points={poly('target')} fill="none" stroke="var(--series-target)" strokeWidth="2" strokeDasharray="6 4" />
      <motion.polygon points={poly('value')} fill="var(--series-actual)" fillOpacity="0.2" stroke="var(--series-actual)" strokeWidth="2.5"
        initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} style={{ transformOrigin: '200px 200px' }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
    </svg>
  )
}
