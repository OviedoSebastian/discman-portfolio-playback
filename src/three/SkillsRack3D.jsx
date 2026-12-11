import { Suspense, useCallback, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, OrbitControls, RoundedBox, Text } from "@react-three/drei";
import * as THREE from "three";

const SKILL_GROUPS = {
  Frontend: [
    { name: "React", level: "Avanzado", detail: "Arquitectura de componentes, hooks y gestión de estado complejo." },
    { name: "Three.js", level: "Intermedio", detail: "Escenas WebGL, iluminación, modelos GLTF y materiales físicos." },
    { name: "TypeScript", level: "Avanzado", detail: "Tipado estricto y contratos seguros para aplicaciones escalables." },
    { name: "JavaScript", level: "Avanzado", detail: "ES6+, programación asíncrona, manipulación del DOM y APIs." },
    { name: "HTML / CSS", level: "Avanzado", detail: "Layouts responsivos, CSS Grid, Flexbox y transiciones fluidas." },
  ],
  "Backend & BD": [
    { name: "Node.js", level: "Intermedio", detail: "Construcción de servicios REST, autenticación y lógica de servidor." },
    { name: "Python", level: "Avanzado", detail: "Scripting, automatización de procesos y desarrollo backend." },
    { name: "PostgreSQL", level: "Intermedio", detail: "Modelado relacional, consultas SQL y optimización de índices." },
  ],
  Herramientas: [
    { name: "Git & GitHub", level: "Avanzado", detail: "Flujos colaborativos, control de versiones y despliegue con Actions." },
    { name: "Docker", level: "Intermedio", detail: "Contenerización de entornos de desarrollo y servicios." },
    { name: "Blender", level: "Intermedio", detail: "Modelado 3D, topología low-poly, materiales y exportación GLTF." },
    { name: "APIs REST", level: "Avanzado", detail: "Diseño, documentación e integración de endpoints JSON." },
  ],
};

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

      // 1. Pulso mecánico corto (clic del seguro plástico/metálico)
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

      // 2. Micro-deslizamiento de carcasa (ruido filtrado suave)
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
      // Ignora silenciosamente si el navegador restringe el audio
    }
  }, []);

  return playDiscSound;
}

function CategoryTab3D({ label, position, isActive, onClick }) {
  const [hovered, setHovered] = useState(false);
  const meshRef = useRef();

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
      <RoundedBox args={[1.45, 0.36, 0.12]} radius={0.05} smoothness={3}>
        <meshStandardMaterial
          color={isActive ? "#18181b" : hovered ? "#e4e4e7" : "#ffffff"}
          roughness={0.35}
          metalness={0.1}
        />
      </RoundedBox>
      <Text
        position={[0, 0, 0.065]}
        fontSize={0.13}
        color={isActive ? "#ffffff" : "#18181b"}
        anchorX="center"
        anchorY="middle"
      >
        {label}
      </Text>
    </group>
  );
}

function MiniDisc({ skill, index, total, isSelected, onSelect }) {
  const groupRef = useRef();
  const discRef = useRef();
  const [hovered, setHovered] = useState(false);

  const spacing = 0.34;
  const baseZ = (index - (total - 1) / 2) * spacing;

  useFrame((state, delta) => {
    if (!groupRef.current || !discRef.current) return;

    const targetY = isSelected ? 0.65 : hovered ? 0.25 : 0;
    const targetZ = isSelected ? 1.25 : baseZ;
    const targetRotY = isSelected ? 0.15 : -0.35;

    groupRef.current.position.y = THREE.MathUtils.lerp(groupRef.current.position.y, targetY, delta * 8);
    groupRef.current.position.z = THREE.MathUtils.lerp(groupRef.current.position.z, targetZ, delta * 8);
    groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, targetRotY, delta * 8);

    if (isSelected) {
      discRef.current.rotation.z = Math.sin(state.clock.elapsedTime * 1.4) * 0.14;
    } else {
      discRef.current.rotation.z = THREE.MathUtils.lerp(discRef.current.rotation.z, 0, delta * 6);
    }
  });

  return (
    <group
      ref={groupRef}
      position={[0, 0, baseZ]}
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
      {/* Carcasa protectora del MiniDisc */}
      <RoundedBox args={[1.65, 1.65, 0.08]} radius={0.08} smoothness={3}>
        <meshPhysicalMaterial
          color={isSelected ? "#18181b" : "#e4e4e7"}
          transparent
          opacity={isSelected ? 0.92 : 0.45}
          roughness={0.2}
          metalness={0.1}
        />
      </RoundedBox>

      {/* Disco iridiscente */}
      <group ref={discRef} position={[0, 0, 0.045]}>
        <mesh>
          <ringGeometry args={[0.22, 0.68, 48]} />
          <meshPhysicalMaterial
            color={isSelected ? "#ffffff" : "#d4d4d8"}
            metalness={0.88}
            roughness={0.16}
            iridescence={1}
            iridescenceIOR={1.3}
          />
        </mesh>

        {/* Etiqueta centrada y legible */}
        <Text
          position={[0, -0.45, 0.01]}
          fontSize={0.13}
          color={isSelected ? "#18181b" : "#3f3f46"}
          anchorX="center"
          anchorY="middle"
        >
          {skill.name}
        </Text>
      </group>
    </group>
  );
}

