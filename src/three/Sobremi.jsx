import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, extend, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, RoundedBox } from "@react-three/drei";
import * as THREE from "three/webgpu";
import {
  abs,
  color,
  fract,
  length,
  mix,
  sin,
  smoothstep,
  step,
  time,
  uniform,
  uv,
  vec2,
  vec3,
} from "three/tsl";
import Avatar from "../models/Avatar.jsx";

if (typeof window !== "undefined") {
  extend(THREE);
}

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

function drawRoundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";
  let currentY = y;

  for (let i = 0; i < words.length; i++) {
    const testLine = line + words[i] + " ";
    if (ctx.measureText(testLine).width > maxWidth && i > 0) {
      ctx.fillText(line.trim(), x, currentY);
      line = words[i] + " ";
      currentY += lineHeight;
    } else {
      line = testLine;
    }
  }
  ctx.fillText(line.trim(), x, currentY);
  return currentY + lineHeight;
}

function ResponsiveCamera() {
  const { camera, size } = useThree();

  useFrame(() => {
    const aspect = size.width / Math.max(size.height, 1);
    const targetZ = aspect < 1.3 ? 6.6 : aspect < 1.65 ? 5.7 : 5.25;
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZ, 0.1);
  });

  return null;
}

/* Aura holográfica + micro-retícula CRT/VFD calculada 100% en GPU con TSL */
function AvatarAuraTSL({ accent }) {
  const targetColor = useMemo(() => new THREE.Color(accent), []);
  const uAccent = useMemo(() => uniform(color(accent)), []);

  useEffect(() => {
    targetColor.set(accent);
  }, [accent, targetColor]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    uAccent.value.lerp(targetColor, 1 - Math.exp(-5 * dt));
  });

  const { colorNode, opacityNode } = useMemo(() => {
    const p = uv().sub(0.5);
    const d = length(p);
    const pulse = sin(time.mul(2.1)).mul(0.5).add(0.5);

    const coreRadius = pulse.mul(0.03).add(0.42);
    const radialGlow = smoothstep(coreRadius, 0.04, d);

    const ringRadius = pulse.mul(0.015).add(0.36);
    const ringDist = abs(d.sub(ringRadius));
    const holoRing = smoothstep(0.006, 0.001, ringDist);

    const gridCells = fract(uv().mul(vec2(26, 34)));
    const lineX = step(0.91, gridCells.x);
    const lineY = step(0.91, gridCells.y);
    const gridPattern = lineX.add(lineY).clamp(0.0, 1.0);

    const scanY = fract(time.mul(0.22));
    const scanBeam = smoothstep(0.035, 0.0, abs(uv().y.sub(scanY))).mul(0.55);

    const baseMask = radialGlow.mul(0.26);
    const gridMask = gridPattern.mul(radialGlow).mul(0.16);
    const ringMask = holoRing.mul(0.38);
    const scanMask = scanBeam.mul(radialGlow).mul(0.28);

    const finalAlpha = baseMask.add(gridMask).add(ringMask).add(scanMask).clamp(0.0, 0.65);
    const highlightMix = holoRing.add(scanBeam).clamp(0.0, 1.0);
    const finalColor = mix(uAccent, uAccent.add(vec3(0.22, 0.22, 0.22)), highlightMix);

    return { colorNode: finalColor, opacityNode: finalAlpha };
  }, [uAccent]);

  return (
    <mesh position={[0, -0.06, -0.24]} scale={[2.1, 2.55, 1]}>
      <planeGeometry args={[1, 1]} />
      <meshBasicNodeMaterial
        colorNode={colorNode}
        opacityNode={opacityNode}
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}

