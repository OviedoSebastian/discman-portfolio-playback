import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, extend, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls, RoundedBox } from "@react-three/drei";
import * as THREE from "three/webgpu";
import {
  color,
  dot,
  float,
  floor,
  max,
  mix,
  normalize,
  normalView,
  sin,
  uniform,
  vec3,
} from "three/tsl";

if (typeof window !== "undefined") {
  extend(THREE);
}

const SKILL_GROUPS = {
  Frontend: [
    { name: "React", level: "Avanzado", score: 5, accent: "#06b6d4", detail: "Arquitectura de componentes, hooks y gestión de estado complejo." },
    { name: "Three.js", level: "Intermedio", score: 4, accent: "#8b5cf6", detail: "Escenas WebGL/WebGPU, iluminación, modelos GLTF y shaders TSL." },
    { name: "TypeScript", level: "Avanzado", score: 5, accent: "#3b82f6", detail: "Tipado estricto y contratos seguros para aplicaciones escalables." },
    { name: "JavaScript", level: "Avanzado", score: 5, accent: "#f59e0b", detail: "ES6+, programación asíncrona, manipulación del DOM y APIs." },
    { name: "HTML / CSS", level: "Avanzado", score: 5, accent: "#ec4899", detail: "Layouts responsivos, CSS Grid, Flexbox y transiciones fluidas." },
  ],
  "Backend & BD": [
    { name: "Node.js", level: "Intermedio", score: 4, accent: "#10b981", detail: "Construcción de servicios REST, autenticación y lógica de servidor." },
    { name: "Python", level: "Avanzado", score: 5, accent: "#3b82f6", detail: "Scripting, automatización de procesos y desarrollo backend." },
    { name: "PostgreSQL", level: "Intermedio", score: 4, accent: "#6366f1", detail: "Modelado relacional, consultas SQL y optimización de índices." },
  ],
  Herramientas: [
    { name: "Git & GitHub", level: "Avanzado", score: 5, accent: "#f97316", detail: "Flujos colaborativos, control de versiones y despliegue con Actions." },
    { name: "Docker", level: "Intermedio", score: 4, accent: "#0ea5e9", detail: "Contenerización de entornos de desarrollo y servicios." },
    { name: "Blender", level: "Intermedio", score: 4, accent: "#f59e0b", detail: "Modelado 3D, topología low-poly, materiales y exportación GLTF." },
    { name: "APIs REST", level: "Avanzado", score: 5, accent: "#14b8a6", detail: "Diseño, documentación e integración de endpoints JSON." },
  ],
};

/* Helper TSL (Jefe Final): Sombreado Toon cuantizado en escalones con normalView */
function useToonColorNode(hexColor, steps = 4, minShade = 0.52) {
  const uBase = useMemo(() => uniform(color(hexColor)), []);
  const uLightDir = useMemo(() => uniform(new THREE.Vector3(1.1, 1.5, 1.8)), []);

  useEffect(() => {
    uBase.value.set(hexColor);
  }, [hexColor, uBase]);

  return useMemo(() => {
    const light = max(dot(normalView, normalize(uLightDir)), 0.0);
    const toonStep = floor(light.mul(float(steps))).div(float(steps));
    const shade = toonStep.mul(float(1.0 - minShade)).add(float(minShade));
    return uBase.mul(shade);
  }, [uBase, uLightDir, steps, minShade]);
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
    const targetZ = aspect < 1.35 ? 7.6 : aspect < 1.75 ? 6.55 : 5.95;
    camera.position.z = THREE.MathUtils.lerp(camera.position.z, targetZ, 0.1);
  });

  return null;
}

function useDiscAudio() {
  const ctxRef = useRef(null);

  const playDiscSound = useCallback((type = "disc") => {
    if (typeof window === "undefined") return;

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      if (!ctxRef.current) {
        ctxRef.current = new AudioCtx();
      }
      const ctx = ctxRef.current;
      if (ctx.state === "suspended") {
        ctx.resume();
      }

      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const oscGain = ctx.createGain();
      osc.type = type === "tab" ? "triangle" : "sine";

      const startFreq = type === "tab" ? 520 : 680;
      const endFreq = type === "tab" ? 180 : 210;

      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.045);

      oscGain.gain.setValueAtTime(0.14, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

      osc.connect(oscGain);
      oscGain.connect(ctx.destination);

      osc.start(now);
      osc.stop(now + 0.055);

      if (type === "disc") {
        const bufferSize = Math.floor(ctx.sampleRate * 0.06);
        const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = noiseBuffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
        }

        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuffer;

        const filter = ctx.createBiquadFilter();
        filter.type = "bandpass";
        filter.frequency.setValueAtTime(1800, now);
        filter.Q.setValueAtTime(2.5, now);

        const noiseGain = ctx.createGain();
        noiseGain.gain.setValueAtTime(0.05, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(ctx.destination);

        noise.start(now);
      }
    } catch {
      // Silencio si el navegador restringe el audio
    }
  }, []);

  return playDiscSound;
}

