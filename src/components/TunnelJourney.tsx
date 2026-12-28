import { Kinetic, Cascade } from './Kinetic';
import { reducedMotion } from './motionPreference';
import { useEffect, useRef } from 'react';
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { PROFILE } from '../data/portfolio';
import { DieCutStickers, type DieCutStickersHandle } from './DieCutStickers';
import { randomStream } from '../utils/seed';
import { corridor } from './Corridor';
import { buildAstronaut, buildHorizon } from './Astronaut';
import { flightScene } from './FlightScene';
import './journey.css';

const ease = (a: number, b: number, t: number) => T.MathUtils.smoothstep(t, a, b);
const mix = T.MathUtils.lerp;

export default function TunnelJourney({ onSupport }: { onSupport: (supported: boolean) => void }) {
  const ref = useRef<HTMLElement>(null);
  const stickers = useRef<DieCutStickersHandle>(null);
  useEffect(() => {
    const section = ref.current!;
    const sticky = section.querySelector<HTMLElement>('.journey-sticky')!;
    const footer = document.querySelector('footer')!;
    const device = section.querySelector<HTMLElement>('.flight-device')!;
    const canvas = section.querySelector('canvas')!;
    const title = section.querySelector<HTMLElement>('.flight-title')!;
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
    const bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.38, 0.35, 0.82);
    const output = new OutputPass();
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(bloom);
    composer.addPass(output);
    const backdrop = flightScene();
    const pilot = buildAstronaut(mobile);
    const earth = buildHorizon();
    const tunnel = corridor();
    const key = new T.DirectionalLight(0xe7f5ff, 2.04);
    key.position.set(-4, 5, 3);
    const rim = new T.DirectionalLight(0xd5ecff, 3.75);
    rim.position.set(2, 4, -3);
    const fill = new T.HemisphereLight(0xe2edff, 0x8dafda, 0.57);
    scene.add(backdrop.mesh, pilot.root, earth, tunnel.root, key, rim, fill);

    // Irregular, reflective fragments peel away from the centre on the final cut.
    const random = randomStream(244);
    const glass = new T.MeshStandardMaterial({
      color: 0x849ce2,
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
    let phase = 0,
      shown = false;
    function measure() {
      width = sticky.clientWidth;
      height = sticky.clientHeight;
      section.style.height = 'calc(100% + ' + Math.min(height, footer.offsetHeight) + 'px)';
      top = section.getBoundingClientRect().top + scrollY;
      length = Math.max(1, section.parentElement!.offsetHeight - height);
      const ratio = Math.min(
        devicePixelRatio,
        mobile ? 1.45 : 1.48,
        Math.sqrt((mobile ? 740000 : 1820000) / Math.max(1, width * height)),
      );
      renderer.setSize(Math.round(width * ratio), Math.round(height * ratio), false);
      composer.setSize(Math.round(width * ratio), Math.round(height * ratio));
      schedule();
    }
    function schedule() {
      if (
        !frame &&
        shown &&
        !document.hidden &&
        !gl?.isContextLost() &&
        !document.querySelector('dialog[open]')
      )
        frame = requestAnimationFrame(render);
    }
    function render(now: number) {
      frame = 0;
      const dt = Math.min(0.05, Math.max(0.001, (now - (previous || now)) / 1000));
      previous = now;
      const simple = reduced.matches;
      if (!simple) time += dt;
      cursor.lerp(mouse, 1 - Math.exp(-dt * 4.2));
      const raw = T.MathUtils.clamp((scrollY - top) / length, 0, 1);
      phase += (raw - phase) * (simple ? 1 : 1 - Math.exp(-dt * 5.2));
      if (Math.abs(raw - phase) < 0.0001) phase = raw;
      const t = phase;
      const open = ease(0.018, 0.143, t);
      const compact = width <= 740 || width / height < 0.86;
      const startW = width * (compact ? 0.9 : 0.46);
      const startH = Math.min(height * (compact ? 0.42 : 0.78), startW * 0.72);
      const dw = mix(startW, width, open),
        dh = mix(startH, height, open);
      const left = width * 0.05 * (1 - open);
      const y = mix(
        compact ? height * 0.125 : Math.max(height * 0.06, (height - startH) * 0.47),
        0,
        open,
      );
      const twist = simple ? 0 : Math.sin(Math.PI * open);
      const edge = (1 - open) * startW * 0.036;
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
            'perspective(145vw) rotateY(' + -7.5 * twist + 'deg) rotateZ(' + 4.1 * twist + 'deg)',
        });
        sticky.style.setProperty('--expansion', String(open));
        if (compact) sticky.style.setProperty('--copy-top', y + dh + height * 0.045 + 'px');
      }
      camera.aspect = (dw - 2 * edge) / (dh - 2 * edge);
      const zoom = ease(0.225, 0.313, t),
        free = ease(0.179, 0.335, t);
      const dive = ease(0.505, 0.59, t) * (1 - ease(0.685, 0.742, t));
      const returnTrip = ease(0.722, 0.886, t),
        burst = ease(0.844, 0.932, t);
      const final = ease(0.9, 0.967, t);
      const night = ease(0.309, 0.393, t) * (1 - ease(0.684, 0.738, t));
      const blue = ease(0.7, 0.76, t) * (1 - burst);
      camera.fov = 41 + 16 * dive;
      camera.updateProjectionMatrix();
      const { uniforms } = backdrop;
      uniforms.aspect.value = camera.aspect;
      uniforms.phase.value = t;
      uniforms.travel.value = t * 82 + time * 0.69;
      uniforms.clock.value = time;
      earth.visible = open < 1;
      earth.material.uniforms.opacity.value = 1 - ease(0.32, 0.99, open);
      earth.material.uniforms.aspect.value = camera.aspect;
      earth.material.uniforms.offset.value = 0.04 + 0.86 * open;
      const flare = ease(0.526, 0.593, t) * (1 - ease(0.699, 0.73, t));
      tunnel.update(t, time, flare, dive, Math.sin(t * 36) * 0.5 + 0.5);
      const scale =
        mix(mix(0.96, 1.065, open), 0.167, free) * (1 - 0.65 * dive) + returnTrip * 0.94;
      const fit = Math.min(1, camera.aspect * 0.96 + 0.085);
      pilot.root.scale.setScalar(scale * fit);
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
          0.24 * returnTrip -
          0.34 * crouch -
          0.74 * final +
          0.06 * final * Math.sin(time * 1.3),
        0,
      );
      const rootPitch =
        -1.15 * soar +
        0.38 * crouch +
        Math.sin(time * 0.72 + t * 3.8) * (0.04 + 0.06 * soar);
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
      arrival = t > 0.92 ? arrival + dt : Math.max(0, arrival - dt * 3);
      const waveCycle = arrival % 4.6;
      const targetWave = simple
        ? 0
        : arrival > 0
          ? ease(0.05, 0.34, waveCycle) * (1 - ease(2.85, 3.45, waveCycle))
          : 0;
      waveAmt += (targetWave - waveAmt) * (simple ? 1 : 1 - Math.exp(-dt * 7.5));
      pilot.update(time, cursor.x, cursor.y, soar, spread, crouch, stand, waveAmt);
      const words = ease(0.12, 0.17, t) * (1 - ease(0.26, 0.32, t)) + final;
      key.intensity = 1.46 - night * 1.4 - words * 0.98;
      rim.intensity = 2.58 - night * 2.12 - words * 0.93;
      fill.intensity = 0.39 - night * 0.33 - words * 0.25;
      rim.color.setRGB(0.73 - 0.55 * blue, 0.9 - 0.56 * blue, 1);
      scene.environmentIntensity = 0.32 - 0.28 * night - 0.2 * words;
      const shatter = ease(0.838, 0.867, t);
      scatter.visible = shatter > 0;
      device.classList.toggle('shattered', shatter > 0.15);
      if (scatter.visible) {
        glass.opacity = shatter;
        glass.envMapIntensity = 1.65;
        for (let i = 0; i < parts.length; i++) {
          const part = parts[i],
            ang = part.angle + time * 0.065;
          const d = (part.r + burst * 0.56) * 2.55;
          dummy.position.set(
            Math.cos(ang) * d * camera.aspect,
            Math.sin(ang) * d,
            part.z - 2 + burst * 1.55,
          );
          dummy.rotation.set(
            part.spin + time * 0.46 + burst * 2,
            part.angle + burst * 2.7,
            time * 0.3 + ang,
          );
          const size = part.size * shatter * (1.7 - 0.57 * burst);
          dummy.scale.set(size * 1.48, size * 0.83, size * 0.24);
          dummy.updateMatrix();
          scatter.setMatrixAt(i, dummy.matrix);
        }
        scatter.instanceMatrix.needsUpdate = true;
      }
      bloom.strength = 0.14 + night * 0.56 - 0.4 * dive + 0.18 * blue;
      title.classList.toggle('printing', t > 0.14 && t < 0.314);
      finale.classList.toggle('printing', t > 0.905);
      title.style.opacity = String(ease(0.14, 0.152, t) * (1 - ease(0.28, 0.312, t)));
      title.style.transform = 'scale(' + (simple ? 1 : 1 + zoom ** 3 * 10) + ')';
      title.style.visibility = t > 0.14 && t < 0.314 ? 'visible' : 'hidden';
      finale.style.opacity = String(ease(0.857, 0.884, t));
      finale.style.visibility = t > 0.857 ? 'visible' : 'hidden';
      finale.style.transform = 'translateY(' + (1 - ease(0.857, 0.89, t)) * 12 + 'vh)';
      stickers.current?.update(ease(0.889, 0.96, t), time);
      composer.render();
      if (!simple) schedule();
    }
    function point(e: PointerEvent) {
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
    const dialog = new MutationObserver(schedule);
    dialog.observe(section.closest('.animated')!, { childList: true });
    document.addEventListener('visibilitychange', schedule);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('pointermove', point, { passive: true });
    reduced.addEventListener('change', measure);
    canvas.addEventListener('webglcontextrestored', schedule);
    measure();
    return () => {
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
        if (child instanceof T.Mesh) {
          child.geometry.dispose();
          for (const mat of [child.material].flat()) mat.dispose();
          if (child instanceof T.InstancedMesh) child.dispose();
        }
      });
      texture.dispose();
      bloom.dispose();
      output.dispose();
      composer.dispose();
      renderer.dispose();
    };
  }, [onSupport]);
  return (
    <section ref={ref} className="journey-section">
      <a className="skip-flight" href="#contact">
        Skip to contact
      </a>
      <div className="journey-sticky">
        <div className="flight-copy rise">
          <p>
            <Cascade text="I start with the way a game feels. How long should a jump hang in the air? What should a player see when they reach the top of a ridge?" />
          </p>
          <p>
            <Cascade text="I test those ideas in small prototypes, then build out the terrain, lighting and movement in Unreal Engine and Unity." />
          </p>
        </div>
        <div className="flight-device">
          <canvas aria-hidden="true" className="journey-canvas" />
          <div className="flight-title">
            <Kinetic text="Step into a new world" />
            <Kinetic text="and let your" line={1} />
            <Kinetic text="imagination run wild" line={2} />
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
          <div className="journey-finale">
            <p className="micro">{PROFILE.journey.finalSmall}</p>
            <h2>
              {PROFILE.journey.finalBig.map((line, i) => (
                <Kinetic text={line} key={line} line={i} />
              ))}
            </h2>
            <a className="flight-continue" href="#contact">
              ↓ &nbsp; Continue to scroll &nbsp; ↓
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
