import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useChartColors } from '../../components/charts/useChartColors'
import { DEMO_DOMAINS } from './demoData'

/*
 * Radar de maturité en 3D (landing page).
 * Chaque domaine est un pilier disposé en cercle : hauteur = niveau actuel (plein, lumineux),
 * pilier « fantôme » en fil de fer = niveau cible. Le polygone relie le sommet des piliers.
 * Chargé à la demande (code splitting) : three.js n'est téléchargé que sur la landing page.
 */

const RADIUS = 2.25
const UNIT = 0.5            // hauteur d'un niveau de maturité
const N = DEMO_DOMAINS.length

/** Générateur pseudo-aléatoire à graine fixe (mulberry32) : rendu pur et identique à chaque affichage. */
function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const angleOf = (i: number) => (i / N) * Math.PI * 2 - Math.PI / 2
const posOf = (i: number, r = RADIUS) => [Math.cos(angleOf(i)) * r, Math.sin(angleOf(i)) * r] as const

function polygonLine(radius: number, y: number, color: string, opacity: number) {
  const pts = Array.from({ length: N }, (_, i) => {
    const [x, z] = posOf(i, radius)
    return new THREE.Vector3(x, y, z)
  })
  const geometry = new THREE.BufferGeometry().setFromPoints(pts)
  return new THREE.LineLoop(geometry, new THREE.LineBasicMaterial({ color, transparent: true, opacity }))
}

/** Socle : 5 anneaux (niveaux 1 à 5) et les axes des domaines. */
function Base({ grid, brand }: { grid: string; brand: string }) {
  const objects = useMemo(() => {
    const list: THREE.Object3D[] = []
    for (let level = 1; level <= 5; level++) list.push(polygonLine((RADIUS * level) / 5 + 0.35, 0, level === 5 ? brand : grid, level === 5 ? 0.55 : 0.9))
    for (let i = 0; i < N; i++) {
      const [x, z] = posOf(i, RADIUS + 0.35)
      const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(x, 0, z)])
      list.push(new THREE.Line(g, new THREE.LineBasicMaterial({ color: grid, transparent: true, opacity: 0.8 })))
    }
    return list
  }, [grid, brand])
  useEffect(() => () => objects.forEach((o) => {
    const line = o as THREE.Line
    line.geometry.dispose(); (line.material as THREE.Material).dispose()
  }), [objects])
  return <group>{objects.map((o, i) => <primitive key={i} object={o} />)}</group>
}

/** Un domaine : pilier actuel (croît à l'apparition) + pilier cible en fil de fer. */
function Pillar({ index, value, target, actual, targetColor, animate }:
  { index: number; value: number; target: number; actual: string; targetColor: string; animate: boolean }) {
  const ref = useRef<THREE.Mesh>(null)
  const [x, z] = posOf(index)
  const height = value * UNIT
  useFrame((_, delta) => {
    if (!ref.current) return
    const current = ref.current.scale.y
    const next = animate ? THREE.MathUtils.damp(current, 1, 3, delta) : 1
    ref.current.scale.y = next
    ref.current.position.y = (height * next) / 2
  })
  return (
    <group position={[x, 0, z]}>
      <mesh ref={ref} scale={[1, animate ? 0.001 : 1, 1]} position={[0, animate ? 0 : height / 2, 0]}>
        <cylinderGeometry args={[0.17, 0.2, height, 24]} />
        <meshStandardMaterial color={actual} emissive={actual} emissiveIntensity={0.55} roughness={0.25} metalness={0.3} />
      </mesh>
      <mesh position={[0, (target * UNIT) / 2, 0]}>
        <cylinderGeometry args={[0.27, 0.27, target * UNIT, 8, 1, true]} />
        <meshBasicMaterial color={targetColor} wireframe transparent opacity={0.4} />
      </mesh>
    </group>
  )
}

/** Polygone du radar reliant le sommet des piliers. */
function TopPolygon({ color }: { color: string }) {
  const objects = useMemo(() => {
    const pts = DEMO_DOMAINS.map((d, i) => {
      const [x, z] = posOf(i)
      return new THREE.Vector3(x, d.value * UNIT, z)
    })
    const loop = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 }))
    // Surface translucide : éventail de triangles depuis le centre, à mi-hauteur moyenne
    const center = new THREE.Vector3(0, pts.reduce((s, p) => s + p.y, 0) / N, 0)
    const vertices: number[] = []
    for (let i = 0; i < N; i++) {
      const a = pts[i], b = pts[(i + 1) % N]
      vertices.push(center.x, center.y, center.z, a.x, a.y, a.z, b.x, b.y, b.z)
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
    const fill = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false }))
    return [loop, fill]
  }, [color])
  return <group>{objects.map((o, i) => <primitive key={i} object={o} />)}</group>
}

/** Particules flottantes autour de la scène. */
function Particles({ color, count = 260 }: { color: string; count?: number }) {
  const ref = useRef<THREE.Points>(null)
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3)
    const random = seeded(42)
    for (let i = 0; i < count; i++) {
      const r = 3 + random() * 3.5
      const theta = random() * Math.PI * 2
      const phi = Math.acos(2 * random() - 1)
      arr.set([r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi) * 0.6 + 1, r * Math.sin(phi) * Math.sin(theta)], i * 3)
    }
    return arr
  }, [count])
  useFrame((_, delta) => { if (ref.current) ref.current.rotation.y -= delta * 0.03 })
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color={color} size={0.035} transparent opacity={0.75} sizeAttenuation depthWrite={false} />
    </points>
  )
}

/** Rotation lente + inclinaison qui suit la souris. */
function Rig({ children, animate }: { children: React.ReactNode; animate: boolean }) {
  const ref = useRef<THREE.Group>(null)
  useFrame((state, delta) => {
    const g = ref.current
    if (!g) return
    if (animate) g.rotation.y += delta * 0.12
    const tx = animate ? state.pointer.y * 0.12 : 0
    const tz = animate ? -state.pointer.x * 0.08 : 0
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, tx, 3, delta)
    g.rotation.z = THREE.MathUtils.damp(g.rotation.z, tz, 3, delta)
  })
  return <group ref={ref}>{children}</group>
}

export default function HeroScene({ reducedMotion }: { reducedMotion: boolean }) {
  const c = useChartColors()
  const animate = !reducedMotion
  return (
    <Canvas camera={{ position: [0, 4.2, 6.4], fov: 42 }} dpr={[1, 2]} gl={{ antialias: true, alpha: true }}
      frameloop={animate ? 'always' : 'demand'} aria-hidden onCreated={({ camera }) => camera.lookAt(0, 0.9, 0)}>
      <ambientLight intensity={0.55} />
      <directionalLight position={[4, 8, 5]} intensity={1.1} />
      <pointLight position={[0, 3, 0]} intensity={14} distance={9} color={c.accent} />
      <Rig animate={animate}>
        <Base grid={c.grid} brand={c.brand} />
        {DEMO_DOMAINS.map((d, i) => (
          <Pillar key={d.code} index={i} value={d.value} target={d.target} actual={c.actual} targetColor={c.target} animate={animate} />
        ))}
        <TopPolygon color={c.accent} />
      </Rig>
      <Particles color={c.brand} />
    </Canvas>
  )
}
