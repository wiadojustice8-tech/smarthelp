/**
 * The animated 3D background (Three.js via @react-three/fiber).
 *
 * - Slow floating gold & purple shapes + glowing particles.
 * - The camera drifts gently toward the mouse (parallax).
 * - "low" quality (phones): fewer particles/shapes, lower resolution, no anti-aliasing.
 * - Reduced motion: renders one still frame and never animates.
 *
 * This file is loaded lazily (only when 3D is switched on), so it never slows the first page load.
 */
import { Canvas, useFrame } from '@react-three/fiber'
import { Float, PerformanceMonitor } from '@react-three/drei'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'

const GOLD = new THREE.Color('#d4af37')
const GOLD_LIGHT = new THREE.Color('#f3d774')
const PURPLE = new THREE.Color('#6b2fd6')
const PURPLE_LIGHT = new THREE.Color('#9b6bff')

/** Tiny seeded random generator, so the particle layout is the same on every render. */
function seededRandom(seed: number) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface SceneProps {
  low: boolean
  reducedMotion: boolean
}

export default function Scene3D({ low, reducedMotion }: SceneProps) {
  // Phones: cap resolution at 1x. Laptops: up to 1.5x (never full retina – saves battery).
  const [dpr, setDpr] = useState<number>(low ? 1 : Math.min(window.devicePixelRatio, 1.5))

  return (
    <Canvas
      dpr={dpr}
      frameloop={reducedMotion ? 'demand' : 'always'}
      camera={{ position: [0, 0, 9], fov: 55, near: 0.1, far: 60 }}
      gl={{ antialias: !low, alpha: true, powerPreference: low ? 'low-power' : 'default' }}
      style={{ pointerEvents: 'none' }}
    >
      {/* If the device struggles, drop resolution automatically. */}
      <PerformanceMonitor onDecline={() => setDpr(1)} />
      <fog attach="fog" args={['#070712', 7, 22]} />
      <ambientLight intensity={0.35} />
      <directionalLight position={[5, 4, 5]} intensity={2.2} color={GOLD_LIGHT} />
      <directionalLight position={[-6, -3, 2]} intensity={2.4} color={PURPLE_LIGHT} />

      <Rig reducedMotion={reducedMotion}>
        <Particles count={low ? 260 : 900} animate={!reducedMotion} />
        <Shapes low={low} animate={!reducedMotion} />
      </Rig>
    </Canvas>
  )
}