function SkillDisplay3D({ category, skill, skills, selectedIdx, onSelectSkill }) {
  return (
    <group position={[1.75, 0.05, 0.15]} rotation={[0, -0.16, 0]}>
      {/* Chasis del módulo de información */}
      <RoundedBox args={[3.15, 2.35, 0.14]} radius={0.12} smoothness={4}>
        <meshStandardMaterial color="#ffffff" roughness={0.45} metalness={0.05} />
      </RoundedBox>

      {/* Borde / bisel sutil */}
      <RoundedBox args={[3.21, 2.41, 0.1]} radius={0.13} smoothness={4} position={[0, 0, -0.025]}>
        <meshStandardMaterial color="#d4d4d8" roughness={0.6} />
      </RoundedBox>

      {/* Pantalla LCD oscura superior */}
      <RoundedBox args={[2.8, 1.48, 0.04]} radius={0.06} smoothness={3} position={[0, 0.24, 0.065]}>
        <meshStandardMaterial color="#18181b" roughness={0.25} metalness={0.2} />
      </RoundedBox>

      {/* Textos dentro de la pantalla LCD */}
      <Text
        position={[-1.26, 0.8, 0.09]}
        fontSize={0.095}
        color="#a1a1aa"
        anchorX="left"
        anchorY="middle"
      >
        {`MINIDISC · ${category.toUpperCase()}`}
      </Text>

      <Text
        position={[-1.26, 0.52, 0.09]}
        fontSize={0.24}
        color="#ffffff"
        anchorX="left"
        anchorY="middle"
      >
        {skill.name}
      </Text>

      <Text
        position={[-1.26, 0.24, 0.09]}
        fontSize={0.11}
        color="#d4d4d8"
        anchorX="left"
        anchorY="middle"
      >
        {`DOMINIO: ${skill.level.toUpperCase()}`}
      </Text>

      <Text
        position={[-1.26, -0.12, 0.09]}
        fontSize={0.115}
        color="#e4e4e7"
        maxWidth={2.52}
        lineHeight={1.35}
        anchorX="left"
        anchorY="top"
      >
        {skill.detail}
      </Text>

      {/* Teclas físicas inferiores para selección directa de cada disco */}
      <group position={[0, -0.78, 0.075]}>
        {skills.map((s, i) => {
          const btnWidth = 2.76 / skills.length - 0.06;
          const x = (i - (skills.length - 1) / 2) * (btnWidth + 0.06);
          const active = i === selectedIdx;

          return (
            <group
              key={s.name}
              position={[x, 0, active ? 0.025 : 0]}
              onClick={(e) => {
                e.stopPropagation();
                onSelectSkill(i);
              }}
              onPointerOver={(e) => {
                e.stopPropagation();
                document.body.style.cursor = "pointer";
              }}
              onPointerOut={() => {
                document.body.style.cursor = "auto";
              }}
            >
              <RoundedBox args={[btnWidth, 0.28, 0.06]} radius={0.04} smoothness={2}>
                <meshStandardMaterial color={active ? "#18181b" : "#f4f4f5"} roughness={0.4} />
              </RoundedBox>
              <Text
                position={[0, 0, 0.035]}
                fontSize={Math.min(0.085, (btnWidth / s.name.length) * 1.35)}
                color={active ? "#ffffff" : "#18181b"}
                anchorX="center"
                anchorY="middle"
              >
                {s.name}
              </Text>
            </group>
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
        height: 540,
        position: "relative",
        overflow: "hidden",
      }}
    >
      <Canvas
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
        camera={{ position: [0, 0.35, 6.2], fov: 36 }}
        dpr={[1, 1.5]}
        style={{ width: "100%", height: "100%", background: "transparent" }}
      >
        <ambientLight intensity={0.85} />
        <directionalLight position={[4, 6, 5]} intensity={1.2} />
        <Environment resolution={128}>
          <Lightformer intensity={1.4} position={[0, 5, 5]} scale={[10, 10, 1]} />
          <Lightformer intensity={0.7} position={[-4, 2, 2]} scale={[8, 8, 1]} />
        </Environment>

        <OrbitControls
          enableZoom={false}
          enablePan={false}
          minAzimuthAngle={-0.45}
          maxAzimuthAngle={0.45}
          minPolarAngle={1.1}
          maxPolarAngle={1.75}
        />

        <Suspense fallback={null}>
          {/* Pestañas 3D superiores centradas sobre el estante */}
          <group position={[-1.75, 1.48, 0.2]}>
            {categories.map((cat, i) => (
              <CategoryTab3D
                key={cat}
                label={cat}
                position={[(i - 1) * 1.54, 0, 0]}
                isActive={category === cat}
                onClick={() => handleSelectCategory(cat)}
              />
            ))}
          </group>

          {/* Bandeja izquierda con los Mini-CDs */}
          <group position={[-1.75, -0.35, 0]}>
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

          {/* Pantalla LCD 3D derecha con toda la información */}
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