function CategoryTab3D({ label, position, isActive, onClick }) {
  const [hovered, setHovered] = useState(false);
  const meshRef = useRef();

  const tabColor = isActive ? "#18181b" : hovered ? "#e4e4e7" : "#ffffff";
  const toonNode = useToonColorNode(tabColor, 4, 0.72);

  const labelTexture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = isActive ? "#ffffff" : "#18181b";
    ctx.font = "700 42px 'Space Grotesk', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, 256, 66);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, [label, isActive]);

  useFrame((_, delta) => {
    if (!meshRef.current) return;
    const targetZ = isActive ? 0.08 : hovered ? 0.04 : 0;
    meshRef.current.position.z = THREE.MathUtils.lerp(meshRef.current.position.z, targetZ, delta * 10);
  });

  return (
    <group
      ref={meshRef}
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
      <RoundedBox args={[1.62, 0.38, 0.12]} radius={0.06} smoothness={3}>
        <meshBasicNodeMaterial colorNode={toonNode} />
      </RoundedBox>
      {labelTexture && (
        <mesh position={[0, 0, 0.064]}>
          <planeGeometry args={[1.56, 0.36]} />
          <meshBasicMaterial map={labelTexture} transparent />
        </mesh>
      )}
    </group>
  );
}

function MiniDisc({ skill, index, total, isSelected, onSelect }) {
  const groupRef = useRef();
  const discRef = useRef();
  const [hovered, setHovered] = useState(false);

  // Mayor separación en Z y abanico sutil en X para que las cajas no se apilen tan pegadas
  const centeredIdx = index - (total - 1) / 2;
  const baseZ = centeredIdx * 0.56;
  const baseX = centeredIdx * 0.16;

  // Material Toon para la carcasa del MiniDisc
  const shellHex = isSelected ? "#18181b" : hovered ? "#d4d4d8" : "#e4e4e7";
  const shellToonNode = useToonColorNode(shellHex, 4, 0.65);

  // Material Toon iridiscente para la superficie óptica del disco
  const discColorNode = useMemo(() => {
    const uLightDir = uniform(new THREE.Vector3(1.0, 1.4, 1.8));
    const light = max(dot(normalView, normalize(uLightDir)), 0.0);
    const toon = floor(light.mul(5.0)).div(5.0);

    // Reflejo espectral según el ángulo de la normal (estilo MiniDisc)
    const angleShift = normalView.x.mul(3.5).add(normalView.y.mul(2.5));
    const r = sin(angleShift).mul(0.5).add(0.5);
    const g = sin(angleShift.add(2.09)).mul(0.5).add(0.5);
    const b = sin(angleShift.add(4.18)).mul(0.5).add(0.5);
    const rainbow = vec3(r, g, b);

    const metallicBase = isSelected ? color("#f4f4f5") : color("#cbd5e1");
    const iridMix = mix(metallicBase, rainbow, isSelected ? 0.34 : 0.22);
    return iridMix.mul(toon.mul(0.45).add(0.58));
  }, [isSelected]);

  // Etiqueta impresa sobre el disco
  const discLabelTexture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 128;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = isSelected ? "rgba(24, 24, 27, 0.88)" : "rgba(255, 255, 255, 0.78)";
    drawRoundedRect(ctx, 56, 22, 400, 84, 16);
    ctx.fill();

    ctx.fillStyle = isSelected ? "#ffffff" : "#27272a";
    ctx.font = "700 40px 'Space Grotesk', sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(skill.name, 256, 66);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, [skill.name, isSelected]);

  useFrame((state, delta) => {
    if (!groupRef.current || !discRef.current) return;

    const targetX = isSelected ? 0.12 : hovered ? baseX + 0.08 : baseX;
    const targetY = isSelected ? 0.56 : hovered ? 0.22 : 0;
    const targetZ = isSelected ? 1.55 : baseZ;
    const targetRotY = isSelected ? 0.16 : -0.34;

    groupRef.current.position.x = THREE.MathUtils.lerp(groupRef.current.position.x, targetX, delta * 8);
    groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, targetY, delta * 8);
    groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, targetZ, delta * 8);
    groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotY, delta * 8);

    if (isSelected) {
      discRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 1.4) * 0.12;
    } else {
      discRef.current.rotation.z = THREE.MathUtils.lerp(discRef.current.rotation.z, 0, delta * 6);
    }
  });

  return (
    <group
      ref={groupRef}
      position={[baseX, 0, baseZ]}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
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
      {/* Carcasa protectora del MiniDisc con acabado Toon */}
      <RoundedBox args={[1.72, 1.72, 0.09]} radius={0.09} smoothness={3}>
        <meshBasicNodeMaterial
          colorNode={shellToonNode}
          transparent
          opacity={isSelected ? 0.94 : hovered ? 0.68 : 0.48}
        />
      </RoundedBox>

      {/* Disco iridiscente */}
      <group ref={discRef} position={[0, 0, 0.052]}>
        <mesh>
          <ringGeometry args={[0.23, 0.71, 48]} />
          <meshBasicNodeMaterial colorNode={discColorNode} />
        </mesh>

        {/* Etiqueta centrada y legible */}
        {discLabelTexture && (
          <mesh position={[0, -0.46, 0.01]}>
            <planeGeometry args={[1.05, 0.26]} />
            <meshBasicMaterial map={discLabelTexture} transparent />
          </mesh>
        )}
      </group>
    </group>
  );
}

