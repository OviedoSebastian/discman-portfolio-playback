# Discman Portfolio — Experiencia Web 3D Interactiva

Portafolio web interactivo de estética retro-futurista y táctil inspirado en los reproductores portátiles **Discman / MiniDisc** de finales de los años 90. La navegación principal funciona mediante un reproductor 3D interactivo donde cada disco físico representa un *track* (sección) del portafolio, sincronizando animaciones mecánicas, síntesis de audio procedural y pantallas LCD/OLED en tiempo real.

---

## Arquitectura y Tecnologías Utilizadas

### Núcleo Frontend y Enrutamiento
* **React 19 + TypeScript / JSX:** Arquitectura modular de componentes reactivos y gestión de estado para la sincronización entre la interfaz 2D y las escenas 3D.
* **TanStack Start & TanStack Router:** Framework *full-stack* y enrutamiento basado en archivos con soporte para modo SPA y generación estática.
* **Vite + Nitro:** Empaquetador ultrarrápido y motor universal de compilación que prepara los *assets* estáticos (`.output/public`) para despliegue directo en **GitHub Pages**.
* **CSS3 Puro (Custom Properties & Responsive Layout):** Diseño limpio sin *frameworks* pesados, con variables CSS, tipografías técnicas (`Space Grotesk` y `JetBrains Mono`) y escenas 3D a ancho completo (`100vw`).

### Gráficos 3D, WebGPU y Shaders (TSL)
* **Three.js (`three/webgpu` & `three/tsl`):** Motor gráfico de última generación ejecutado sobre `WebGPURenderer` con shaders escritos en **Three.js Shading Language (TSL)**:
  * **Fondo Atmosférico (`Background3D`):** Ondas sinusoidales en espacio de pantalla que reaccionan dinámicamente al *track* activo y al desplazamiento de sección.
  * **Dossier Holográfico (`Sobremi`):** Aura holográfica con efecto Fresnel, micro-retícula *tech* y transiciones suaves entre pestañas de perfil.
  * **Reproductor Flotante (`MediaPlayer`):** Modelo GLTF interactivo que transiciona del *Hero* a un mini-reproductor flotante, equipado con pantalla OLED nítida y ecualizador de barras LED procedurales.
  * **Estante de Habilidades (`SkillsRack3D`):** Bandeja física de MiniDiscs con sombreado *Toon* (*cel-shading*) cuantizado, reflejos iridiscentes y animación mecánica en arco al intercambiar discos.
* **React Three Fiber & Drei:** Integración declarativa de escenas, controles orbitales y carga optimizada de modelos `.glb` / `.gltf`.

### Audio Procedural
* **Web Audio API:** Sintetizador integrado sin archivos externos que genera clics mecánicos, deslizamientos de carcasa y tonos táctiles al cambiar de disco o categoría.

---

## Estructura del Proyecto

```text
├── .github/workflows/   # Automatización de build y despliegue en GitHub Pages
├── public/              # Modelos 3D (.glb / .gltf) y recursos estáticos
├── src/
│   ├── components/      # Componentes de interfaz (Header, Timeline, Contacto, etc.)
│   ├── models/          # Escenas 3D de modelos importados (Avatar, MediaPlayer)
│   ├── three/           # Escenas procedurales con TSL/WebGPU (Background3D, Sobremi, SkillsRack3D)
│   ├── routes/          # Rutas de TanStack Router (__root.jsx, index.jsx)
│   ├── router.tsx       # Configuración dinámica del enrutador
│   └── styles.css       # Sistema de diseño y estilos globales
└── vite.config.ts       # Configuración condicional de Vite, TanStack Start y Nitro
```

---

## Instalación y Desarrollo Local

Asegúrate de tener instalado **Node.js** (v20 o superior) y **npm**:

```bash
# 1. Clonar el repositorio
git clone [https://github.com/](https://github.com/)<tu-usuario>/discman-portfolio-playback.git
cd discman-portfolio-playback

# 2. Instalar dependencias
npm install

# 3. Iniciar servidor de desarrollo (http://localhost:3000/)
npm run dev
```

---

## Compilación y Despliegue

El proyecto está configurado para compilar de forma estática con ruta base `/discman-portfolio-playback/` al ejecutar el *build* de producción:

```bash
npm run build
```

Cada *push* a la rama `main` ejecuta automáticamente el flujo de **GitHub Actions** para publicar la versión actualizada en **GitHub Pages**.
