import { Suspense, useCallback, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import {
  ContactShadows,
  Environment,
  Lightformer,
  Line,
  OrbitControls,
  RoundedBox,
  Text,
} from "@react-three/drei";
import * as THREE from "three";
import Avatar from "../models/Avatar.jsx";

const CV_SECTIONS = [
  {
    id: "perfil",
    tab: "01 Perfil",
    code: "FILE 01 // PERFIL PROFESIONAL",
    title: "Desarrollador Full-Stack & Web 3D",
    subtitle: "Ingeniería de software con enfoque visual e interactivo",
    bullets: [
      "Desarrollo de aplicaciones web modernas con React, TypeScript y Node.js.",
      "Integración de escenas 3D en tiempo real con Three.js y React Three Fiber.",
      "Enfoque en interfaces limpias, rendimiento y experiencia de usuario memorable.",
    ],
    chips: ["React / TS", "Three.js / WebGL", "UI Interactiva"],
    accent: "#10b981",
  },
  {
    id: "formacion",
    tab: "02 Formación",
    code: "FILE 02 // FORMACIÓN ACADÉMICA",
    title: "Ingeniería de Sistemas",
    subtitle: "Universidad del Valle · Tecnología en Desarrollo de Software",
    bullets: [
      "Bases sólidas en arquitectura de software, algoritmos y estructuras de datos.",
      "Diseño y optimización de bases de datos relacionales (PostgreSQL / SQL).",
      "Formación continua en gráficos por computadora y desarrollo web moderno.",
    ],
    chips: ["Ing. de Sistemas", "Bases de Datos", "Arquitectura"],
    accent: "#3b82f6",
  },
  {
    id: "resolucion",
    tab: "03 Enfoque",
    code: "FILE 03 // RESOLUCIÓN DE PROBLEMAS",
    title: "Análisis Estructurado y Ejecución",
    subtitle: "De problemas complejos a soluciones modulares y escalables",
    bullets: [
      "Descomposición de requerimientos en componentes reutilizables y testeables.",
      "Priorización de tiempos de carga rápidos, código limpio y mantenibilidad.",
      "Capacidad para conectar lógica de backend con experiencias visuales fluidas.",
    ],
    chips: ["Clean Code", "Optimización", "Pensamiento Analítico"],
    accent: "#f59e0b",
  },
  {
    id: "objetivos",
    tab: "04 Metas",
    code: "FILE 04 // OBJETIVOS A FUTURO",
    title: "Especialización en Web Espacial",
    subtitle: "Construyendo la próxima generación de productos digitales",
    bullets: [
      "Consolidar carrera en equipos de ingeniería frontend y experiencias 3D.",
      "Profundizar en shaders GLSL, WebGPU y optimización avanzada en navegador.",
      "Crear herramientas y productos web donde el diseño y la técnica destaquen.",
    ],
    chips: ["WebGPU / Shaders", "Frontend Senior", "Producto Digital"],
    accent: "#8b5cf6",
  },
  {
    id: "proyectos",
    tab: "05 Proyectos",
    code: "BONUS A // PROYECTOS DESTACADOS",
    title: "Portafolio Diskman 3D & Apps Web",
    subtitle: "Casos prácticos de ingeniería e interacción",
    bullets: [
      "Portafolio 3D interactivo con audio sintetizado, MiniDiscs y avatar animado.",
      "Visualizadores de modelos GLTF optimizados para carga rápida en web.",
      "APIs REST y aplicaciones full-stack con autenticación y gestión de datos.",
    ],
    chips: ["R3F + Vite", "Audio Web API", "Full-Stack"],
    accent: "#ec4899",
  },
  {
    id: "filosofia",
    tab: "06 Filosofía",
    code: "BONUS B // FILOSOFÍA DE APRENDIZAJE",
    title: "Aprender Construyendo e Iterando",
    subtitle: "Curiosidad técnica aplicada a resultados reales",
    bullets: [
      "Dominar los fundamentos antes de depender únicamente de abstracciones.",
      "Experimentar con nuevas tecnologías mediante prototipos funcionales.",
      "Iterar cada detalle visual y técnico hasta lograr un producto pulido.",
    ],
    chips: ["Mejora Continua", "Prototipado", "Atención al Detalle"],
    accent: "#14b8a6",
  },
];

function useUiClick() {
  const ctxRef = useRef(null);

  return useCallback((pitch = 820) => {
    if (typeof window === "undefined") return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!ctxRef.current) ctxRef.current = new AudioCtx();
      const ctx = ctxRef.current;
      if (ctx.state === "suspended") ctx.resume();

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(pitch, now);
      osc.frequency.exponentialRampToValueAtTime(pitch * 0.36, now + 0.04);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    } catch {
      // Silencio si el navegador bloquea el audio
    }
  }, []);
}