function SkillKeyButton({ skill, position, width, isActive, onClick }) {
  const [hovered, setHovered] = useState(false);
  const keyColor = isActive ? "#18181b" : hovered ? "#e4e4e7" : "#f4f4f5";
  const keyToonNode = useToonColorNode(keyColor, 3, 0.75);

  const keyTexture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const canvas = document.createElement("canvas");
    canvas.width = 320;
    canvas.height = 96;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = isActive ? "#ffffff" : "#18181b";
    ctx.font = "600 32px 'JetBrains Mono', monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(skill.name, 160, 50);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, [skill.name, isActive]);

  return (
    <group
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
      <RoundedBox args={[width, 0.3, 0.06]} radius={0.04} smoothness={2}>
        <meshBasicNodeMaterial colorNode={keyToonNode} />
      </RoundedBox>
      {keyTexture && (
        <mesh position={[0, 0, 0.034]}>
          <planeGeometry args={[width * 0.94, 0.27]} />
          <meshBasicMaterial map={keyTexture} transparent />
        </mesh>
      )}
    </group>
  );
}

function SkillDisplay3D({ category, skill, skills, selectedIdx, onSelectSkill }) {
  const chassisToonNode = useToonColorNode("#ffffff", 4, 0.78);
  const bezelToonNode = useToonColorNode("#d4d4d8", 4, 0.68);
  const lcdFrameToonNode = useToonColorNode("#18181b", 3, 0.65);

  // Pantalla LCD de alta nitidez (100% compatible con WebGPURenderer)
  const lcdTexture = useMemo(() => {
    if (typeof document === "undefined") return null;
    const w = 1280;
    const h = 680;
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");

    // Fondo OLED / LCD oscuro
    ctx.fillStyle = "#121318";
    drawRoundedRect(ctx, 0, 0, w, h, 24);
    ctx.fill();

    // Franja superior de estado
    ctx.fillStyle = "#a1a1aa";
    ctx.font = "600 32px 'JetBrains Mono', monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`MINIDISC · ${category.toUpperCase()}`, 56, 68);

    // Indicador de pista a la derecha
    ctx.fillStyle = skill.accent;
    ctx.textAlign = "right";
    ctx.fillText(`DISC 0${selectedIdx + 1}/0${skills.length}`, w - 56, 68);

    // Nombre de la tecnología
    ctx.textAlign = "left";
    ctx.fillStyle = "#ffffff";
    ctx.font = "700 88px 'Space Grotesk', sans-serif";
    ctx.fillText(skill.name, 56, 178);

    // Nivel de dominio + barra segmentada retro
    ctx.fillStyle = "#d4d4d8";
    ctx.font = "600 34px 'JetBrains Mono', monospace";
    ctx.fillText(`DOMINIO: ${skill.level.toUpperCase()}`, 56, 274);

    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i < skill.score ? skill.accent : "#27272a";
      drawRoundedRect(ctx, 540 + i * 54, 254, 42, 34, 6);
      ctx.fill();
    }

    // Separador sutil
    ctx.strokeStyle = "#27272a";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(56, 336);
    ctx.lineTo(w - 56, 336);
    ctx.stroke();

    // Descripción detallada
    ctx.fillStyle = "#e4e4e7";
    ctx.font = "400 42px 'Space Grotesk', sans-serif";
    wrapText(ctx, skill.detail, 56, 405, w - 112, 56);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }, [category, skill, selectedIdx, skills.length]);

  return (
    <group position={[2.05, 0.02, 0.12]} rotation={[0, -0.14, 0]}>
      {/* Chasis del módulo con acabado Toon */}
      <RoundedBox args={[3.72, 2.58, 0.14]} radius={0.12} smoothness={4}>
        <meshBasicNodeMaterial colorNode={chassisToonNode} />
      </RoundedBox>

      {/* Bisel exterior */}
      <RoundedBox args={[3.8, 2.66, 0.1]} radius={0.13} smoothness={4} position={[0, 0, -0.025]}>
        <meshBasicNodeMaterial colorNode={bezelToonNode} />
      </RoundedBox>

      {/* Marco LCD oscuro */}
      <RoundedBox args={[3.34, 1.72, 0.04]} radius={0.06} smoothness={3} position={[0, 0.25, 0.065]}>
        <meshBasicNodeMaterial colorNode={lcdFrameToonNode} />
      </RoundedBox>

      {/* Pantalla LCD con información nítida */}
      {lcdTexture && (
        <mesh position={[0, 0.25, 0.088]}>
          <planeGeometry args={[3.26, 1.64]} />
          <meshBasicMaterial map={lcdTexture} transparent />
        </mesh>
      )}

      {/* Teclas físicas inferiores con separación holgada */}
      <group position={[0, -0.88, 0.075]}>
        {skills.map((s, i) => {
          const gap = 0.09;
          const btnWidth = (3.34 - gap * (skills.length - 1)) / skills.length;
          const x = (i - (skills.length - 1) / 2) * (btnWidth + gap);
          const active = i === selectedIdx;

          return (
            <SkillKeyButton
              key={s.name}
              skill={s}
              position={[x, 0, active ? 0.028 : 0]}
              width={btnWidth}
              isActive={active}
              onClick={() => onSelectSkill(i)}
            />
          );
        })}
      </group>
    </group>
  );
}

