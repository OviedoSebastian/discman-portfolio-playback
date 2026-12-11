import { Canvas, useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";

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

/* Calcula la altura orgánica de una onda combinando armónicos analógicos */
function evalWave(x, t, phase, amp, freq, pulse) {
  const carrier = Math.sin(x * freq + t + phase);
  const harmonic = Math.sin(x * (freq * 2.15) - t * 1.3 + phase * 1.7) * 0.42;
  const subHarmonic = Math.cos(x * (freq * 0.55) + t * 0.55 - phase) * 0.55;
  // Envolvente rítmica estilo analizador de espectro
  const envelope = 1 + Math.sin(x * 0.9 - t * 2.1 + phase) * pulse;
  return (carrier + harmonic + subHarmonic) * amp * 0.48 * envelope;
}

/* Cinta analógica translúcida estilo XMB / Walkman */
function AnalogRibbon({
  yOffset = 0,
  zOffset = 0,
  width = 24,
  ribbonHeight = 1.65,
  phase = 0,
  opacity = 0.16,
  colorRef,
  paramsRef,
}) {
  const segX = 140;
  const segY = 12;

  const geometry = useMemo(() => {
    const geo = new THREE.PlaneGeometry(width, ribbonHeight, segX, segY);
    return geo;
  }, [width, ribbonHeight]);

  useFrame((state) => {
    const t = state.clock.elapsedTime * paramsRef.current.speed;
    const { amp, freq, pulse } = paramsRef.current;
    const pos = geometry.attributes.position;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      // Coordenada normalizada vertical dentro de la cinta (-0.5 a 0.5)
      const row = Math.floor(i / (segX + 1));
      const vNorm = row / segY - 0.5;

      // Torsión suave en los extremos para dar sensación de seda flotante
      const twist = Math.sin(x * 0.18 + t * 0.6 + phase) * 0.38;
      const waveY = evalWave(x, t, phase, amp, freq, pulse);
      const waveZ = Math.cos(x * freq * 0.8 + t * 0.7 + phase) * 0.65;

      pos.setY(i, yOffset + waveY + vNorm * ribbonHeight * Math.cos(twist));
      pos.setZ(i, zOffset + waveZ + vNorm * ribbonHeight * Math.sin(twist));
    }

    pos.needsUpdate = true;
  });

  return (
    <mesh geometry={geometry}>
      <meshBasicMaterial
        ref={colorRef}
        color="#06b6d4"
        transparent
        opacity={opacity}
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </mesh>
  );
}

/* Trazo fino de osciloscopio VFD / CRT que acompaña las cintas */
function OscilloscopeTrace({
  yOffset = 0,
  zOffset = 0.1,
  width = 24,
  phase = 0,
  opacity = 0.55,
  colorRef,
  paramsRef,
}) {
  const count = 200;

  const lineObj = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1);
      positions[i * 3] = (u - 0.5) * width;
    }
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: "#06b6d4",
      transparent: true,
      opacity,
    });
    return new THREE.Line(geo, mat);
  }, [width, opacity]);

  useFrame((state) => {
    const t = state.clock.elapsedTime * paramsRef.current.speed;
    const { amp, freq, pulse } = paramsRef.current;
    const pos = lineObj.geometry.attributes.position;

    for (let i = 0; i < count; i++) {
      const x = pos.getX(i);
      const waveY = evalWave(x, t, phase, amp, freq, pulse);
      const waveZ = Math.cos(x * freq * 0.8 + t * 0.7 + phase) * 0.65;
      pos.setY(i, yOffset + waveY);
      pos.setZ(i, zOffset + waveZ);
    }

    pos.needsUpdate = true;
    if (colorRef?.current) {
      lineObj.material.color.copy(colorRef.current.color);
    }
  });

  return <primitive object={lineObj} />;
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
  const matPrimary1 = useRef();
  const matPrimary2 = useRef();
  const matSecondary1 = useRef();
  const matSecondary2 = useRef();
  const matAccent = useRef();

  const targetColors = useMemo(
    () => ({
      primary: new THREE.Color(TRACK_PRESETS[0].primary),
      secondary: new THREE.Color(TRACK_PRESETS[0].secondary),
      accent: new THREE.Color(TRACK_PRESETS[0].accent),
    }),
    []
  );

  const paramsRef = useRef({
    amp: TRACK_PRESETS[0].amp,
    freq: TRACK_PRESETS[0].freq,
    speed: TRACK_PRESETS[0].speed,
    pulse: TRACK_PRESETS[0].pulse,
  });

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const preset = TRACK_PRESETS[track] ?? TRACK_PRESETS[0];
    const k = 1 - Math.exp(-3.2 * dt);

    // Interpolación suave de parámetros de onda
    paramsRef.current.amp = THREE.MathUtils.lerp(paramsRef.current.amp, preset.amp, k);
    paramsRef.current.freq = THREE.MathUtils.lerp(paramsRef.current.freq, preset.freq, k);
    paramsRef.current.speed = THREE.MathUtils.lerp(paramsRef.current.speed, preset.speed, k);
    paramsRef.current.pulse = THREE.MathUtils.lerp(paramsRef.current.pulse, preset.pulse, k);

    // Interpolación suave de colores entre secciones
    targetColors.primary.set(preset.primary);
    targetColors.secondary.set(preset.secondary);
    targetColors.accent.set(preset.accent);

    matPrimary1.current?.color.lerp(targetColors.primary, k);
    matPrimary2.current?.color.lerp(targetColors.primary, k);
    matSecondary1.current?.color.lerp(targetColors.secondary, k);
    matSecondary2.current?.color.lerp(targetColors.secondary, k);
    matAccent.current?.color.lerp(targetColors.accent, k);
  });

  return (
    <group position={[0, -0.1, -1.5]} rotation={[0.06, 0, -0.04]}>
      {/* Cinta principal superior */}
      <AnalogRibbon
        yOffset={0.65}
        zOffset={-0.6}
        ribbonHeight={1.85}
        phase={0.2}
        opacity={0.14}
        colorRef={matPrimary1}
        paramsRef={paramsRef}
      />
      <OscilloscopeTrace
        yOffset={0.65}
        zOffset={-0.45}
        phase={0.2}
        opacity={0.48}
        colorRef={matPrimary2}
        paramsRef={paramsRef}
      />

      {/* Cinta secundaria central */}
      <AnalogRibbon
        yOffset={-0.25}
        zOffset={0.1}
        ribbonHeight={2.1}
        phase={2.1}
        opacity={0.13}
        colorRef={matSecondary1}
        paramsRef={paramsRef}
      />
      <OscilloscopeTrace
        yOffset={-0.25}
        zOffset={0.25}
        phase={2.1}
        opacity={0.42}
        colorRef={matSecondary2}
        paramsRef={paramsRef}
      />

      {/* Trazo armónico de acento (simula señal secundaria del osciloscopio) */}
      <OscilloscopeTrace
        yOffset={-1.05}
        zOffset={0.45}
        phase={4.0}
        opacity={0.52}
        colorRef={matAccent}
        paramsRef={paramsRef}
      />
    </group>
  );
}

export default function Background3D({ track }) {
  return (
    <div className="bg3d" aria-hidden="true">
      <Canvas
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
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