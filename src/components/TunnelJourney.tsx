import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PROFILE } from '../data/portfolio';
import { DieCutStickers, type DieCutStickersHandle } from './DieCutStickers';
import { FlightNotes, animateNotes } from './FlightNotes';
import { randomStream } from '../utils/seed';
import { corridor } from './Corridor';
import { buildAstronaut, buildHorizon } from './Astronaut';
import './journey.css';

interface TunnelJourneyProps {
  onSupport: (supported: boolean) => void;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// Builds the precision-machined Crystal Shader Engine Core:
// translucent refractive icosahedron, glowing octahedron plasma heart,
// 8 exploding crystal armor plates, and 3 counter-rotating titanium gimbal rings.
function buildEngineCore(isMobile: boolean) {
  const root = new THREE.Group();

  const titanium = new THREE.MeshStandardMaterial({
    color: 0x38435e,
    metalness: 0.92,
    roughness: 0.2,
    envMapIntensity: 1.5,
  });

  const brightMetal = new THREE.MeshStandardMaterial({
    color: 0xc8d8ff,
    metalness: 0.96,
    roughness: 0.14,
    envMapIntensity: 1.6,
  });

  const cobaltGlow = new THREE.MeshStandardMaterial({
    color: 0x3a6cff,
    emissive: 0x2150ff,
    emissiveIntensity: 1.65,
    roughness: 0.2,
    metalness: 0.4,
  });

  const aquaGlow = new THREE.MeshBasicMaterial({
    color: 0x5ef0ff,
  });

  // Outer refractive crystal icosahedron (skip expensive double-pass transmission on mobile GPUs)
  const prismGeo = new THREE.IcosahedronGeometry(1.16, 0);
  const prismMat = isMobile
    ? new THREE.MeshPhysicalMaterial({
        color: 0xaad4ff,
        metalness: 0.12,
        roughness: 0.08,
        transparent: true,
        opacity: 0.52,
        iridescence: 0.9,
        iridescenceIOR: 1.38,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        envMapIntensity: 1.6,
      })
    : new THREE.MeshPhysicalMaterial({
        color: 0xdceeff,
        metalness: 0.04,
        roughness: 0.04,
        transmission: 0.88,
        thickness: 2.2,
        ior: 1.62,
        iridescence: 0.95,
        iridescenceIOR: 1.38,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        attenuationColor: new THREE.Color(0x2856ff),
        attenuationDistance: 2.6,
        envMapIntensity: 1.85,
      });
  const prism = new THREE.Mesh(prismGeo, prismMat);
  root.add(prism);

  // Crisp glowing optical facet edges framing the crystal core
  const prismEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(prismGeo),
    new THREE.LineBasicMaterial({ color: 0x8ef3ff, transparent: true, opacity: 0.9 }),
  );
  prism.add(prismEdges);

  // Inner suspended energy octahedron (plasma kernel)
  const heartGeo = new THREE.OctahedronGeometry(0.56, 0);
  const heartMat = new THREE.MeshStandardMaterial({
    color: 0x7ef2ff,
    emissive: 0x2c6eff,
    emissiveIntensity: 2.4,
    roughness: 0.15,
    metalness: 0.25,
  });
  const heart = new THREE.Mesh(heartGeo, heartMat);
  root.add(heart);

