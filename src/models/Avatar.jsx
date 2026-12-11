import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";

const AVATAR_URL = `${import.meta.env.BASE_URL}avatar.glb`;

if (typeof window !== "undefined") {
  useGLTF.preload(AVATAR_URL);
}

export default function Avatar({ animIndex = 0, onToggleAnim, onLoadedCount, ...props }) {
  const group = useRef();
  const mixerRef = useRef(null);
  const activeActionRef = useRef(null);
  const { nodes, materials, animations } = useGLTF(AVATAR_URL);

  // Filtra clips vacíos (0s) y elimina duplicados exportados por Blender/NLA
  const validAnimations = useMemo(() => {
    if (!animations?.length) return [];
    const seen = new Set();
    return animations.filter((clip) => {
      if (!clip || clip.duration <= 0.05 || clip.tracks.length === 0) return false;
      const firstTrack = clip.tracks[0];
      const sig = `${clip.duration.toFixed(3)}_${clip.tracks.length}_${firstTrack?.values?.[0]?.toFixed(3) ?? 0}`;
      if (seen.has(sig)) return false;
      seen.add(sig);
      return true;
    });
  }, [animations]);

  useEffect(() => {
    if (validAnimations.length && onLoadedCount) {
      onLoadedCount(validAnimations.length);
    }
  }, [validAnimations, onLoadedCount]);

  // Inicializa el AnimationMixer capturando la referencia segura del grupo
  useEffect(() => {
    const currentGroup = group.current;
    if (!currentGroup || !validAnimations.length) return;

    const mixer = new THREE.AnimationMixer(currentGroup);
    mixerRef.current = mixer;

    return () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(currentGroup);
      mixerRef.current = null;
    };
  }, [validAnimations]);

  // Avanza la animación en cada frame
  useFrame((_, delta) => {
    mixerRef.current?.update(delta);
  });

  // Alterna suavemente entre los clips disponibles por índice
  useEffect(() => {
    const mixer = mixerRef.current;
    if (!mixer || !validAnimations.length) return;

    const clip = validAnimations[animIndex % validAnimations.length];
    if (!clip) return;

    const nextAction = mixer.clipAction(clip);
    const prevAction = activeActionRef.current;

    if (prevAction && prevAction !== nextAction) {
      prevAction.fadeOut(0.35);
    }

    nextAction.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(0.35).play();
    activeActionRef.current = nextAction;
  }, [validAnimations, animIndex]);

  return (
    <group
      ref={group}
      {...props}
      dispose={null}
      onClick={(e) => {
        e.stopPropagation();
        if (validAnimations.length > 1 && onToggleAnim) onToggleAnim();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "auto";
      }}
    >
      {/* Área invisible para facilitar el clic en todo el cuerpo */}
      <mesh position={[0, 0.9, 0]} visible={false}>
        <boxGeometry args={[0.7, 1.85, 0.5]} />
      </mesh>

      <group name="Scene">
        <group name="Armature">
          <skinnedMesh
            name="Wolf3D_Avatar002"
            frustumCulled={false}
            geometry={nodes.Wolf3D_Avatar002.geometry}
            material={materials["Wolf3D_Avatar.002"]}
            skeleton={nodes.Wolf3D_Avatar002.skeleton}
            morphTargetDictionary={nodes.Wolf3D_Avatar002.morphTargetDictionary}
            morphTargetInfluences={nodes.Wolf3D_Avatar002.morphTargetInfluences}
          />
          <primitive object={nodes.Hips} />
        </group>
      </group>
    </group>
  );
}