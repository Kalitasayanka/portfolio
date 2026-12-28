import { FrameBudget } from './FrameBudget';
import { JourneyAtmospherePass } from './AtmospherePost';
import { PROFILE } from '../data/portfolio';
import { flightParticles } from './FlightParticles';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/examples/jsm/shaders/FXAAShader.js';
import { narrowScreen } from './Kinetic';
import { Kinetic, Cascade } from './Kinetic';
import { reducedMotion } from './motionPreference';
import { useEffect, useRef } from 'react';
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { FlightFinale } from './FlightFinale';
import { DieCutStickers, type DieCutStickersHandle } from './DieCutStickers';
import { randomStream } from '../utils/seed';
import { corridor } from './Corridor';
import { buildAstronaut, buildHorizon } from './Astronaut';
import { flightScene } from './FlightScene';

const ease = (a: number, b: number, t: number) => T.MathUtils.smoothstep(t, a, b);
const mix = T.MathUtils.lerp;

export default function TunnelJourney({
  onSupport,
  onReady,
}: {
  onSupport: (supported: boolean) => void;
  onReady?: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  const stickers = useRef<DieCutStickersHandle>(null);
  useEffect(() => {
    const section = ref.current!;
    const sticky = section.querySelector<HTMLElement>('.journey-sticky')!;
    const footer = document.querySelector('footer')!;
    const device = section.querySelector<HTMLElement>('.flight-device')!;
    const canvas = section.querySelector('canvas')!;
    const title = section.querySelector<HTMLElement>('.flight-title:not(.flight-title-end)')!;
    const titleEnd = section.querySelector<HTMLElement>('.flight-title-end')!;
    const finale = section.querySelector<HTMLElement>('.journey-finale')!;
    const reduced = reducedMotion;
    const mobile = matchMedia('(max-width:820px), (pointer:coarse)').matches;
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false });
    if (!gl) {
      onSupport(false);
      return;
    }
    const renderer = new T.WebGLRenderer({ canvas, context: gl });
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    const scene = new T.Scene();
    const fog = new T.FogExp2(0x020612, 0.007);
    scene.fog = fog;
    const camera = new T.PerspectiveCamera(41, 1, 0.1, 160);
    camera.position.z = 8;
    const env = new T.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    const texture = env.fromScene(room, 0.045);
    room.dispose();
    env.dispose();
    scene.environment = texture.texture;
    scene.environmentIntensity = 0.49;
    const composer = new EffectComposer(renderer);
    const atmosphere = new JourneyAtmospherePass(mobile);
    const bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.38, 0.35, 0.82);
    const output = new OutputPass();
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(atmosphere);
    composer.addPass(bloom);
    composer.addPass(output);
    const aa = new ShaderPass(FXAAShader);
    composer.addPass(aa);
    const backdrop = flightScene();
    const particles = flightParticles(mobile);
    scene.add(particles.points);
    const pilot = buildAstronaut(mobile);
    const earth = buildHorizon();
    const tunnel = corridor();
    const key = new T.DirectionalLight(0xe7f5ff, 2.04);
    key.position.set(-4, 5.5, 3.6);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    key.castShadow = true;
    const shadowSize = mobile ? 512 : 1024;
    key.shadow.mapSize.set(shadowSize, shadowSize);
    Object.assign(key.shadow.camera, {
      left: -3.2,
      right: 3.2,
      bottom: -3.4,
      top: 3.4,
      near: 0.1,
      far: 16,
    });
    key.shadow.camera.updateProjectionMatrix();
    key.shadow.bias = -0.00024;
    key.shadow.normalBias = 0.012;
    pilot.root.traverse((part) => {
      if (part instanceof T.Mesh) {
        part.castShadow = true;
        part.receiveShadow = true;
      }
    });
    const rim = new T.DirectionalLight(0xd5ecff, 3.75);
    rim.position.set(2, 4, -3);
    const fill = new T.HemisphereLight(0xe2edff, 0x8dafda, 0.57);
    scene.add(backdrop.mesh, pilot.root, earth, tunnel.root, tunnel.lamp, key, rim, fill);

    // Irregular, reflective fragments peel away from the centre on the final cut.
    const random = randomStream(244);
    const glass = new T.MeshStandardMaterial({
      color: 0xdbe5ff,
      emissive: 0x121730,
      depthWrite: false,
      metalness: 0.98,
      roughness: 0.095,
      side: T.DoubleSide,
      transparent: true,
    });
    const triangles = new T.OctahedronGeometry(1);
    const scatter = new T.InstancedMesh(triangles, glass, mobile ? 68 : 148);
    const parts = Array.from({ length: scatter.count }, (_, i) => ({
      angle: i * 2.39996,
      r: 0.15 + random() * 1.3,
      z: random() * 5,
      spin: random() * 6.28,
      size: random() * 0.27 + 0.095,
    }));
    scatter.frustumCulled = false;
    scene.add(scatter);
    for (let i = 0; i < scatter.count; i++)
      scatter.setColorAt(i, new T.Color([0x67ccff, 0x918aff, 0xd4f4ff, 0xffa0fc][i % 4]));
    const dummy = new T.Object3D();
    const mouse = new T.Vector2(),
      cursor = new T.Vector2();
    let width = 1,
      height = 1,
      top = 0,
      length = 1,
      frame = 0,
      previous = 0,
      arrival = 0,
      waveAmt = 0,
      time = 0;
    const budget = new FrameBudget();
    let bufferHeight = 0;
    let phase = 0,
      prevPhase = 0,
      prevCursorX = 0,
      prevCursorY = 0,
      shown = false;
    function measure() {
      // Browser chrome can animate through dozens of heights during a single swipe.
      // Keep the render targets stable and update camera aspect for each visible height.
      const resized =
        width !== sticky.clientWidth ||
        Math.abs(sticky.clientHeight - bufferHeight) > (mobile ? 128 : 0);
      width = sticky.clientWidth;
      height = sticky.clientHeight;
      section.style.height = 'calc(100% + ' + Math.min(height, footer.offsetHeight) + 'px)';
      top = section.getBoundingClientRect().top + scrollY;
      length = Math.max(1, section.parentElement!.offsetHeight - height * 1.46);
      if (!resized) {
        schedule();
        return;
      }
      bufferHeight = height;
      setBuffer();
      schedule();
    }
    function setBuffer() {
      const ratio =
        budget.scale *
        Math.min(
          devicePixelRatio,
          mobile ? 1.42 : 1.48,
          Math.sqrt((mobile ? 525000 : 1820000) / Math.max(1, width * height)),
        );
      renderer.setSize(Math.round(width * ratio), Math.round(height * ratio), false);
      composer.setSize(Math.round(width * ratio), Math.round(height * ratio));
      aa.uniforms.resolution.value.set(1 / canvas.width, 1 / canvas.height);
    }
    let paused = !!document.querySelector('dialog[open]');
    function schedule() {
      if (!frame && shown && !document.hidden && !gl?.isContextLost() && !paused)
        frame = requestAnimationFrame(render);
    }
    function render(now: number) {
      frame = 0;
      if (previous && budget.sample(now - previous)) setBuffer();
      const dt = Math.min(0.05, Math.max(0.001, (now - (previous || now)) / 1000));
      previous = now;
      const simple = reduced.matches;
      if (!simple) time += dt;
      cursor.lerp(mouse, 1 - Math.exp(-dt * 4.2));
      const raw = T.MathUtils.clamp((scrollY - top) / length, 0, 1);
      phase += (raw - phase) * (simple ? 1 : 1 - Math.exp(-dt * (mobile ? 10 : 5.2)));
      if (Math.abs(raw - phase) < 0.0001) phase = raw;
      const t = phase;
      const compact = narrowScreen.matches;
      const open = compact ? ease(0, 0.128, t) : ease(0.018, 0.143, t);
      const twist = simple ? 0 : Math.sin(Math.PI * open);
      // A landscape tablet grows past both sides before the camera enters it.
      const startW = width * (compact ? 0.916 : 0.505);
      const startH = Math.min(height * (compact ? 0.63 : 0.78), startW * (compact ? 0.75 : 0.71));
      const dw = mix(startW, width, open) + (compact ? width * 0.44 * twist : 0);
      const dh = mix(startH, height, open);
      const left = compact ? (width - dw) * 0.5 : width * 0.042 * (1 - open);
      const y = compact
        ? (height - dh) * 0.5
        : mix(Math.max(height * 0.075, (height - startH) * 0.54), 0, open);

      const edge = (1 - open) * startW * (compact ? 0.031 : 0.036);
      if (
        device.dataset.open !== String(open) ||
        device.dataset.viewport !== width + '-' + height
      ) {
        device.dataset.open = String(open);
        device.dataset.viewport = width + '-' + height;
        Object.assign(device.style, {
          width: dw + 'px',
          height: dh + 'px',
          left: left + 'px',
          top: y + 'px',
          borderWidth: edge + 'px',
          borderRadius: edge * 1.55 + 'px',
          transform:
            'perspective(145vw) rotateY(' +
            -7.5 * twist +
            'deg) rotateZ(' +
            (compact ? 8.2 : 4.1) * twist +
            'deg)',
        });
        sticky.style.setProperty('--expansion', String(open));
      }
      const aspect = (dw - 2 * edge) / (dh - 2 * edge);
      const zoom = ease(0.225, 0.313, t),
        free = ease(0.179, 0.335, t);
      const dive = ease(0.505, 0.59, t) * (1 - ease(0.685, 0.742, t));
      const returnTrip = ease(0.758, 0.898, t),
        burst = ease(0.844, 0.932, t);
      const final = ease(0.9, 0.967, t);
      const night = ease(0.309, 0.393, t) * (1 - ease(0.684, 0.738, t));
      const blue = ease(0.7, 0.76, t) * (1 - burst);
      const fov = 41 + 16 * dive;
      if (camera.fov !== fov || camera.aspect !== aspect) {
        camera.aspect = aspect;
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      const { uniforms } = backdrop;
      uniforms.aspect.value = camera.aspect;
      uniforms.phase.value = t;
      particles.uniforms.phase.value = t;
      particles.uniforms.clock.value = time;
      particles.uniforms.aspect.value = camera.aspect;
      particles.uniforms.pixel.value = Math.min(1.6, canvas.height / 780);
      uniforms.travel.value = t * 82 + time * 0.69;
      uniforms.clock.value = time;
      earth.visible = open < 1;
      earth.material.uniforms.opacity.value = 1 - ease(0.32, 0.99, open);
      earth.material.uniforms.aspect.value = camera.aspect;
      earth.material.uniforms.offset.value = 0.04 + 0.86 * open;
      const flare = ease(0.526, 0.593, t) * (1 - ease(0.699, 0.73, t));
      tunnel.update(t, time, flare, dive, Math.sin(t * 36) * 0.5 + 0.5);
      const impact = ease(0.769, 0.82, t) * (1 - ease(0.855, 0.903, t));
      const scale =
        mix(mix(1, 1.105, open), 0.167, free) * (1 - 0.65 * dive) +
        returnTrip * 0.865 -
        impact * 0.165;
      const fit = compact
        ? mix(0.94, Math.min(1.06, camera.aspect * 1.04 + 0.43), open)
        : Math.min(1, camera.aspect * 0.96 + 0.085);
      const landing = compact ? ease(0.75, 0.812, t) : 0;
      pilot.root.scale.setScalar(
        mix(
          scale * fit,
          mix(0.105, Math.min(0.38, camera.aspect * 0.7), ease(0.797, 0.876, t)),
          landing,
        ),
      );
      const turnAway = ease(0.16, 0.32, t);
      const turnBack = ease(0.66, 0.81, t);
      const soar = ease(0.28, 0.42, t) * (1 - ease(0.66, 0.79, t));
      const spread = ease(0.81, 0.865, t) * (1 - ease(0.87, 0.91, t));
      const crouch = ease(0.86, 0.892, t) * (1 - ease(0.908, 0.942, t));
      const stand = ease(0.915, 0.955, t);
      const swayPhase = t * 5.8 + time * 0.85;
      const weaveX = Math.sin(swayPhase) * 0.26 * soar;
      const weaveY = Math.cos(swayPhase * 0.85) * 0.14 * soar;
      pilot.root.position.set(
        Math.sin(time * 0.65) * 0.075 * (1 - stand) + weaveX + cursor.x * 0.14,
        (-1.92 * fit + 0.13 * Math.sin(time * 1.15)) * (1 - free) +
          weaveY -
          0.24 * returnTrip +
          impact * 0.32 -
          0.34 * crouch -
          0.59 * final +
          0.06 * final * Math.sin(time * 1.3),
        0,
      );
      if (compact) {
        pilot.root.position.y = mix(
          pilot.root.position.y,
          -0.17 + 0.035 * Math.sin(time * 1.3),
          landing,
        );
        pilot.root.position.x *= 1 - 0.67 * landing;
      }
      const rootPitch =
        -1.15 * soar + 0.38 * crouch + Math.sin(time * 0.72 + t * 3.8) * (0.04 + 0.06 * soar);
      const flightYaw =
        cursor.x * 0.22 +
        Math.sin(time * 0.55) * 0.08 * (1 - stand) +
        Math.PI * (turnAway + turnBack) +
        Math.sin(swayPhase) * 0.22 * soar;
      const bankRoll =
        Math.cos(swayPhase) * 0.34 * soar +
        Math.sin(time * 0.62) * 0.04 * (1 - stand) -
        cursor.x * 0.06;
      pilot.root.rotation.set(rootPitch - cursor.y * 0.08, flightYaw, bankRoll);
      arrival = t > 0.914 ? arrival + dt : Math.max(0, arrival - dt * 3);
      const waveCycle = arrival % 4.6;
      const targetWave = simple
        ? 0
        : arrival > 0
          ? ease(0.05, 0.34, waveCycle) * (1 - ease(2.85, 3.45, waveCycle))
          : 0;
      waveAmt += (targetWave - waveAmt) * (simple ? 1 : 1 - Math.exp(-dt * 7.5));
      pilot.update(time, cursor.x, cursor.y, soar, spread, crouch, stand, waveAmt, t);
      const words =
        ease(0.12, 0.17, t) * (1 - ease(0.26, 0.32, t)) +
        ease(0.71, 0.75, t) * (1 - ease(0.82, 0.86, t)) +
        final;
      key.intensity = 1.68 - night * 1.55 - words * 0.68;
      rim.intensity = 3.15 - night * 2.4 - words * 1.02;
      fill.intensity = 0.47 - night * 0.4 - words * 0.15;
      rim.color.setRGB(0.73 - 0.55 * blue, 0.9 - 0.56 * blue, 1);
      scene.environmentIntensity = 0.32 - 0.28 * night - 0.1 * words;
      const shatter = ease(0.811, 0.84, t) * (1 - ease(0.881, 0.922, t));
      scatter.visible = shatter > 0;
      device.classList.toggle('shattered', shatter > 0.15 || t > 0.919);
      if (scatter.visible) {
        glass.opacity = shatter * 0.64;
        glass.envMapIntensity = 1.65;
        for (let i = 0; i < parts.length; i++) {
          const part = parts[i],
            ang = part.angle + time * 0.065;
          const d = (part.r * 0.58 + 0.94 * burst) * 2.3;
          const x = Math.cos(ang) * d * camera.aspect;
          const y = Math.sin(ang) * d;
          // Keep close fragments behind the visor until their path clears the pilot.
          const clearance = ease(0.38, 0.85, Math.hypot(x, y * 0.58));
          dummy.position.set(x, y, mix(-1.25, part.z - 2 + burst * 1.55, clearance));
          dummy.rotation.set(
            part.spin + time * 0.46 + burst * 2,
            part.angle + burst * 2.7,
            time * 0.3 + ang,
          );
          const size = part.size * shatter * (compact ? 0.49 : 0.87);
          dummy.scale.set(size * 1.54, size * 0.7, size * 0.065);
          dummy.updateMatrix();
          scatter.setMatrixAt(i, dummy.matrix);
        }
        scatter.instanceMatrix.needsUpdate = true;
      }
      bloom.enabled = !mobile || night > 0.025 || blue > 0.025 || scatter.visible;
      bloom.strength = 0.14 + night * 0.56 - 0.4 * dive + 0.18 * blue;

      // Dynamic deep-ink volumetric lighting fog + dithered velocity blur (zero ghost clones/washout).
      const corridorMix = Math.min(1, night + blue);
      const tVel = Math.min(1, (Math.abs(t - prevPhase) / Math.max(0.005, dt)) * 0.45);
      const panVelX = (cursor.x - prevCursorX) * 0.12;
      const panVelY = (cursor.y - prevCursorY) * 0.12;
      prevPhase = t;
      prevCursorX = cursor.x;
      prevCursorY = cursor.y;
      fog.color.setRGB(
        mix(mix(0.008, 0.055, night), 0.01, blue) + 0.04 * final,
        mix(mix(0.025, 0.016, night), 0.05, blue) + 0.06 * final,
        mix(mix(0.075, 0.095, night), 0.15, blue) + 0.09 * final,
      );
      fog.density = (0.006 + 0.009 * night + 0.006 * dive + 0.005 * blue) * (1 - 0.78 * final);
      atmosphere.update({
        time,
        aspect: camera.aspect,
        lightX: mix(0.27, 0.5 + 0.045 * Math.sin(time), corridorMix) + cursor.x * 0.04,
        lightY: mix(0.7, 0.5 + 0.045 * Math.cos(time), corridorMix) - cursor.y * 0.04,
        rayStrength: (0.24 + 0.16 * soar + 0.24 * dive + 0.18 * blue) * (1 - words * 0.42),
        fogDensity: 0.045 + 0.04 * night + 0.055 * dive + 0.035 * blue,
        fogR: mix(mix(0.06, 0.22, night), 0.05, blue) + 0.08 * final,
        fogG: mix(mix(0.16, 0.08, night), 0.19, blue) + 0.09 * final,
        fogB: mix(mix(0.52, 0.44, night), 0.72, blue),
        radialBlur: Math.min(0.015, tVel * 0.012 + dive * 0.008 + burst * 0.009),
        panX: panVelX,
        panY: panVelY,
        centerX: 0.5 + cursor.x * 0.045,
        centerY: 0.5 - cursor.y * 0.045,
        finaleFade: final,
        reduced: simple,
      });
      title.classList.toggle('printing', t > 0.14 && t < 0.314);
      titleEnd.classList.toggle('printing', t > 0.715 && t < 0.848);
      finale.classList.toggle('printing', t > 0.885);
      if (t > 0.14 && t < 0.321) {
        const titleFadeOut = compact ? 1 - ease(0.277, 0.32, t) : 1 - ease(0.28, 0.312, t);
        title.style.opacity = String(ease(0.14, 0.152, t) * titleFadeOut);
        title.style.transform =
          'scale(' + (simple ? 1 : 1 + zoom ** (compact ? 2.4 : 3) * (compact ? 3.55 : 10)) + ')';
      }
      title.style.visibility = t > 0.14 && t < 0.321 ? 'visible' : 'hidden';
      const zoomEnd = ease(0.765, 0.845, t);
      if (t > 0.715 && t < 0.852) {
        const fadeEnd = 1 - ease(0.818, 0.85, t);
        titleEnd.style.opacity = String(ease(0.715, 0.73, t) * fadeEnd);
        titleEnd.style.transform =
          'scale(' +
          (simple ? 1 : 1 + zoomEnd ** (compact ? 2.4 : 3) * (compact ? 3.55 : 10)) +
          ')';
      }
      titleEnd.style.visibility = t > 0.715 && t < 0.852 ? 'visible' : 'hidden';
      finale.style.opacity = String(ease(0.857, 0.884, t));
      finale.style.visibility = t > 0.857 ? 'visible' : 'hidden';
      finale.style.transform = 'translateY(' + (1 - ease(0.857, 0.89, t)) * 12 + 'vh)';
      stickers.current?.update(ease(0.911, 0.972, t), time);
      key.shadow.autoUpdate = phase < 0.295 || phase > 0.761;
      key.shadow.intensity = 1 - ease(0.236, 0.293, t) * (1 - ease(0.762, 0.83, t));
      composer.render();
      if (!simple) schedule();
    }
    function point(e: PointerEvent) {
      if (e.pointerType !== 'mouse') return;
      mouse.set((2 * e.clientX) / width - 1, 1 - (2 * e.clientY) / height);
    }
    const view = new IntersectionObserver(([entry]) => {
      shown = entry.isIntersecting;
      if (shown) {
        previous = performance.now();
        phase = T.MathUtils.clamp((scrollY - top) / length, 0, 1);
      }
      schedule();
    });
    view.observe(sticky);
    const resize = new ResizeObserver(measure);
    resize.observe(footer);
    resize.observe(sticky);
    resize.observe(document.body);
    const dialog = new MutationObserver(() => {
      paused = !!document.querySelector('dialog[open]');
      schedule();
    });
    dialog.observe(section.closest('.animated')!, { childList: true });
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('pointermove', point, { passive: true });
    reduced.addEventListener('change', measure);
    canvas.addEventListener('webglcontextrestored', schedule);
    measure();
    // Pre-compile WebGL shaders and render an initial warm frame behind the loader so scrolling never hitches.
    let disposed = false;
    const warmFrame = requestAnimationFrame(() => {
      if (disposed || gl.isContextLost()) return;
      renderer.compile(scene, camera);
      render(performance.now());
      onReady?.();
    });
    return () => {
      disposed = true;
      cancelAnimationFrame(warmFrame);
      cancelAnimationFrame(frame);
      resize.disconnect();
      view.disconnect();
      dialog.disconnect();
      document.removeEventListener('visibilitychange', schedule);
      window.removeEventListener('pointermove', point);
      window.removeEventListener('scroll', schedule);
      reduced.removeEventListener('change', measure);
      canvas.removeEventListener('webglcontextrestored', schedule);
      scene.traverse((child) => {
        if (child instanceof T.Mesh || child instanceof T.Points) {
          child.geometry.dispose();
          for (const mat of [child.material].flat()) mat.dispose();
          if (child instanceof T.InstancedMesh) child.dispose();
        }
      });
      pilot.dispose();
      texture.dispose();
      atmosphere.dispose();
      bloom.dispose();
      aa.dispose();
      key.shadow.dispose();
      output.dispose();
      composer.dispose();
      renderer.dispose();
    };
  }, [onSupport, onReady]);
  return (
    <section ref={ref} className="journey-section">
      <a className="skip-flight" href="#contact">
        Skip to contact
      </a>
      <div className="journey-sticky">
        <div className="flight-copy rise">
          {PROFILE.journey.introduction.map((line) => (
            <p key={line}>
              <Cascade text={line} />
            </p>
          ))}
        </div>
        <div className="flight-device">
          <canvas aria-hidden="true" className="journey-canvas" />
          <div className="flight-title">
            <Kinetic text="Built for players." />
            <Kinetic text="Engineered for" line={1} />
            <Kinetic text="60 FPS." line={2} />
          </div>
          <div className="flight-title flight-title-end">
            <Kinetic text="Play. Build." />
          </div>
          <div className="flares" aria-hidden="true">
            {[
              [7, 57],
              [16, 23],
              [88, 79],
              [78, 14],
              [50, 91],
              [28, 72],
              [92, 36],
              [32, 8],
            ].map(([x, y], i) => (
              <i key={i} style={{ left: x + '%', top: y + '%', animationDelay: -i * 0.69 + 's' }} />
            ))}
          </div>
          <DieCutStickers ref={stickers} />
          <FlightFinale />
        </div>
      </div>
    </section>
  );
}