  // Delicate outer wireframe cage around the plasma kernel
  const cage = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.OctahedronGeometry(0.84, 0)),
    new THREE.LineBasicMaterial({ color: 0xc299ff, transparent: true, opacity: 0.85 }),
  );
  heart.add(cage);

  // 8 exploding tetrahedral armor plates positioned along the 8 octant vectors
  const plateGeo = new RoundedBoxGeometry(0.46, 0.09, 0.46, 2, 0.025);
  const plateTipGeo = new THREE.OctahedronGeometry(0.11, 0);
  const plates: { mesh: THREE.Group; dir: THREE.Vector3; baseR: number }[] = [];
  for (let i = 0; i < 8; i++) {
    const sx = i & 1 ? 1 : -1;
    const sy = i & 2 ? 1 : -1;
    const sz = i & 4 ? 1 : -1;
    const dir = new THREE.Vector3(sx, sy, sz).normalize();
    const group = new THREE.Group();
    const plate = new THREE.Mesh(plateGeo, titanium);
    const tip = new THREE.Mesh(plateTipGeo, i % 2 === 0 ? cobaltGlow : aquaGlow);
    tip.position.y = 0.11;
    group.add(plate, tip);
    group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    group.position.copy(dir).multiplyScalar(1.36);
    root.add(group);
    plates.push({ mesh: group, dir, baseR: 1.36 });
  }

  // Ring 1 — Outer titanium vernier gimbal with 24 instanced tick markers + 4 beacons
  const outerRing = new THREE.Group();
  const outerTorus = new THREE.Mesh(new THREE.TorusGeometry(2.58, 0.068, 16, 128), titanium);
  outerRing.add(outerTorus);
  const outerTrim = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.018, 10, 128), brightMetal);
  outerRing.add(outerTrim);

  const tickCount = 24;
  const tickGeo = new THREE.BoxGeometry(0.035, 0.18, 0.08);
  const ticks = new THREE.InstancedMesh(tickGeo, brightMetal, tickCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < tickCount; i++) {
    const a = (i / tickCount) * Math.PI * 2;
    const len = i % 6 === 0 ? 1.45 : 0.72;
    dummy.position.set(Math.cos(a) * 2.42, Math.sin(a) * 2.42, 0);
    dummy.rotation.set(0, 0, a - Math.PI * 0.5);
    dummy.scale.set(1, len, 1);
    dummy.updateMatrix();
    ticks.setMatrixAt(i, dummy.matrix);
  }
  ticks.instanceMatrix.needsUpdate = true;
  outerRing.add(ticks);

  const beaconGeo = new THREE.SphereGeometry(0.095, 16, 16);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const beacon = new THREE.Mesh(beaconGeo, i % 2 === 0 ? aquaGlow : cobaltGlow);
    beacon.position.set(Math.cos(a) * 2.58, Math.sin(a) * 2.58, 0);
    outerRing.add(beacon);
  }
  root.add(outerRing);

  // Ring 2 — Middle cobalt gyro ring
  const midRing = new THREE.Group();
  midRing.add(new THREE.Mesh(new THREE.TorusGeometry(2.08, 0.042, 14, 120), cobaltGlow));
  const midBand = new THREE.Mesh(
    new THREE.TorusGeometry(2.08, 0.072, 10, 120, Math.PI * 0.42),
    titanium,
  );
  const midBand2 = midBand.clone();
  midBand2.rotation.z = Math.PI;
  midRing.add(midBand, midBand2);
  root.add(midRing);

  // Ring 3 — Inner razor aqua optical ring
  const innerRing = new THREE.Group();
  innerRing.add(new THREE.Mesh(new THREE.TorusGeometry(1.66, 0.022, 12, 110), aquaGlow));
  const innerArc = new THREE.Mesh(
    new THREE.TorusGeometry(1.74, 0.036, 10, 48, Math.PI * 0.35),
    brightMetal,
  );
  const innerArc2 = innerArc.clone();
  innerArc2.rotation.z = Math.PI;
  innerRing.add(innerArc, innerArc2);
  root.add(innerRing);

  return { root, prism, heart, plates, outerRing, midRing, innerRing, prismMat, heartMat };
}