/* Sombra radial en el piso hecha en TSL */
function FloorShadowTSL() {
  const opacityNode = useMemo(() => {
    const d = length(uv().sub(0.5));
    return smoothstep(0.5, 0.05, d).mul(0.28);
  }, []);

  return (
    <mesh position={[0, -1.062, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={[1.3, 1.3]} />
      <meshBasicNodeMaterial color="#18181b" opacityNode={opacityNode} transparent depthWrite={false} />
    </mesh>
  );
}

function AvatarPedestal({ animIndex, accent, onLoadedCount, onToggleAnim }) {
  const ringRef = useRef();

  const statusTexture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 84;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#18181b";
    drawRoundedRect(ctx, 0, 0, 512, 84, 14);
    ctx.fill();

    // LED verde
    ctx.fillStyle = "#10b981";
    ctx.beginPath();
    ctx.arc(42, 42, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#e4e4e7";
    ctx.font = "600 22px 'JetBrains Mono', monospace";
    ctx.textBaseline = "middle";
    ctx.fillText("STATUS · DISPONIBLE", 70, 43);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, []);

  useFrame((state, delta) => {
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * 0.35;
      ringRef.current.position.y = -1.06 + Math.sin(state.clock.elapsedTime * 1.5) * 0.01;
    }
  });

  return (
    <group position={[-2.18, 0, 0]}>
      {/* Credencial superior */}
      <group position={[0, 1.12, 0.05]} rotation={[0, 0.14, 0]}>
        <RoundedBox args={[1.46, 0.24, 0.04]} radius={0.04} smoothness={3}>
          <meshStandardMaterial color="#18181b" roughness={0.35} />
        </RoundedBox>
        {statusTexture && (
          <mesh position={[0, 0, 0.022]}>
            <planeGeometry args={[1.42, 0.22]} />
            <meshBasicMaterial map={statusTexture} transparent />
          </mesh>
        )}
      </group>

      {/* Aura holográfica TSL */}
      <AvatarAuraTSL accent={accent} />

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

      <FloorShadowTSL />
    </group>
  );
}

function TabButton3D({ label, accent, position, isActive, onClick }) {
  const [hovered, setHovered] = useState(false);
  const ref = useRef();

  const labelTexture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 416;
    canvas.height = 108;
    const ctx = canvas.getContext("2d");

    // Indicador LED
    ctx.fillStyle = isActive ? accent : "#a1a1aa";
    ctx.beginPath();
    ctx.arc(42, 54, 10, 0, Math.PI * 2);
    ctx.fill();

    // Texto de pestaña
    ctx.fillStyle = isActive ? "#ffffff" : "#18181b";
    ctx.font = "600 30px 'Space Grotesk', sans-serif";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 72, 56);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, [label, accent, isActive]);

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

      {labelTexture && (
        <mesh position={[0, 0, 0.032]}>
          <planeGeometry args={[1.0, 0.25]} />
          <meshBasicMaterial map={labelTexture} transparent />
        </mesh>
      )}
    </group>
  );
}