/** Moves the camera slightly toward the mouse and slowly turns the whole scene. */
function Rig({ children, reducedMotion }: { children: React.ReactNode; reducedMotion: boolean }) {
  const group = useRef<THREE.Group>(null)
  const pointer = useRef({ x: 0, y: 0 })

  useEffect(() => {
    // The canvas ignores clicks (so the page stays usable), so we listen on the window instead.
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.current.y = -((e.clientY / window.innerHeight) * 2 - 1)
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  useFrame((state, delta) => {
    if (reducedMotion) return
    const dt = Math.min(delta, 0.05) // avoid jumps after the tab was hidden
    const cam = state.camera
    cam.position.x = THREE.MathUtils.damp(cam.position.x, pointer.current.x * 0.9, 1.5, dt)
    cam.position.y = THREE.MathUtils.damp(cam.position.y, pointer.current.y * 0.6, 1.5, dt)
    cam.lookAt(0, 0, 0)
    if (group.current) group.current.rotation.y += dt * 0.015
  })

  return <group ref={group}>{children}</group>
}

/* ───────────────────────── Particles ───────────────────────── */

const particleVertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute float aSeed;
  attribute float aSize;
  attribute vec3 aColor;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec3 p = position;
    float t = uTime * 0.12;
    // Each particle drifts on its own slow loop.
    p.x += sin(t + aSeed * 6.2831) * 0.4;
    p.y += cos(t * 0.8 + aSeed * 12.0) * 0.5;
    p.z += sin(t * 0.6 + aSeed * 3.0) * 0.3;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uPixelRatio * (22.0 / -mv.z);
    vColor = aColor;
    vAlpha = 0.45 + 0.4 * sin(uTime * 0.5 + aSeed * 20.0); // gentle twinkle
  }
`

const particleFragment = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = pow(smoothstep(0.5, 0.0, d), 1.8); // soft round glow
    gl_FragColor = vec4(vColor, a * vAlpha);
  }
`

function Particles({ count, animate }: { count: number; animate: boolean }) {
  const material = useRef<THREE.ShaderMaterial>(null)

  const { positions, colors, seeds, sizes } = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const seeds = new Float32Array(count)
    const sizes = new Float32Array(count)
    const palette = [GOLD, GOLD_LIGHT, PURPLE, PURPLE_LIGHT]
    const random = seededRandom(2026)
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (random() - 0.5) * 26
      positions[i * 3 + 1] = (random() - 0.5) * 16
      positions[i * 3 + 2] = (random() - 0.5) * 14 - 2
      const c = palette[i % palette.length]
      colors.set([c.r, c.g, c.b], i * 3)
      seeds[i] = random()
      sizes[i] = 0.6 + random() * 1.6
    }
    return { positions, colors, seeds, sizes }
  }, [count])

  const uniforms = useMemo(
    () => ({ uTime: { value: 0 }, uPixelRatio: { value: Math.min(window.devicePixelRatio, 1.5) } }),
    [],
  )

  useFrame((_, delta) => {
    if (animate && material.current) material.current.uniforms.uTime.value += Math.min(delta, 0.05)
  })

  return (
    <points>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aColor" args={[colors, 3]} />
        <bufferAttribute attach="attributes-aSeed" args={[seeds, 1]} />
        <bufferAttribute attach="attributes-aSize" args={[sizes, 1]} />
      </bufferGeometry>
      <shaderMaterial
        ref={material}
        uniforms={uniforms}
        vertexShader={particleVertex}
        fragmentShader={particleFragment}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

/* ───────────────────────── Floating shapes ───────────────────────── */

type ShapeKind = 'ico' | 'octa' | 'torus' | 'dodeca'

interface ShapeDef {
  kind: ShapeKind
  position: [number, number, number]
  scale: number
  color: THREE.Color
  wire?: boolean
  speed: number
}

const SHAPES: ShapeDef[] = [
  { kind: 'ico', position: [-5.2, 2.4, -2], scale: 0.9, color: GOLD, speed: 0.8 },
  { kind: 'torus', position: [5.4, -1.8, -1.5], scale: 0.75, color: PURPLE, speed: 0.6 },
  { kind: 'octa', position: [4.2, 2.9, -4], scale: 0.7, color: GOLD_LIGHT, speed: 1 },
  { kind: 'dodeca', position: [-4.4, -2.8, -3], scale: 0.65, color: PURPLE_LIGHT, speed: 0.7 },
  // extra shapes on high quality only
  { kind: 'ico', position: [0.5, 3.6, -7], scale: 1.6, color: PURPLE, wire: true, speed: 0.4 },
  { kind: 'octa', position: [-1.5, -3.8, -6], scale: 1.2, color: GOLD, wire: true, speed: 0.5 },
  { kind: 'torus', position: [-7.5, 0.2, -6], scale: 0.9, color: GOLD, speed: 0.5 },
]

function Geometry({ kind }: { kind: ShapeKind }) {
  switch (kind) {
    case 'ico':
      return <icosahedronGeometry args={[1, 0]} />
    case 'octa':
      return <octahedronGeometry args={[1, 0]} />
    case 'dodeca':
      return <dodecahedronGeometry args={[1, 0]} />
    case 'torus':
      return <torusGeometry args={[0.8, 0.28, 24, 64]} />
  }
}

function Shapes({ low, animate }: { low: boolean; animate: boolean }) {
  const list = low ? SHAPES.slice(0, 4) : SHAPES
  return (
    <>
      {list.map((s, i) => (
        <Float
          key={i}
          speed={animate ? s.speed : 0}
          rotationIntensity={animate ? 0.8 : 0}
          floatIntensity={animate ? 1.2 : 0}
          floatingRange={[-0.25, 0.25]}
        >
          <mesh position={s.position} scale={s.scale} rotation={[i * 0.7, i * 0.4, 0]}>
            <Geometry kind={s.kind} />
            {s.wire ? (
              <meshBasicMaterial color={s.color} wireframe transparent opacity={0.22} />
            ) : (
              <meshStandardMaterial
                color={s.color}
                emissive={s.color}
                emissiveIntensity={0.18}
                metalness={0.85}
                roughness={0.28}
                flatShading={s.kind !== 'torus'}
              />
            )}
          </mesh>
        </Float>
      ))}
    </>
  )
}
