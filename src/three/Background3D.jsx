import { Canvas, extend, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three/webgpu";
import {
  Fn,
  abs,
  color,
  cos,
  float,
  mix,
  positionLocal,
  sin,
  smoothstep,
  time,
  uniform,
  uv,
  vec3,
} from "three/tsl";

// Registra los materiales de nodos (*NodeMaterial) como etiquetas JSX (Nivel 0)
if (typeof window !== "undefined") {
  extend(THREE);
}

/* Configuraciones cromáticas y de onda por cada Track (sección del CV) */
const TRACK_PRESETS = [
  // Track 01 · Hero: Cian eléctrico + Azul cobalto + Coral (onda musical activa)
  {
    primary: "#06b6d4",
    secondary: "#3b82f6",
    accent: "#f43f5e",
    amp: 1.15,
    freq: 0.42,
    speed: 1.15,
    pulse: 0.35,
  },
  // Track 02 · Sobre Mí: Verde esmeralda + Turquesa + Ámbar cálido (onda amplia y serena)
  {
    primary: "#10b981",
    secondary: "#14b8a6",
    accent: "#f59e0b",
    amp: 0.85,
    freq: 0.28,
    speed: 0.65,
    pulse: 0.1,
  },
  // Track 03 · Proyectos: Azul índigo + Violeta + Cian (armónicos estructurados)
  {
    primary: "#6366f1",
    secondary: "#8b5cf6",
    accent: "#06b6d4",
    amp: 0.95,
    freq: 0.52,
    speed: 0.85,
    pulse: 0.22,
  },
  // Track 04 · Habilidades: Ámbar VFD + Verde fósforo + Magenta (picos de frecuencia)
  {
    primary: "#f59e0b",
    secondary: "#10b981",
    accent: "#ec4899",
    amp: 1.25,
    freq: 0.68,
    speed: 1.35,
    pulse: 0.55,
  },
  // Track 05 · Experiencia: Turquesa + Azul acero + Coral suave (marea continua)
  {
    primary: "#0ea5e9",
    secondary: "#14b8a6",
    accent: "#fb7185",
    amp: 0.8,
    freq: 0.34,
    speed: 0.72,
    pulse: 0.15,
  },
  // Track 06 · Contacto: Violeta + Magenta suave + Cian (resonancia armónica)
  {
    primary: "#8b5cf6",
    secondary: "#ec4899",
    accent: "#06b6d4",
    amp: 0.9,
    freq: 0.38,
    speed: 0.75,
    pulse: 0.18,
  },
];

/* Función reutilizable en TSL (Nivel 6): calcula la onda analógica en GPU */
const evalWaveTSL = Fn(([x, t, phase, amp, freq, pulse]) => {
  const carrier = sin(x.mul(freq).add(t).add(phase));
  const harmonic = sin(x.mul(freq.mul(2.15)).sub(t.mul(1.3)).add(phase.mul(1.7))).mul(0.42);
  const subHarmonic = cos(x.mul(freq.mul(0.55)).add(t.mul(0.55)).sub(phase)).mul(0.55);

  // Envolvente rítmica estilo analizador de espectro
  const envelope = sin(x.mul(0.9).sub(t.mul(2.1)).add(phase)).mul(pulse).add(1.0);

  return carrier.add(harmonic).add(subHarmonic).mul(amp).mul(0.48).mul(envelope);
});

/* Cinta analógica translúcida + haz de osciloscopio VFD calculados 100% en GPU */
function AnalogRibbonTSL({
  yOffset = 0,
  zOffset = 0,
  width = 24,
  ribbonHeight = 1.65,
  phase = 0,
  ribbonOpacity = 0.14,
  traceOpacity = 0.5,
  showRibbon = true,
  uniforms,
  colorA,
  colorB,
}) {
  const { positionNode, colorNode, opacityNode } = useMemo(() => {
    const uPhase = float(phase);
    const uHalfH = float(ribbonHeight * 0.5);

    // Coordenada vertical normalizada (-1 a 1) dentro de la cinta (Nivel 2)
    const vNorm = uv().y.sub(0.5).mul(2.0);
    const x = positionLocal.x;
    const t = uniforms.uTime;

    // Torsión suave en los extremos para efecto de seda flotante (Nivel 5)
    const twist = sin(x.mul(0.18).add(t.mul(0.6)).add(uPhase)).mul(0.38);
    const waveY = evalWaveTSL(x, t, uPhase, uniforms.uAmp, uniforms.uFreq, uniforms.uPulse);
    const waveZ = cos(x.mul(uniforms.uFreq.mul(0.8)).add(t.mul(0.7)).add(uPhase)).mul(0.65);

    const displacedY = waveY.add(vNorm.mul(uHalfH).mul(cos(twist)));
    const displacedZ = waveZ.add(vNorm.mul(uHalfH).mul(sin(twist)));
    const posNode = vec3(x, displacedY, displacedZ);

    // Degradado cromático a lo largo de la onda + pulso sutil con node time
    const shimmer = sin(uv().x.mul(6.2831).sub(time.mul(0.8)).add(uPhase)).mul(0.5).add(0.5);
    const baseGradient = mix(colorA, colorB, uv().x.mul(0.75).add(shimmer.mul(0.25)));

    // Máscara central nítida (vNorm cerca de 0) que dibuja el haz del osciloscopio VFD
    const distCenter = abs(vNorm);
    const beamMask = smoothstep(0.055, 0.008, distCenter);

    // Atenuación suave en los bordes superior e inferior de la cinta
    const ribbonEdgeFade = smoothstep(1.0, 0.25, distCenter);
    const bodyAlpha = showRibbon ? ribbonEdgeFade.mul(ribbonOpacity) : float(0.0);
    const beamAlpha = beamMask.mul(traceOpacity);

    const finalOpacity = bodyAlpha.add(beamAlpha).clamp(0.0, 1.0);
    // El haz central brilla ligeramente más claro que el cuerpo de la cinta
    const finalColor = mix(baseGradient, baseGradient.add(vec3(0.12, 0.12, 0.12)), beamMask);

    return {
      positionNode: posNode,
      colorNode: finalColor,
      opacityNode: finalOpacity,
    };
  }, [phase, ribbonHeight, ribbonOpacity, traceOpacity, showRibbon, uniforms, colorA, colorB]);

  return (
    <mesh position={[0, yOffset, zOffset]}>
      <planeGeometry args={[width, ribbonHeight, 160, 16]} />
      <meshBasicNodeMaterial
        positionNode={positionNode}
        colorNode={colorNode}
        opacityNode={opacityNode}
        transparent
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </mesh>
  );
}

/* Motas de fósforo / polvo óptico muy sutil en suspensión */
function PhosphorMotes({ count = 90 }) {
  const ref = useRef();
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 20;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 10;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 6 - 1;
    }
    return arr;
  }, [count]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (ref.current) ref.current.rotation.y += dt * 0.015;
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial size={0.045} color="#94a3b8" transparent opacity={0.45} sizeAttenuation />
    </points>
  );
}