function ResponsiveCamera() {
  const { camera, size } = useThree();

  useFrame(() => {
    const aspect = size.width / Math.max(size.height, 1);
    // Distancia calibrada para que tanto la altura (y: -1.15 a 1.35) como el ancho entren completos
    const targetZ = aspect < 1.3 ? 6.2 : aspect < 1.65 ? 5.35 : 4.95;
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZ, 0.1);
  });

  return null;
}

function AvatarAura({ accent }) {
  const scanRingRef = useRef();
  const outerHaloRef = useRef();

  const glowTexture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    const gradient = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
    gradient.addColorStop(0, "rgba(255, 255, 255, 0.85)");
    gradient.addColorStop(0.45, "rgba(228, 228, 231, 0.35)");
    gradient.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(canvas);
  }, []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (scanRingRef.current) {
      scanRingRef.current.position.y = -0.1 + Math.sin(t * 1.1) * 0.68;
      scanRingRef.current.rotation.z += delta * 0.4;
    }
    if (outerHaloRef.current) {
      outerHaloRef.current.rotation.z -= delta * 0.18;
    }
  });

  return (
    <group position={[0, 0, -0.18]}>
      {glowTexture && (
        <mesh position={[0, -0.05, -0.15]} scale={[1.95, 2.5, 1]}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial map={glowTexture} color={accent} transparent opacity={0.28} depthWrite={false} />
        </mesh>
      )}

      <mesh ref={outerHaloRef} position={[0, -0.06, -0.08]}>
        <ringGeometry args={[0.85, 0.862, 64]} />
        <meshBasicMaterial color="#71717a" transparent opacity={0.35} side={THREE.DoubleSide} />
      </mesh>

      <group ref={scanRingRef} position={[0, -0.1, 0.05]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh>
          <ringGeometry args={[0.42, 0.432, 48]} />
          <meshBasicMaterial color={accent} transparent opacity={0.45} side={THREE.DoubleSide} />
        </mesh>
      </group>
    </group>
  );
}

function AvatarPedestal({ animIndex, totalAnims, accent, onLoadedCount, onToggleAnim }) {
  const ringRef = useRef();

  useFrame((state, delta) => {
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * 0.35;
      ringRef.current.position.y = -1.06 + Math.sin(state.clock.elapsedTime * 1.5) * 0.01;
    }
  });

  return (
    <group position={[-1.88, 0, 0]}>
      {/* Credencial superior */}
      <group position={[0, 1.12, 0.05]} rotation={[0, 0.14, 0]}>
        <RoundedBox args={[1.54, 0.32, 0.04]} radius={0.04} smoothness={3}>
          <meshStandardMaterial color="#18181b" roughness={0.35} />
        </RoundedBox>
        <mesh position={[-0.62, 0.055, 0.025]}>
          <sphereGeometry args={[0.026, 12, 12]} />
          <meshBasicMaterial color="#10b981" />
        </mesh>
        <Text position={[-0.53, 0.055, 0.025]} fontSize={0.054} color="#a1a1aa" anchorX="left" anchorY="middle">
          STATUS · DISPONIBLE
        </Text>
        <Text position={[-0.62, -0.06, 0.025]} fontSize={0.08} color="#ffffff" anchorX="left" anchorY="middle">
          {`POSE ${animIndex + 1}/${totalAnims} · CLICK AVATAR`}
        </Text>
      </group>

      <AvatarAura accent={accent} />

      <Avatar
        position={[0, -1.06, 0]}
        scale={1.04}
        rotation={[0, 0.24, 0]}
        animIndex={animIndex}
        onLoadedCount={onLoadedCount}
        onToggleAnim={onToggleAnim}
      />

      <group ref={ringRef} position={[0, -1.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh>
          <ringGeometry args={[0.5, 0.54, 32]} />
          <meshBasicMaterial color="#71717a" side={THREE.DoubleSide} />
        </mesh>
        <mesh>
          <ringGeometry args={[0.65, 0.665, 6]} />
          <meshBasicMaterial color="#a1a1aa" side={THREE.DoubleSide} />
        </mesh>
      </group>

      <ContactShadows position={[0, -1.06, 0]} opacity={0.3} scale={2.8} blur={2} far={2} />
    </group>
  );
}

function TabButton3D({ label, accent, position, isActive, onClick }) {
  const [hovered, setHovered] = useState(false);
  const ref = useRef();

  useFrame((_, delta) => {
    if (!ref.current) return;
    const targetZ = isActive ? 0.07 : hovered ? 0.035 : 0;
    ref.current.position.z = THREE.MathUtils.lerp(ref.current.position.z, targetZ, delta * 10);
  });

  return (
    <group
      ref={ref}
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = "auto";
      }}
    >
      <RoundedBox args={[1.04, 0.27, 0.06]} radius={0.04} smoothness={3}>
        <meshStandardMaterial
          color={isActive ? "#18181b" : hovered ? "#e4e4e7" : "#ffffff"}
          roughness={0.35}
          metalness={0.08}
        />
      </RoundedBox>

      <mesh position={[-0.41, 0, 0.034]}>
        <circleGeometry args={[0.022, 16]} />
        <meshBasicMaterial color={isActive ? accent : "#a1a1aa"} />
      </mesh>

      <Text
        position={[-0.34, 0, 0.034]}
        fontSize={0.076}
        color={isActive ? "#ffffff" : "#18181b"}
        anchorX="left"
        anchorY="middle"
      >
        {label}
      </Text>
    </group>
  );
}