function CvDossierModule({ sections, activeIndex, onSelectSection }) {
  const active = sections[activeIndex];
  const cardRef = useRef();

  // Textura de alta resolución del contenido del dossier (compatible 100% con WebGPU)
  const cardTexture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const w = 1344;
    const h = 792;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    // Fondo blanco limpio
    ctx.fillStyle = "#ffffff";
    drawRoundedRect(ctx, 0, 0, w, h, 28);
    ctx.fill();

    // Cabecera oscura tipo módulo de hardware
    ctx.fillStyle = "#18181b";
    drawRoundedRect(ctx, 44, 38, w - 88, 96, 14);
    ctx.fill();

    // LED de acento en cabecera
    ctx.fillStyle = active.accent;
    ctx.beginPath();
    ctx.arc(88, 86, 11, 0, Math.PI * 2);
    ctx.fill();

    // Código de archivo
    ctx.fillStyle = "#e4e4e7";
    ctx.font = "600 26px 'JetBrains Mono', monospace";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(active.code, 118, 88);

    // Contador de pista
    ctx.fillStyle = "#a1a1aa";
    ctx.font = "500 24px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText(`TRACK 02 · ${activeIndex + 1}/6`, w - 76, 88);

    // Título principal
    ctx.textAlign = "left";
    ctx.fillStyle = "#18181b";
    ctx.font = "700 54px 'Space Grotesk', sans-serif";
    ctx.fillText(active.title, 48, 198);

    // Subtítulo
    ctx.fillStyle = "#52525b";
    ctx.font = "500 30px 'Space Grotesk', sans-serif";
    ctx.fillText(active.subtitle, 48, 254);

    // Línea divisoria superior
    ctx.strokeStyle = "#e4e4e7";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(48, 294);
    ctx.lineTo(w - 48, 294);
    ctx.stroke();

    // Lista de viñetas con salto de línea automático
    let bulletY = 348;
    ctx.font = "400 30px 'Space Grotesk', sans-serif";
    active.bullets.forEach((bullet) => {
      ctx.fillStyle = active.accent;
      ctx.fillText("▸", 48, bulletY);
      ctx.fillStyle = "#27272a";
      bulletY = wrapText(ctx, bullet, 86, bulletY, w - 140, 40) + 12;
    });

    // Separador inferior
    ctx.strokeStyle = "#f4f4f5";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(48, 656);
    ctx.lineTo(w - 48, 656);
    ctx.stroke();

    // Etiquetas tecnológicas inferiores (Chips)
    const chipCount = active.chips.length;
    const chipW = 384;
    const chipH = 62;
    const gap = 32;
    const totalChipsW = chipCount * chipW + (chipCount - 1) * gap;
    const startX = (w - totalChipsW) / 2;
    const chipY = 690;

    active.chips.forEach((chip, idx) => {
      const cx = startX + idx * (chipW + gap);

      ctx.fillStyle = "#f4f4f5";
      drawRoundedRect(ctx, cx, chipY, chipW, chipH, 10);
      ctx.fill();

      ctx.strokeStyle = "#d4d4d8";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Barra lateral de acento
      ctx.fillStyle = active.accent;
      drawRoundedRect(ctx, cx + 10, chipY + 12, 8, chipH - 24, 4);
      ctx.fill();

      // Texto de etiqueta
      ctx.fillStyle = "#3f3f46";
      ctx.font = "600 24px 'JetBrains Mono', monospace";
      ctx.textAlign = "center";
      ctx.fillText(chip, cx + chipW / 2 + 6, chipY + chipH / 2 + 2);
    });

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, [active, activeIndex]);

  useFrame((state, delta) => {
    if (!cardRef.current) return;
    cardRef.current.position.y = THREE.MathUtils.lerp(
      cardRef.current.position.y,
      -0.32 + Math.sin(state.clock.elapsedTime * 1.2) * 0.012,
      delta * 4
    );
  });

  return (
    <group position={[1.04, 0, 0]} rotation={[0, -0.09, 0]}>
      {/* Conector técnico */}
      <mesh position={[-2.16, 0.12, 0.05]}>
        <planeGeometry args={[0.4, 0.008]} />
        <meshBasicMaterial color="#71717a" transparent opacity={0.55} />
      </mesh>
      <mesh position={[-1.83, 0.03, 0.035]} rotation={[0, 0, -0.61]}>
        <planeGeometry args={[0.31, 0.008]} />
        <meshBasicMaterial color="#71717a" transparent opacity={0.55} />
      </mesh>
      <mesh position={[-2.36, 0.12, 0.05]}>
        <octahedronGeometry args={[0.03, 0]} />
        <meshBasicMaterial color="#18181b" />
      </mesh>

      {/* Matriz superior de 6 botones */}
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
        <RoundedBox args={[3.36, 1.98, 0.08]} radius={0.08} smoothness={4}>
          <meshStandardMaterial color="#ffffff" roughness={0.4} metalness={0.05} />
        </RoundedBox>

        <RoundedBox args={[3.42, 2.04, 0.05]} radius={0.09} smoothness={4} position={[0, 0, -0.02]}>
          <meshStandardMaterial color="#27272a" roughness={0.5} />
        </RoundedBox>

        {cardTexture && (
          <mesh position={[0, 0, 0.042]}>
            <planeGeometry args={[3.32, 1.94]} />
            <meshBasicMaterial map={cardTexture} transparent />
          </mesh>
        )}
      </group>
    </group>
  );
}

export default function Sobremi() {
  const [animIndex, setAnimIndex] = useState(0);
  const [totalAnims, setTotalAnims] = useState(2);
  const [activeSection, setActiveSection] = useState(0);
  const playClick = useUiClick();

  const handleSelectSection = (idx) => {
    if (idx !== activeSection) {
      playClick(860);
      setActiveSection(idx);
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
        shadows={false}
        gl={async (props) => {
          const renderer = new THREE.WebGPURenderer({
            ...props,
            alpha: true,
            antialias: true,
          });
          await renderer.init();
          return renderer;
        }}
        camera={{ position: [0, 0.04, 5.25], fov: 36 }}
        dpr={[1, 1.5]}
        style={{ width: "100%", height: "100%", background: "transparent" }}
      >
        <ResponsiveCamera />
        <ambientLight intensity={1.15} />
        <directionalLight position={[3, 5, 4]} intensity={1.3} />
        <directionalLight position={[-4, 2, 2]} intensity={0.55} />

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