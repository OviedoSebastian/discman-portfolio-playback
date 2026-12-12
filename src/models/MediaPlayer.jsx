import React, { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three/webgpu'
import { extend } from '@react-three/fiber'
import { useGLTF, useAnimations } from '@react-three/drei'
import {
  color,
  cos,
  float,
  floor,
  fract,
  mix,
  sin,
  step,
  texture as tslTexture,
  time,
  uniform,
  uv,
  vec2,
} from 'three/tsl'

if (typeof window !== 'undefined') {
  extend(THREE)
}

const MediaPlayer = ({
  track = { n: '01', name: 'Hero', song: 'HOME - Resonance', dur: '0:38' },
  totalTracks = 6,
  playing = false,
  progress = 0,
  timeLabel,
  onPlay,
  onPause,
  onNext,
  onPrev,
  debug = false,
  ...props
}) => {
  const group = useRef()
  const { nodes, materials, animations } = useGLTF(`${import.meta.env.BASE_URL}sansa_clip/scene.gltf`)
  useAnimations(animations, group)

  // Textura de alta resolución con filtrado suave para tipografía nítida
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 768
    c.height = 414
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    return { canvas: c, texture: tex }
  }, [])

  // Uniform reactivo para animar el ecualizador en GPU
  const uPlaying = useMemo(() => uniform(playing ? 1 : 0), [])

  useEffect(() => {
    uPlaying.value = playing ? 1 : 0
  }, [playing, uPlaying])

  useEffect(() => {
    return () => {
      texture.dispose()
      document.body.style.cursor = 'auto'
    }
  }, [texture])

  // Dibuja la UI de texto y barra de progreso cuando cambian los datos del track
  useEffect(() => {
    const ctx = canvas.getContext('2d')
    const w = canvas.width
    const h = canvas.height

    // Negro OLED profundo para máximo contraste
    ctx.fillStyle = '#090b10'
    ctx.fillRect(0, 0, w, h)

    const ink = '#e0e7ff'
    ctx.fillStyle = ink
    ctx.strokeStyle = ink

    // --- BARRA SUPERIOR: Batería, Track X/Y y bucle ---
    ctx.lineWidth = 4
    ctx.strokeRect(42, 30, 66, 30)
    ctx.fillRect(108, 38, 8, 14)
    ctx.fillRect(50, 38, 40, 14)

    ctx.font = 'bold 30px monospace'
    ctx.textAlign = 'center'
    const totalStr = String(totalTracks).padStart(2, '0')
    ctx.fillText(`${track.n} / ${totalStr}`, w / 2, 55)

    ctx.textAlign = 'right'
    ctx.fillText('↻', w - 42, 56)

    // --- CENTRO: Sección activa y canción ---
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ffffff'
    ctx.font = 'bold 52px monospace'
    ctx.fillText(track.name.toUpperCase(), w / 2, 144)

    ctx.font = 'bold 27px monospace'
    ctx.fillStyle = '#93c5fd'
    ctx.fillText((track.song || 'SEBASTIAN OVIEDO').toUpperCase(), w / 2, 194)

    ctx.font = '22px monospace'
    ctx.fillStyle = '#64748b'
    ctx.fillText('PORTFOLIO 3D', w / 2, 228)

    // --- BARRA INFERIOR: Estado Play/Pause, progreso real y reloj ---
    ctx.fillStyle = ink
    ctx.textAlign = 'left'
    ctx.font = 'bold 30px monospace'
    ctx.fillText(playing ? '▶' : '❚❚', 42, 372)

    const barX = 94
    const barY = 349
    const barW = 460
    const barH = 24
    ctx.lineWidth = 3.5
    ctx.strokeRect(barX, barY, barW, barH)

    const clampedProgress = Math.min(1, Math.max(0, progress))
    ctx.fillRect(barX + 5, barY + 5, (barW - 10) * clampedProgress, barH - 10)

    ctx.textAlign = 'right'
    ctx.fillText(timeLabel || track.dur, w - 42, 372)

    texture.needsUpdate = true
  }, [canvas, texture, track, totalTracks, playing, progress, timeLabel])

  // Shader TSL: Texto nítido + ecualizador procedural + micro-matriz física OLED
  const screenColorNode = useMemo(() => {
    // 1. Muestreo directo y legible de la UI
    const uiColor = tslTexture(texture, uv()).rgb

    // 2. Ecualizador de 16 barras en GPU (zona entre "PORTFOLIO 3D" y la barra inferior)
    const eqMinX = float(0.14)
    const eqMaxX = float(0.86)
    const eqMinY = float(0.22)
    const eqMaxY = float(0.39)

    const inEqX = step(eqMinX, uv().x).mul(step(uv().x, eqMaxX))
    const inEqY = step(eqMinY, uv().y).mul(step(uv().y, eqMaxY))
    const inEqZone = inEqX.mul(inEqY)

    const eqU = uv().x.sub(eqMinX).div(eqMaxX.sub(eqMinX)).clamp(0.0, 0.999)
    const eqV = uv().y.sub(eqMinY).div(eqMaxY.sub(eqMinY)).clamp(0.0, 1.0)

    const numBars = float(16)
    const barScaled = eqU.mul(numBars)
    const barId = floor(barScaled)
    const barLocalX = fract(barScaled)
    const barColumnMask = step(0.16, barLocalX).mul(step(barLocalX, 0.84))

    // Ondas armónicas en tiempo real con sin(time)
    const waveA = sin(time.mul(6.5).add(barId.mul(1.7))).mul(0.5).add(0.5)
    const waveB = cos(time.mul(4.1).sub(barId.mul(2.4))).mul(0.5).add(0.5)
    const activeHeight = waveA.mul(0.6).add(waveB.mul(0.4)).mul(0.82).add(0.18)

    // En pausa muestra 2 bloques LED de reposo; al reproducir anima todas las barras
    const barHeight = mix(float(0.22), activeHeight, uPlaying)
    const stepsCount = float(6)
    const quantizedHeight = floor(barHeight.mul(stepsCount)).add(1.0).div(stepsCount)

    // Separación horizontal entre los segmentos LED de cada barra
    const segmentLocalY = fract(eqV.mul(stepsCount))
    const segmentGap = step(0.18, segmentLocalY)

    const barMask = step(eqV, quantizedHeight).mul(barColumnMask).mul(segmentGap).mul(inEqZone)
    const eqColor = mix(color('#38bdf8'), color('#34d399'), eqV)
    const screenWithEq = mix(uiColor, eqColor, barMask)

    // 3. Rejilla física OLED de alta densidad (256x138) que da textura sin cortar las letras
    const oledGrid = fract(uv().mul(vec2(256, 138)))
    const cellMask = step(0.14, oledGrid.x).mul(step(0.14, oledGrid.y))
    const gridShade = mix(float(0.8), float(1.04), cellMask)

    // Línea de escaneo sutil
    const scanline = sin(uv().y.mul(360.0).sub(time.mul(3.5))).mul(0.025).add(0.975)

    return screenWithEq.mul(gridShade).mul(scanline)
  }, [texture, uPlaying])

  const handlePointerOver = (e) => {
    e.stopPropagation()
    document.body.style.cursor = 'pointer'
  }

  const handlePointerOut = () => {
    document.body.style.cursor = 'auto'
  }

  const handleClick = (e, callback) => {
    e.stopPropagation()
    if (callback) callback()
  }

  return (
    <group ref={group} {...props} dispose={null}>
      <group name="Sketchfab_Scene">
        <group name="Sketchfab_model" rotation={[-Math.PI / 2, 0, 0]} scale={0.082}>
          <group name="Mp3_lowfbx" rotation={[Math.PI / 2, 0, 0]}>
            <group name="Object_2">
              <group name="RootNode">
                <group
                  name="Case_low"
                  position={[0.001, 0.861, 0.059]}
                  rotation={[0, -0.014, 0]}
                  scale={0.394}>
                  <mesh
                    name="Case_low_Case_low_0"
                    castShadow
                    receiveShadow
                    geometry={nodes.Case_low_Case_low_0.geometry}
                    material={materials.Case_low}
                  />
                </group>

                <group
                  name="Parts_low"
                  position={[0.001, 0.861, 0.059]}
                  rotation={[0, -0.014, 0]}
                  scale={0.394}>
                  <mesh
                    name="Parts_low_Parts_low_0"
                    castShadow
                    receiveShadow
                    geometry={nodes.Parts_low_Parts_low_0.geometry}
                    material={materials.Parts_low}
                  />

                  {/* BOTÓN PLAY (Arriba) */}
                  <mesh
                    position={[0, 0.15, 0.72]}
                    onClick={(e) => handleClick(e, onPlay)}
                    onPointerOver={handlePointerOver}
                    onPointerOut={handlePointerOut}>
                    <boxGeometry args={[0.65, 0.55, 0.25]} />
                    <meshBasicMaterial color="lime" transparent opacity={debug ? 0.5 : 0} depthWrite={false} />
                  </mesh>

                  {/* BOTÓN PAUSE (Abajo) */}
                  <mesh
                    position={[0, -1.45, 0.72]}
                    onClick={(e) => handleClick(e, onPause)}
                    onPointerOver={handlePointerOver}
                    onPointerOut={handlePointerOut}>
                    <boxGeometry args={[0.65, 0.55, 0.25]} />
                    <meshBasicMaterial color="red" transparent opacity={debug ? 0.5 : 0} depthWrite={false} />
                  </mesh>

                  {/* BOTÓN ANTERIOR (Izquierda) */}
                  <mesh
                    position={[-0.8, -0.65, 0.72]}
                    onClick={(e) => handleClick(e, onPrev)}
                    onPointerOver={handlePointerOver}
                    onPointerOut={handlePointerOut}>
                    <boxGeometry args={[0.55, 0.65, 0.25]} />
                    <meshBasicMaterial color="cyan" transparent opacity={debug ? 0.5 : 0} depthWrite={false} />
                  </mesh>

                  {/* BOTÓN SIGUIENTE (Derecha) */}
                  <mesh
                    position={[0.8, -0.65, 0.72]}
                    onClick={(e) => handleClick(e, onNext)}
                    onPointerOver={handlePointerOver}
                    onPointerOut={handlePointerOut}>
                    <boxGeometry args={[0.55, 0.65, 0.25]} />
                    <meshBasicMaterial color="yellow" transparent opacity={debug ? 0.5 : 0} depthWrite={false} />
                  </mesh>
                </group>

                <group
                  name="Parts_b_low"
                  position={[0.001, 0.861, 0.059]}
                  rotation={[0, -0.014, 0]}
                  scale={0.394}>
                  <mesh
                    name="Parts_b_low_Parts_b_low_0"
                    castShadow
                    receiveShadow
                    geometry={nodes.Parts_b_low_Parts_b_low_0.geometry}
                    material={materials.Parts_b_low}
                  />

                  {/* PANTALLA OLED CON MATRIZ DE PÍXELES TSL */}
                  <mesh position={[0, 1.43, 0.53]}>
                    <planeGeometry args={[2.12, 1.15]} />
                    <meshBasicNodeMaterial colorNode={screenColorNode} toneMapped={false} />
                  </mesh>
                </group>
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  )
}

export default MediaPlayer