export default function TunnelJourney({ onSupport }: TunnelJourneyProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const notesRef = useRef<HTMLDivElement>(null);
  const finaleRef = useRef<HTMLDivElement>(null);
  const stickersRef = useRef<DieCutStickersHandle>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const sticky = stickyRef.current;
    const canvas = canvasRef.current;
    if (!section || !sticky || !canvas) return;

    const drawNotes = animateNotes(notesRef.current!);
    const random = randomStream(7);
    let arrival = 0;
    let currentP = 0;
    let targetP = 0;
    let inView = false;
    const pointerNDC = new THREE.Vector2(0, 0);

    const w0 = canvas.clientWidth || window.innerWidth;
    const h0 = canvas.clientHeight || window.innerHeight;

    const mobileAA = matchMedia('(max-width:820px), (pointer:coarse)').matches;
    const context = canvas.getContext('webgl2', {
      antialias: mobileAA,
      powerPreference: 'high-performance',
    });
    if (!context || !context.getExtension('EXT_color_buffer_float')) {
      onSupport(false);
      return;
    }
    function lost() {
      onSupport(false);
    }
    canvas.addEventListener('webglcontextlost', lost);

    const isMobile =
      window.innerWidth <= 820 || window.matchMedia('(hover: none), (pointer: coarse)').matches;
    const renderer = new THREE.WebGLRenderer({
      context,
      canvas,
      antialias: mobileAA,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(
      isMobile
        ? Math.min(window.devicePixelRatio, 1.35, Math.sqrt(720000 / Math.max(1, w0 * h0)))
        : Math.min(window.devicePixelRatio, 1.35, Math.sqrt(1550000 / Math.max(1, w0 * h0))),
    );
    renderer.setSize(w0, h0, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.86;

    const scene = new THREE.Scene();
    const bgColor = new THREE.Color(0x050919);
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2(0x050919, 0.017);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const envTarget = pmrem.fromScene(room, 0.04);
    room.dispose();
    scene.environment = envTarget.texture;
    scene.environmentIntensity = 0.45;

    const camera = new THREE.PerspectiveCamera(44, w0 / h0, 0.1, 200);
    camera.position.set(0, 0.3, 8.6);

    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloomPass = new UnrealBloomPass(new THREE.Vector2(w0, h0), 0.18, 0.34, 0.78);
    composer.addPass(bloomPass);
    const antialiasPass = new ShaderPass(FXAAShader);
    const updateTexelSize = (w: number, h: number) =>
      antialiasPass.uniforms.resolution.value.set(
        1 / (w * renderer.getPixelRatio()),
        1 / (h * renderer.getPixelRatio()),
      );
    updateTexelSize(w0, h0);
    composer.addPass(antialiasPass);
    composer.addPass(new OutputPass());

    // Sculpted cinematic studio lighting
    scene.add(new THREE.HemisphereLight(0xdce8ff, 0x0a0f24, 0.55));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(6, 9, 8);
    scene.add(keyLight);
    const rimAqua = new THREE.PointLight(0x36e6ff, 34, 52, 1.4);
    rimAqua.position.set(-6, 3, -2);
    scene.add(rimAqua);
    const rimViolet = new THREE.PointLight(0x9a6bff, 28, 52, 1.4);
    rimViolet.position.set(6, -3, 3);
    scene.add(rimViolet);
    const coreGlowLight = new THREE.PointLight(0x336aff, 24, 20, 1.6);
    scene.add(coreGlowLight);

    // Centerpiece: Crystal Shader Engine Core
    const core = buildEngineCore(isMobile);
    scene.add(core.root);

    const pilot = buildAstronaut(isMobile);
    const horizon = buildHorizon();
    scene.add(pilot.root, horizon);
    const signal = new THREE.Vector3();
    const palm = new THREE.Object3D();
    palm.position.set(2.13, 1.26, 0.26);
    pilot.root.add(palm);

    // Stage 2: Background architectural trusses (reusing Corridor.ts cleanly)
    const passage = corridor();
    scene.add(passage.root);

    // Stage 2: Instanced GPU Compute Shard Constellation
    const shardCount = isMobile ? 36 : 140;
    const shardGeo = new RoundedBoxGeometry(0.18, 0.18, 0.18, 1, 0.035);
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xaed4ff,
      metalness: 0.85,
      roughness: 0.18,
      emissive: 0x1c45dc,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0,
    });
    const shardField = new THREE.InstancedMesh(shardGeo, shardMat, shardCount);
    const shardData: {
      theta: number;
      phi: number;
      radius: number;
      speed: number;
      spin: number;
      scale: number;
    }[] = [];
    for (let i = 0; i < shardCount; i++) {
      // Golden-angle spiral distribution for an organic mathematical shell
      const tNorm = (i + 0.5) / shardCount;
      const phi = Math.acos(1 - 2 * tNorm);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      shardData.push({
        theta,
        phi,
        radius: 3.1 + random() * 2.9,
        speed: 0.18 + random() * 0.34,
        spin: 0.6 + random() * 1.8,
        scale: 0.55 + random() * 1.25,
      });
    }
    scene.add(shardField);

    // Stage 3: Live GPU Vertex-Wave Mathematical Surface (100% GPU vertex shader — zero CPU loop)
    const waveSegs = isMobile ? 22 : 48;
    const waveGeo = new THREE.PlaneGeometry(46, 46, waveSegs, waveSegs);
    waveGeo.rotateX(-Math.PI / 2);
    const waveUniforms = {
      uTime: { value: 0 },
      uWaveW: { value: 0 },
    };
    const waveVert = /* glsl */ `
      uniform float uTime;
      uniform float uWaveW;
      void main() {
        vec3 p = position;
        float dist = length(p.xz);
        float ripple = sin(dist * 0.52 - uTime * 2.2) * exp(-dist * 0.05) * 1.45;
        float swell = cos(p.x * 0.22 + uTime * 0.9) * sin(p.z * 0.22 - uTime * 0.7) * 0.52;
        p.y += (ripple + swell) * uWaveW;
        gl_PointSize = 2.6;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `;
    const waveMat = new THREE.ShaderMaterial({
      uniforms: {
        ...waveUniforms,
        uColor: { value: new THREE.Color(0x3b8eff) },
        uOpacity: { value: 0 },
      },
      vertexShader: waveVert,
      fragmentShader: `uniform vec3 uColor; uniform float uOpacity; void main() { gl_FragColor = vec4(uColor, uOpacity); }`,
      wireframe: true,
      transparent: true,
      depthWrite: false,
    });
    const waveMesh = new THREE.Mesh(waveGeo, waveMat);
    waveMesh.position.set(0, -3.55, -2);
    scene.add(waveMesh);

    const wavePointsMat = new THREE.ShaderMaterial({
      uniforms: {
        ...waveUniforms,
        uColor: { value: new THREE.Color(0x7ef6ff) },
        uOpacity: { value: 0 },
      },
      vertexShader: waveVert,
      fragmentShader: `uniform vec3 uColor; uniform float uOpacity; void main() { gl_FragColor = vec4(uColor, uOpacity); }`,
      transparent: true,
      depthWrite: false,
    });
    const wavePoints = new THREE.Points(waveGeo, wavePointsMat);
    wavePoints.position.copy(waveMesh.position);
    scene.add(wavePoints);

    // Stage 3/4: Expanding precision optical shockwave rings
    const pulseGroup = new THREE.Group();
    const pulseRingGeo = new THREE.TorusGeometry(3.6, 0.08, 12, 96);
    const pulseMat = new THREE.MeshBasicMaterial({
      color: 0xd8e8ff,
      transparent: true,
      opacity: 0,
    });
    const pulseRings: THREE.Mesh[] = [];
    const pulseCount = isMobile ? 4 : 6;
    for (let i = 0; i < pulseCount; i++) {
      const m = new THREE.Mesh(pulseRingGeo, pulseMat);
      m.position.z = -i * 6.5;
      pulseGroup.add(m);
      pulseRings.push(m);
    }
    scene.add(pulseGroup);

    // Ambient crisp starfield
    const starCount = isMobile ? 550 : 1200;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (random() - 0.5) * 44;
      starPos[i * 3 + 1] = (random() - 0.5) * 32;
      starPos[i * 3 + 2] = -random() * 39 - 6;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xdce8ff,
      size: 0.074,
      transparent: true,
      opacity: 0.65,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    scene.traverse((child) => {
      if (
        child instanceof THREE.Mesh &&
        !(child instanceof THREE.InstancedMesh) &&
        child.material.transparent
      ) {
        child.material.depthWrite = false;
      }
    });

    const smoothPtr = new THREE.Vector2(0, 0);
    let targetArrival = 0;
    const computeScroll = () => {
      const rect = section.getBoundingClientRect();
      const total = Math.max(1, section.offsetHeight - sticky.offsetHeight);
      targetP = Math.max(0, Math.min(1, -rect.top / total));

      const h = sticky.offsetHeight;
      const rise = Math.max(0, rect.top);
      // Wait until the 3D section enters cleanly below "From code to orbit." before unfolding.
      targetArrival = 1 - Math.min(1, rise / (h * 0.68));
      const nextInView = rect.top < h * 0.92 && rect.bottom > -140;
      if (nextInView && !inView) {
        inView = true;
        resumeTick();
      } else {
        inView = nextInView;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      pointerNDC.x = (e.clientX / Math.max(window.innerWidth, 1)) * 2 - 1;
      pointerNDC.y = -(e.clientY / Math.max(window.innerHeight, 1)) * 2 + 1;
    };

    window.addEventListener('scroll', computeScroll, { passive: true });
    window.addEventListener('resize', computeScroll);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    computeScroll();
    currentP = targetP;
    arrival = targetArrival;

    const layout = new ResizeObserver(computeScroll);
    layout.observe(document.querySelector('main')!);

    const onResize = () => {
      const w = canvas.clientWidth || window.innerWidth;
      const h = canvas.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      composer.setSize(w, h);
      updateTexelSize(w, h);
    };
    const vv = window.visualViewport;
    if (vv) vv.addEventListener('resize', onResize);
    window.addEventListener('resize', onResize);

    const darkColor = new THREE.Color(0x050919);
    const dusk = new THREE.Color(0x062538);
    const cobaltBg = new THREE.Color(0x162fa8);
    const dummy = new THREE.Object3D();
    let rafId = 0;
    let t = 0;
    let previous = performance.now();

    function resumeTick() {
      if (!rafId && inView && !document.hidden && !document.querySelector('dialog[open]')) {
        previous = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    }

    const tick = () => {
      rafId = 0;
      if (!inView || document.hidden || document.querySelector('dialog[open]')) return;
      rafId = requestAnimationFrame(tick);

      const now = performance.now();
      const dt = Math.min(0.085, (now - previous) / 1000);
      previous = now;
      t += dt;

      currentP += (targetP - currentP) * (1 - Math.exp(-dt * 5.2));
      arrival += (targetArrival - arrival) * (1 - Math.exp(-dt * 5.4));
      smoothPtr.lerp(pointerNDC, 1 - Math.exp(-dt * 4.5));

      // GPU-safe unfolding reveal: desktop uses curved Bezier path, mobile uses native inset()
      // and snaps cleanly to true edge-to-edge fullscreen once arrived (>= 0.92).
      const lockThreshold = isMobile ? 0.92 : 0.999;
      if (arrival < lockThreshold) {
        const open = smoothstep(0, 1, arrival);
        const flex = 1 - open;
        if (isMobile) {
          const insetY = (flex * 8).toFixed(2);
          const insetX = (flex * 5).toFixed(2);
          const roundPx = Math.round(flex * 26);
          sticky.style.clipPath = `inset(${insetY}% ${insetX}% round ${roundPx}px)`;
          sticky.style.transform = `translateZ(0) scale(${(1 - flex * 0.04).toFixed(3)})`;
        } else {
          const w = sticky.offsetWidth;
          const h = sticky.offsetHeight;
          const left = w * (0.028 * flex);
          const right = w * (1 - 0.26 * flex);
          const top = h * 0.085 * flex;
          const bend = h * 0.085 * flex;
          const r = Math.min(24, w * 0.03);
          sticky.style.clipPath = `path("M ${left + r} ${top + bend} Q ${w * 0.52} ${top - bend} ${right - r} ${top} Q ${right} ${top} ${right} ${top + r} Q ${right - bend * 0.47} ${h * 0.5} ${right - r * 0.2} ${h - r - bend} Q ${right} ${h - bend} ${right - r} ${h - bend} Q ${w * 0.45} ${h - bend * 0.75} ${left + r} ${h} Q ${left} ${h} ${left} ${h - r} Q ${left + bend * 0.7} ${h * 0.4} ${left} ${top + r + bend} Q ${left} ${top + bend} ${left + r} ${top + bend} Z")`;
          sticky.style.transform = `perspective(1500px) rotateX(${(-10 * flex).toFixed(2)}deg) rotateY(${(-9 * flex).toFixed(2)}deg)`;
        }
        sticky.style.setProperty('--iris-glow', String(flex * Math.min(1, open * 2.4)));
      } else {
        sticky.style.clipPath = 'none';
        sticky.style.transform = 'translateZ(0)';
        sticky.style.setProperty('--iris-glow', '0');
      }

      // Phase weights across the 4 chapters
      const introW = 1 - smoothstep(0.11, 0.24, currentP);
      const explodeW = smoothstep(0.16, 0.34, currentP) * (1 - smoothstep(0.66, 0.84, currentP));
      const tunnelW = smoothstep(0.14, 0.26, currentP) * (1 - smoothstep(0.7, 0.82, currentP));
      const waveW = smoothstep(0.36, 0.52, currentP) * (1 - smoothstep(0.78, 0.9, currentP));
      const pulseW = smoothstep(0.66, 0.74, currentP) * (1 - smoothstep(0.84, 0.92, currentP));
      const finaleW = smoothstep(0.81, 0.91, currentP);
      const aurora = smoothstep(0.32, 0.5, currentP) * (1 - smoothstep(0.58, 0.72, currentP));

      passage.update(currentP, t, tunnelW * 0.4, pulseW, aurora);
      drawNotes(currentP, smoothstep(0.62, 1, arrival));

      const finOp = smoothstep(0.859, 0.939, currentP);
      if (finaleRef.current) {
        finaleRef.current.style.opacity = String(finOp);
        finaleRef.current.style.transform = `translate3d(0, ${(1 - finOp) * 44}px, 0)`;
      }
      stickersRef.current?.update(smoothstep(0.86, 0.97, currentP), t);

      bloomPass.strength = 0.14 + explodeW * 0.1 + pulseW * 0.14;

      // Dynamic background blend
      bgColor.copy(darkColor).lerp(cobaltBg, pulseW * 0.92);
      if (aurora > 0) bgColor.lerp(dusk, aurora * 0.9);
      scene.background = bgColor;
      (scene.fog as THREE.FogExp2).color.copy(bgColor);

      const easeArrive = 1 - Math.pow(1 - Math.max(0, Math.min(1, arrival)), 3);
      const settle = smoothstep(0.32, 0.96, arrival);
      const pop = 0.72 + 0.28 * easeArrive;

      const portrait = camera.aspect <= 1;
      const release = smoothstep(0.107, 0.255, currentP);
      const pilotScale = portrait
        ? Math.min(0.59, camera.aspect * 1.07)
        : Math.min(1.02, camera.aspect * 0.566);
      const scale = pilotScale * (0.1 + 0.9 * smoothstep(0.02, 0.87, arrival)) * (1 - release * 0.47);
      const sway = Math.sin(t * 0.71);
      pilot.root.visible = release < 1;
      horizon.visible = pilot.root.visible;
      if (pilot.root.visible) {
        pilot.root.scale.setScalar(scale);
        pilot.root.rotation.set(
          -0.07 + smoothPtr.y * 0.07,
          0.1 + smoothPtr.x * 0.12 + release * 0.54,
          -0.23 + 0.054 * sway - 0.42 * release,
        );
        pilot.root.position.set(
          (portrait ? -0.14 : -1.82 * camera.aspect) * settle +
            (portrait ? 0.06 : 0.1) * smoothPtr.x -
            release * (portrait ? 4.6 : camera.aspect * 4),
          (portrait ? 1.21 : 0.1) * settle + 0.085 * sway + 0.1 * smoothPtr.y + release * 1.7,
          -release * 2.2,
        );
        pilot.update(t, smoothPtr.x, smoothPtr.y, release);
        palm.getWorldPosition(signal);
        // The astronaut drifts away independently once the object is released.
        signal.x += release * (portrait ? 4.6 : camera.aspect * 4);
        signal.z += release * 2.2;
        signal.y -= release * 0.85;
        horizon.material.uniforms.aspect.value = camera.aspect;
        horizon.material.uniforms.opacity.value = 1 - release;
        horizon.material.uniforms.offset.value = 0.22 * release + smoothPtr.y * 0.022 + currentP * 0.51;
      }

      // The satellite leaves the astronaut's palm and becomes the next chapter.
      const mobileScale = portrait
        ? Math.min(0.58, 0.97 * camera.aspect)
        : Math.min(1.05, camera.aspect * 0.68);
      const coreScale = pop * mobileScale * (1 - finaleW * 0.28);
      core.root.scale.setScalar(THREE.MathUtils.lerp(0.199 * pilotScale, coreScale, release));
      const orbitSide = 1 - 2 * smoothstep(0.34, 0.46, currentP) + 2 * smoothstep(0.57, 0.7, currentP);
      const targetX = portrait ? 0 : 2.09 * camera.aspect * orbitSide * (1 - finaleW);
      const targetY = portrait ? 1.43 * (1 - finaleW) : 0.1 * waveW;
      core.root.position.set(
        THREE.MathUtils.lerp(signal.x, targetX + smoothPtr.x * 0.22, release),
        THREE.MathUtils.lerp(
          signal.y + 0.07 * Math.cos(2 * t),
          targetY + smoothPtr.y * 0.16 + 0.12 * Math.sin(t * 1.2),
          release,
        ),
        THREE.MathUtils.lerp(signal.z, 0, release),
      );
      coreGlowLight.position.copy(core.root.position);
      coreGlowLight.intensity = THREE.MathUtils.lerp(
        1.7 * pilotScale,
        22 + Math.sin(t * 2.8) * 6 + pulseW * 18,
        release,
      );

      // Explode / reassemble animation
      const pulseBeat = 1 + Math.sin(t * 2.6) * 0.055 + Math.hypot(smoothPtr.x, smoothPtr.y) * 0.08;
      core.heart.scale.setScalar(pulseBeat * (1 + explodeW * 0.22));
      core.heart.rotation.y = -t * 0.9;
      core.heart.rotation.x = t * 0.55;
      core.heartMat.emissiveIntensity = 2.0 + Math.sin(t * 3.1) * 0.45 + pulseW * 1.1;

      core.prism.rotation.y = t * 0.34 + currentP * Math.PI * 2.4;
      core.prism.rotation.x = t * 0.22 + smoothPtr.y * 0.35;
      core.prism.scale.setScalar(1 + explodeW * 0.22);

      const plateSpread = explodeW * 1.55 + Math.sin(t * 1.6) * 0.04;
      for (let i = 0; i < core.plates.length; i++) {
        const pl = core.plates[i];
        pl.mesh.position.copy(pl.dir).multiplyScalar(pl.baseR + plateSpread);
        pl.mesh.rotation.y = explodeW * 0.9;
      }

      // Precision counter-rotating gyroscope gimbals + pointer magnetism
      core.outerRing.scale.setScalar(1 + explodeW * 0.34);
      core.outerRing.rotation.x = 0.42 + t * 0.28 + currentP * 2.2 + smoothPtr.y * 0.36;
      core.outerRing.rotation.y = -t * 0.22 + smoothPtr.x * 0.42;

      core.midRing.scale.setScalar(1 + explodeW * 0.24);
      core.midRing.rotation.x = -0.64 - t * 0.48 + smoothPtr.y * 0.25;
      core.midRing.rotation.z = t * 0.36 + currentP * 3.4;

      core.innerRing.scale.setScalar(1 + explodeW * 0.14);
      core.innerRing.rotation.y = t * 0.78 - smoothPtr.x * 0.3;
      core.innerRing.rotation.x = t * 0.44 + currentP * 4.2;

      // Orbiting GPU compute shard field
      const shardAlpha = Math.max(explodeW * 0.63, waveW * 0.41);
      shardField.visible = shardAlpha > 0.02;
      shardMat.opacity = shardAlpha;
      if (shardField.visible) {
        for (let i = 0; i < shardCount; i++) {
          const s = shardData[i];
          const theta = s.theta + t * s.speed + currentP * 3.6;
          const r = s.radius * (0.68 + explodeW * 0.56);
          dummy.position.set(
            core.root.position.x + Math.sin(s.phi) * Math.cos(theta) * r,
            core.root.position.y + Math.cos(s.phi) * r * 0.72,
            Math.sin(s.phi) * Math.sin(theta) * r,
          );
          dummy.rotation.set(t * s.spin, theta, t * s.spin * 0.6);
          dummy.scale.setScalar(s.scale * shardAlpha);
          dummy.updateMatrix();
          shardField.setMatrixAt(i, dummy.matrix);
        }
        shardField.instanceMatrix.needsUpdate = true;
      }

      // Live mathematical vertex-wave heightfield computed on GPU
      waveMesh.visible = wavePoints.visible = waveW > 0.015;
      waveMat.uniforms.uOpacity.value = waveW * 0.28;
      wavePointsMat.uniforms.uOpacity.value = waveW * 0.72;
      if (waveMesh.visible) {
        waveUniforms.uTime.value = t;
        waveUniforms.uWaveW.value = waveW;
        waveMesh.rotation.y = wavePoints.rotation.y = currentP * 0.45 + smoothPtr.x * 0.08;
      }

      // Expanding optical shockwave pulse rings
      pulseGroup.visible = pulseW > 0.015;
      pulseMat.opacity = pulseW * 0.85;
      if (pulseGroup.visible) {
        pulseRings.forEach((hr, i) => {
          const z = -((i * 6.5 - ((t * 28 + currentP * 60) % 39) + 39) % 39) + 8;
          hr.position.z = z;
          hr.scale.setScalar(0.55 + (1 - Math.abs(z) / 39) * 0.95);
        });
      }

      stars.position.z = (currentP * 24) % 18;

      // Smooth cinematic dolly-in + pointer parallax orbit
      const targetFov = 44 + explodeW * 8 + pulseW * 18;
      camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-dt * 4.8));
      camera.updateProjectionMatrix();

      const dollyBack = (1 - easeArrive) * 4.2 * introW;
      const camZ = 8.6 + dollyBack + explodeW * 1.2 + waveW * 1.4 - finaleW * 0.8;
      camera.position.z += (camZ - camera.position.z) * (1 - Math.exp(-dt * 4.6));
      camera.position.x = Math.sin(t * 0.36) * 0.3 + smoothPtr.x * 0.42;
      camera.position.y = 0.28 + waveW * 1.1 + Math.cos(t * 0.32) * 0.16 + smoothPtr.y * 0.24;
      camera.lookAt(core.root.position.x * 0.14 * release, core.root.position.y * 0.08 * release, 0);

      canvas.style.opacity = String(1 - finOp * 0.68);
      if (isMobile) {
        renderer.render(scene, camera);
      } else {
        composer.render();
      }
    };

    document.addEventListener('visibilitychange', resumeTick);
    resumeTick();

    return () => {
      document.removeEventListener('visibilitychange', resumeTick);
      layout.disconnect();
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('webglcontextlost', lost);
      window.removeEventListener('scroll', computeScroll);
      window.removeEventListener('resize', computeScroll);
      window.removeEventListener('pointermove', onPointerMove);
      if (vv) vv.removeEventListener('resize', onResize);
      window.removeEventListener('resize', onResize);
      scene.traverse((object) => {
        if (object instanceof THREE.InstancedMesh) object.dispose();
        if (
          object instanceof THREE.Mesh ||
          object instanceof THREE.Points ||
          object instanceof THREE.Line ||
          object instanceof THREE.LineSegments
        ) {
          object.geometry.dispose();
          for (const mat of [object.material].flat()) mat.dispose();
        }
      });
      antialiasPass.dispose();
      bloomPass.dispose();
      envTarget.dispose();
      pmrem.dispose();
      composer.dispose();
      renderer.dispose();
    };
  }, [onSupport]);

  return (
    <section ref={sectionRef} className="journey-section">
      <a className="skip-flight" href="#contact">
        Skip to contact
      </a>
      <div ref={stickyRef} className="journey-sticky">
        <canvas aria-hidden="true" ref={canvasRef} className="journey-canvas" />
        <div className="journey-vignette" />

        <FlightNotes ref={notesRef} />
        <DieCutStickers ref={stickersRef} />

        <div ref={finaleRef} className="journey-finale">
          <p className="small journey-finale-eyebrow">{PROFILE.journey.finalSmall}</p>
          <h2 className="journey-finale-heading">
            {PROFILE.journey.finalBig.map((line) => (
              <span key={line} style={{ display: 'block' }}>
                {line}
              </span>
            ))}
          </h2>
        </div>
      </div>
    </section>
  );
}