export default function SkillsRack3D() {
  const categories = Object.keys(SKILL_GROUPS);
  const [category, setCategory] = useState(categories[0]);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const playDiscSound = useDiscAudio();

  const currentSkills = SKILL_GROUPS[category];
  const activeSkill = currentSkills[selectedIdx] ?? currentSkills[0];

  const handleSelectDisc = (idx) => {
    if (idx !== selectedIdx) {
      playDiscSound("disc");
      setSelectedIdx(idx);
    }
  };

  const handleSelectCategory = (cat) => {
    if (cat !== category) {
      playDiscSound("tab");
      setCategory(cat);
      setSelectedIdx(0);
    }
  };

  return (
    <div
      style={{
        width: "100vw",
        marginLeft: "calc(50% - 50vw)",
        height: "clamp(580px, 74vh, 680px)",
        position: "relative",
        overflow: "hidden",
      }}
    >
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
        camera={{ position: [0, 0.25, 5.95], fov: 38 }}
        dpr={[1, 1.5]}
        style={{ width: "100%", height: "100%", background: "transparent" }}
      >
        <ResponsiveCamera />
        <ambientLight intensity={1.1} />
        <directionalLight position={[4, 6, 5]} intensity={1.2} />

        <OrbitControls
          enableZoom={false}
          enablePan={false}
          minAzimuthAngle={-0.42}
          maxAzimuthAngle={0.42}
          minPolarAngle={1.1}
          maxPolarAngle={1.75}
        />

        <Suspense fallback={null}>
          {/* Pestañas 3D superiores con mayor espaciado */}
          <group position={[-2.45, 1.66, 0.2]}>
            {categories.map((cat, i) => (
              <CategoryTab3D
                key={cat}
                label={cat}
                position={[(i - 1) * 1.76, 0, 0]}
                isActive={category === cat}
                onClick={() => handleSelectCategory(cat)}
              />
            ))}
          </group>

          {/* Bandeja izquierda con los Mini-CDs espaciados */}
          <group position={[-2.45, -0.52, 0]}>
            {currentSkills.map((skill, i) => (
              <MiniDisc
                key={skill.name}
                skill={skill}
                index={i}
                total={currentSkills.length}
                isSelected={i === selectedIdx}
                onSelect={() => handleSelectDisc(i)}
              />
            ))}
          </group>

          {/* Pantalla LCD 3D derecha ampliada */}
          <SkillDisplay3D
            category={category}
            skill={activeSkill}
            skills={currentSkills}
            selectedIdx={selectedIdx}
            onSelectSkill={handleSelectDisc}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}