function CvDossierModule({ sections, activeIndex, onSelectSection }) {
  const active = sections[activeIndex];
  const cardRef = useRef();

  useFrame((state, delta) => {
    if (!cardRef.current) return;
    cardRef.current.position.y = THREE.MathUtils.lerp(
      cardRef.current.position.y,
      -0.32 + Math.sin(state.clock.elapsedTime * 1.2) * 0.012,
      delta * 4
    );
  });

  const connectorPoints = [
    [-2.14, 0.12, 0.05],
    [-1.86, 0.12, 0.05],
    [-1.7, -0.06, 0.02],
  ];

  return (
    <group position={[0.86, 0, 0]} rotation={[0, -0.09, 0]}>
      <Line points={connectorPoints} color="#71717a" lineWidth={1.2} transparent opacity={0.55} />
      <mesh position={[-2.14, 0.12, 0.05]}>
        <octahedronGeometry args={[0.03, 0]} />
        <meshBasicMaterial color="#18181b" />
      </mesh>

      {/* Matriz superior de 6 botones con margen claro sobre la tarjeta */}
      <group position={[0, 1.12, 0.04]}>
        {sections.map((sec, idx) => {
          const col = idx % 3;
          const row = Math.floor(idx / 3);
          const x = (col - 1) * 1.12;
          const y = row === 0 ? 0.17 : -0.17;
          return (
            <TabButton3D
              key={sec.id}
              label={sec.tab}
              accent={sec.accent}
              position={[x, y, 0]}
              isActive={idx === activeIndex}
              onClick={() => onSelectSection(idx)}
            />
          );
        })}
      </group>

      {/* Ficha Principal del CV */}
      <group ref={cardRef} position={[0, -0.32, 0]}>
        <RoundedBox args={[3.36, 1.92, 0.08]} radius={0.08} smoothness={4}>
          <meshStandardMaterial color="#ffffff" roughness={0.4} metalness={0.05} />
        </RoundedBox>

        <RoundedBox args={[3.42, 1.98, 0.05]} radius={0.09} smoothness={4} position={[0, 0, -0.02]}>
          <meshStandardMaterial color="#27272a" roughness={0.5} />
        </RoundedBox>

        <RoundedBox args={[3.14, 0.25, 0.02]} radius={0.03} smoothness={2} position={[0, 0.74, 0.042]}>
          <meshStandardMaterial color="#18181b" roughness={0.3} />
        </RoundedBox>

        <mesh position={[-1.45, 0.74, 0.055]}>
          <circleGeometry args={[0.028, 16]} />
          <meshBasicMaterial color={active.accent} />
        </mesh>

        <Text position={[-1.36, 0.74, 0.055]} fontSize={0.072} color="#e4e4e7" anchorX="left" anchorY="middle">
          {active.code}
        </Text>

        <Text position={[1.47, 0.74, 0.055]} fontSize={0.068} color="#a1a1aa" anchorX="right" anchorY="middle">
          {`TRACK 02 · ${activeIndex + 1}/6`}
        </Text>

        <Text
          position={[-1.52, 0.44, 0.048]}
          fontSize={0.168}
          color="#18181b"
          maxWidth={3.04}
          anchorX="left"
          anchorY="middle"
        >
          {active.title}
        </Text>

        <Text
          position={[-1.52, 0.25, 0.048]}
          fontSize={0.09}
          color="#52525b"
          maxWidth={3.04}
          anchorX="left"
          anchorY="middle"
        >
          {active.subtitle}
        </Text>

        <Line
          points={[
            [-1.52, 0.13, 0.048],
            [1.52, 0.13, 0.048],
          ]}
          color="#e4e4e7"
          lineWidth={1}
        />

        <group position={[-1.52, -0.02, 0.048]}>
          {active.bullets.map((bullet, i) => (
            <Text
              key={i}
              position={[0, -i * 0.22, 0]}
              fontSize={0.084}
              color="#27272a"
              maxWidth={3.04}
              lineHeight={1.26}
              anchorX="left"
              anchorY="top"
            >
              {`▸  ${bullet}`}
            </Text>
          ))}
        </group>

        <group position={[0, -0.76, 0.048]}>
          {active.chips.map((chip, idx) => {
            const chipW = 0.96;
            const x = (idx - 1) * 1.04;
            return (
              <group key={chip} position={[x, 0, 0]}>
                <RoundedBox args={[chipW, 0.2, 0.015]} radius={0.03} smoothness={2}>
                  <meshStandardMaterial color="#f4f4f5" roughness={0.5} />
                </RoundedBox>
                <Text position={[0, 0, 0.012]} fontSize={0.07} color="#18181b" anchorX="center" anchorY="middle">
                  {chip}
                </Text>
              </group>
            );
          })}
        </group>
      </group>
    </group>
  );
}