function WaveStage({ track = 0 }) {
  // Uniforms creados una sola vez con useMemo (Guía de supervivencia TSL)
  const uniforms = useMemo(
    () => ({
      uTime: uniform(0),
      uAmp: uniform(TRACK_PRESETS[0].amp),
      uFreq: uniform(TRACK_PRESETS[0].freq),
      uPulse: uniform(TRACK_PRESETS[0].pulse),
      uPrimary: uniform(color(TRACK_PRESETS[0].primary)),
      uSecondary: uniform(color(TRACK_PRESETS[0].secondary)),
      uAccent: uniform(color(TRACK_PRESETS[0].accent)),
    }),
    []
  );

  const speedRef = useRef(TRACK_PRESETS[0].speed);

  const targetColors = useMemo(
    () => ({
      primary: new THREE.Color(TRACK_PRESETS[0].primary),
      secondary: new THREE.Color(TRACK_PRESETS[0].secondary),
      accent: new THREE.Color(TRACK_PRESETS[0].accent),
    }),
    []
  );

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const preset = TRACK_PRESETS[track] ?? TRACK_PRESETS[0];
    const k = 1 - Math.exp(-3.2 * dt);

    // Acumula el tiempo suavemente según la velocidad de cada sección (evita saltos de fase)
    speedRef.current = THREE.MathUtils.lerp(speedRef.current, preset.speed, k);
    uniforms.uTime.value += dt * speedRef.current;

    // Interpolación suave de parámetros de onda directamente en los uniforms
    uniforms.uAmp.value = THREE.MathUtils.lerp(uniforms.uAmp.value, preset.amp, k);
    uniforms.uFreq.value = THREE.MathUtils.lerp(uniforms.uFreq.value, preset.freq, k);
    uniforms.uPulse.value = THREE.MathUtils.lerp(uniforms.uPulse.value, preset.pulse, k);

    // Interpolación suave de colores entre Tracks
    targetColors.primary.set(preset.primary);
    targetColors.secondary.set(preset.secondary);
    targetColors.accent.set(preset.accent);

    uniforms.uPrimary.value.lerp(targetColors.primary, k);
    uniforms.uSecondary.value.lerp(targetColors.secondary, k);
    uniforms.uAccent.value.lerp(targetColors.accent, k);
  });

  return (
    <group position={[0, -0.1, -1.5]} rotation={[0.06, 0, -0.04]}>
      {/* Cinta principal superior + haz VFD */}
      <AnalogRibbonTSL
        yOffset={0.65}
        zOffset={-0.6}
        ribbonHeight={1.85}
        phase={0.2}
        ribbonOpacity={0.14}
        traceOpacity={0.48}
        uniforms={uniforms}
        colorA={uniforms.uPrimary}
        colorB={uniforms.uSecondary}
      />

      {/* Cinta secundaria central + haz VFD */}
      <AnalogRibbonTSL
        yOffset={-0.25}
        zOffset={0.1}
        ribbonHeight={2.1}
        phase={2.1}
        ribbonOpacity={0.13}
        traceOpacity={0.44}
        uniforms={uniforms}
        colorA={uniforms.uSecondary}
        colorB={uniforms.uAccent}
      />

      {/* Trazo armónico de acento (solo haz fino de osciloscopio, sin cinta ancha) */}
      <AnalogRibbonTSL
        yOffset={-1.05}
        zOffset={0.45}
        ribbonHeight={0.55}
        phase={4.0}
        showRibbon={false}
        traceOpacity={0.55}
        uniforms={uniforms}
        colorA={uniforms.uAccent}
        colorB={uniforms.uPrimary}
      />
    </group>
  );
}

export default function Background3D({ track }) {
  return (
    <div className="bg3d" aria-hidden="true">
      <Canvas
        gl={async (props) => {
          const renderer = new THREE.WebGPURenderer({
            ...props,
            alpha: true,
            antialias: true,
          });
          await renderer.init();
          return renderer;
        }}
        dpr={[1, 1.5]}
        camera={{ position: [0, 0, 7.5], fov: 46 }}
        onCreated={({ gl }) => gl.domElement.closest(".bg3d")?.setAttribute("data-scene-ready", "true")}
      >
        <fog attach="fog" args={["#f4f4f4", 9, 19]} />
        <PhosphorMotes />
        <WaveStage track={track} />
      </Canvas>
    </div>
  );
}