export default function AboutScene3D() {
  const [animIndex, setAnimIndex] = useState(0);
  const [totalAnims, setTotalAnims] = useState(2);
  const [activeSection, setActiveSection] = useState(0);
  const playClick = useUiClick();

  const handleSelectSection = (idx) => {
    if (idx !== activeSection) {
      playClick(860);
      setActiveSection(idx);
      setAnimIndex((prev) => (prev + 1) % totalAnims);
    }
  };

  return (
    <div
      style={{
        width: "100vw",
        marginLeft: "calc(50% - 50vw)",
        height: "clamp(560px, 76vh, 720px)",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <Canvas
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
        camera={{ position: [0, 0.04, 4.95], fov: 36 }}
        dpr={[1, 1.5]}
        style={{ width: "100%", height: "100%", background: "transparent" }}
      >
        <ResponsiveCamera />
        <ambientLight intensity={0.92} />
        <directionalLight position={[3, 5, 4]} intensity={1.15} />
        <Environment resolution={128}>
          <Lightformer intensity={1.35} position={[0, 4, 4]} scale={[8, 8, 1]} />
          <Lightformer intensity={0.65} position={[-3, 2, 2]} scale={[6, 6, 1]} />
        </Environment>

        <OrbitControls
          enableZoom={false}
          enablePan={false}
          minAzimuthAngle={-0.32}
          maxAzimuthAngle={0.32}
          minPolarAngle={Math.PI / 2.4}
          maxPolarAngle={Math.PI / 1.85}
        />

        <Suspense fallback={null}>
          <AvatarPedestal
            animIndex={animIndex}
            totalAnims={totalAnims}
            accent={CV_SECTIONS[activeSection].accent}
            onLoadedCount={setTotalAnims}
            onToggleAnim={() => {
              playClick(720);
              setAnimIndex((prev) => (prev + 1) % totalAnims);
            }}
          />

          <CvDossierModule
            sections={CV_SECTIONS}
            activeIndex={activeSection}
            onSelectSection={handleSelectSection}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}