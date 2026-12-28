import { FrameBudget } from './FrameBudget';
import { createHeroAtmosphere } from './AtmospherePost';
import { reducedMotion } from './motionPreference';
import { useEffect, useRef, useState } from 'react';
import * as T from 'three';
import { disposeMeshes, gamePieces, shadePieces, studio } from './GamePieces';
import { flowField } from './FlowField';

export default function HeroCanvas({ onReady }: { onReady: (ready: boolean) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [unsupported, setUnsupported] = useState(false);
  useEffect(() => {
    const canvas = ref.current!;
    const context = canvas.getContext('webgl2', {
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    if (
      !context ||
      !(
        context.getExtension('EXT_color_buffer_float') ||
        context.getExtension('EXT_color_buffer_half_float')
      )
    ) {
      setUnsupported(true);
      onReady(false);
      return;
    }
    const renderer = new T.WebGLRenderer({
      canvas,
      context,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    const scene = new T.Scene();
    scene.fog = new T.Fog(0x080b16, 27, 48);
    const camera = new T.PerspectiveCamera(18, 1, 0.1, 80);
    camera.position.z = 24;
    const env = studio(renderer);
    scene.environment = env.texture;
    const key = new T.DirectionalLight(0xfffaf6, 1.45);
    key.position.set(-4, 8, 5);
    const front = new T.DirectionalLight(0xf4f5ff, 0.48);
    front.position.set(1, 1, 7);
    scene.add(front, key, new T.HemisphereLight(0xf9fcff, 0x9191a0, 0.43));
    const fill = new T.DirectionalLight(0x777fff, 0.7);
    fill.position.set(5, 2, -3);
    scene.add(fill);
    const field = flowField();
    const bounceLight = new T.PointLight(0x4a65ff, 0, 12);
    scene.add(field.mesh, bounceLight);
    const pieces = gamePieces();
    const shade = shadePieces(pieces);
    // Real-time dynamic rigid-body state for smooth, non-repeating zero-G drift (no abrupt impulses).
    const dyn = pieces.map((_, i) => ({
      angVel: new T.Vector3(),
      rot: new T.Vector3(),
      seed: 13.7 * (i + 1),
    }));
    // Measure each piece's true unscaled 3D bounding sphere so collisions hold at EVERY rotation angle.
    const tmpBox = new T.Box3();
    const tmpSphere = new T.Sphere();
    const pieceBounds = pieces.map((p) => {
      p.object.updateMatrixWorld(true);
      tmpBox.setFromObject(p.object);
      tmpBox.getBoundingSphere(tmpSphere);
      const sz = new T.Vector3();
      tmpBox.getSize(sz);
      return {
        // Full isotropic 3D radius prevents tilted discs & symbols from ever slicing through each other.
        r3D: Math.max(0.62, Math.min(tmpSphere.radius * 0.94, Math.max(sz.x, sz.y) * 0.499)),
        rXY: Math.max(0.58, Math.max(sz.x, sz.y) * 0.5),
      };
    });
    pieces.forEach((p) => scene.add(p.object));
    let w = 16,
      h = 7;

    let isMobileViewport =
      window.innerWidth <= 820 || window.matchMedia('(hover: none), (pointer: coarse)').matches;
    const rtType = context.getExtension('EXT_color_buffer_half_float')
      ? T.HalfFloatType
      : T.UnsignedByteType;
    const atmosphere = createHeroAtmosphere(renderer, scene, camera, rtType, isMobileViewport);
    function pixelRatio(width: number, height: number) {
      return Math.min(
        devicePixelRatio,
        isMobileViewport ? 1.68 : 1.65,
        Math.sqrt((isMobileViewport ? 640000 : 2600000) / (width * height)),
      );
    }
    const budget = new FrameBudget();
    let pixels = 1,
      stageWidth = 0,
      stageHeight = 0;
    function setBuffer() {
      const scale = pixels * budget.scale;
      renderer.setDrawingBufferSize(stageWidth, stageHeight, scale);
      atmosphere.setSize(stageWidth * scale, stageHeight * scale);
    }
    const resize = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (
        !width ||
        !height ||
        (stageWidth === width && stageHeight === height && pixels === pixelRatio(width, height))
      )
        return;
      stageWidth = width;
      stageHeight = height;
      camera.aspect = width / height;
      w = Math.min(21, Math.max(9.5, camera.aspect * 9));
      h = w / camera.aspect;
      const vertical = camera.aspect < 1.12;
      const unit = vertical
        ? Math.min(w * 0.835, h * 0.665)
        : Math.min(
            h * 1.17,
            w / T.MathUtils.lerp(2.25, 2.76, T.MathUtils.smoothstep(camera.aspect, 1.65, 2.52)),
          );
      for (const piece of pieces) {
        const [x, y, diameter] = vertical ? piece.tall : piece.wide;
        const z = piece.depth * unit * 0.102;
        const perspective = 1 - z / camera.position.z;
        piece.home.set(
          x * unit * perspective,
          -y * unit * perspective * (vertical ? 1.21 : 1.09),
          z,
        );
        piece.size = unit * diameter * 0.5 * perspective;
      }

      // Pre-relax resting home coordinates in 3D so the idle pile never overlaps or jitters.
      for (let pass = 0; pass < 16; pass++) {
        for (let i = 0; i < pieces.length; i++) {
          const a = pieces[i];
          const ra = pieceBounds[i].r3D * a.size;
          const invA = i === 0 ? 0.25 : 1.0;
          for (let j = i + 1; j < pieces.length; j++) {
            const b = pieces[j];
            const rb = pieceBounds[j].r3D * b.size;
            const invB = 1.0;
            const dx = b.home.x - a.home.x;
            const dy = b.home.y - a.home.y;
            const dz = b.home.z - a.home.z;
            const dist = Math.hypot(dx, dy, dz);
            const minD = ra + rb + 0.14;
            if (dist < minD) {
              const total = invA + invB;
              const nx = dist > 0.0001 ? dx / dist : Math.cos(i * 1.7 + j * 2.3);
              const ny = dist > 0.0001 ? dy / dist : Math.sin(i * 1.7 + j * 2.3);
              const nz = dist > 0.0001 ? dz / dist : 0.2;
              const push = minD - dist;
              a.home.x -= nx * push * (invA / total);
              a.home.y -= ny * push * (invA / total);
              a.home.z -= nz * push * (invA / total) * 0.8;
              b.home.x += nx * push * (invB / total);
              b.home.y += ny * push * (invB / total);
              b.home.z += nz * push * (invB / total) * 0.8;
            }
          }
          const pad = pieceBounds[i].rXY * a.size * 0.055;
          a.home.x = T.MathUtils.clamp(a.home.x, -w * 0.5 + pad, w * 0.5 - pad);
          a.home.y = T.MathUtils.clamp(a.home.y, -h * 0.515 + pad, h * 0.515 - pad);
          a.home.z = T.MathUtils.clamp(a.home.z, -5.2, 5.8);
        }
      }

      camera.fov = T.MathUtils.radToDeg(2 * Math.atan(h / 48));
      camera.updateProjectionMatrix();
      isMobileViewport =
        window.innerWidth <= 820 || window.matchMedia('(hover: none), (pointer: coarse)').matches;
      pixels = pixelRatio(width, height);
      setBuffer();
    };
    const reduced = reducedMotion;
    const observer = new ResizeObserver(() => {
      resize();
      if (reduced.matches) resume();
    });
    observer.observe(canvas);
    resize();
    const mouse = new T.Vector2();
    const focus = new T.Vector2();
    const gyroTarget = new T.Vector2();
    const gyro = new T.Vector2();
    let baseBeta: number | null = null;
    let gyroListening = false;
    let gyroRequested = false;
    let hover = false,
      held = false,
      charge = 0,
      flash = 0;
    const lastFocus = new T.Vector2();
    const lastGyro = new T.Vector2();
    const burstOrigin = new T.Vector2(0.5, 0.5);

    function onOrientation(e: DeviceOrientationEvent) {
      if (e.gamma == null || e.beta == null) return;
      if (baseBeta === null) baseBeta = e.beta;
      // Rotate axes cleanly when phone is in landscape orientation.
      const angle = (screen.orientation?.angle ?? 0) % 360;
      const g = e.gamma;
      const b = e.beta - baseBeta;
      let tx = g;
      let ty = b;
      if (angle === 90) {
        tx = b;
        ty = -g;
      } else if (angle === 270) {
        tx = -b;
        ty = g;
      } else if (angle === 180) {
        tx = -g;
        ty = -b;
      }
      gyroTarget.set(T.MathUtils.clamp(tx / 22, -1, 1), T.MathUtils.clamp(ty / 22, -1, 1));
    }

    function enableGyro() {
      if (gyroListening || typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
        return;
      }
      const DOE = DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<'granted' | 'denied'>;
      };
      if (typeof DOE.requestPermission === 'function') {
        if (gyroRequested) return;
        gyroRequested = true;
        DOE.requestPermission()
          .then((res) => {
            if (res === 'granted' && !gyroListening && canvas.isConnected) {
              gyroListening = true;
              window.addEventListener('deviceorientation', onOrientation, { passive: true });
            } else {
              // Allow retry on next tap if Safari dismissed/blocked the prompt.
              gyroRequested = false;
            }
          })
          .catch(() => {
            gyroRequested = false;
          });
      } else {
        gyroListening = true;
        window.addEventListener('deviceorientation', onOrientation, { passive: true });
        window.addEventListener('deviceorientationabsolute', onOrientation as EventListener, {
          passive: true,
        });
      }
    }
    // Scroll gestures must not trigger an orientation prompt.
    const DOE =
      typeof window !== 'undefined' && 'DeviceOrientationEvent' in window
        ? (DeviceOrientationEvent as unknown as {
            requestPermission?: () => Promise<'granted' | 'denied'>;
          })
        : null;
    if (DOE && typeof DOE.requestPermission !== 'function') enableGyro();

    function press(e: PointerEvent) {
      if (e.button !== 0 || !e.isPrimary) return;
      point(e);
      canvas.setPointerCapture(e.pointerId);
      held = true;
      if (reduced.matches) resume();
    }
    function release() {
      held = false;
    }
    function point(e: PointerEvent | MouseEvent) {
      const rect = canvas.getBoundingClientRect();
      mouse.set(
        (e.clientX - rect.left) / rect.width - 0.5,
        0.5 - (e.clientY - rect.top) / rect.height,
      );
    }
    function move(e: PointerEvent) {
      point(e);
      if (!hover && !held) focus.copy(mouse);
      hover = e.pointerType === 'mouse';
    }
    function leave() {
      if (held) return;
      hover = false;
      mouse.set(0, 0);
    }
    function scatter(e?: MouseEvent) {
      if (e?.detail) enableGyro();
      if (e?.detail) point(e);
      else mouse.set(0, 0);
      burstOrigin.set(mouse.x + 0.5, mouse.y + 0.5);
      flash = 1;
      if (reduced.matches) resume();
      field.burst(mouse);
      for (const p of pieces) {
        const push = p.object.position.clone();
        push.x -= mouse.x * w;
        push.y -= mouse.y * h;
        push.z = 0;
        if (push.lengthSq() < 0.06) push.set(1, -1, 0);
        const strength = (p === pieces[0] ? 11 : 24 + charge * 20) / (1 + push.length() * 0.104);
        p.velocity.copy(push.normalize().multiplyScalar(strength));
        p.velocity.z = (Math.random() - 0.5) * 8;
        p.turn =
          (p === pieces[0] ? 0.35 : 1) *
          (0.78 + Math.random()) *
          (Math.random() < 0.5 ? -1 : 1) *
          (9 + charge * 14);
        const d = dyn[pieces.indexOf(p)];
        if (d) {
          d.angVel.set(
            (Math.random() - 0.5) * (5 + charge * 7),
            (Math.random() - 0.5) * (5 + charge * 7),
            (Math.random() - 0.5) * (4 + charge * 6),
          );
        }
      }
      if (!hover) leave();
    }
    canvas.addEventListener('pointerdown', press);
    canvas.addEventListener('pointerup', release);
    canvas.addEventListener('pointercancel', release);
    canvas.addEventListener('lostpointercapture', release);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerleave', leave);
    function keyboard(e: KeyboardEvent) {
      if (e.code !== 'Space' && e.key !== 'Enter') return;
      e.preventDefault();
      if (e.repeat) return;
      if (e.type === 'keydown') {
        mouse.set(0, 0);
        held = true;
        if (reduced.matches) resume();
      } else if (held) {
        release();
        scatter();
      }
    }
    canvas.addEventListener('keydown', keyboard);
    canvas.addEventListener('keyup', keyboard);
    canvas.addEventListener('blur', release);
    canvas.addEventListener('click', scatter);

    let frame = 0,
      time = 0,
      last = 0,
      smoothPage = T.MathUtils.clamp(scrollY / innerHeight, 0, 1);
    const loadingOverlay = document.querySelector('.loader-overlay');
    function tick(now: number) {
      if (last && budget.sample(now - last)) setBuffer();
      const dt = Math.max(0.001, Math.min(0.053, (now - (last || now)) / 1000));
      last = now;
      const active = !reduced.matches || held || flash > 0.001;
      if (active && (!loadingOverlay?.isConnected || loadingOverlay.classList.contains('exiting')))
        time += dt;
      lastFocus.copy(focus);
      lastGyro.copy(gyro);
      focus.lerp(mouse, 1 - Math.exp(-dt * 12.5));
      gyro.lerp(gyroTarget, 1 - Math.exp(-dt * 11));
      const tiltMag = Math.min(1, gyro.length());
      charge += ((held ? 1 : 0) - charge) * (1 - Math.exp(-dt * (held ? 3.2 : 5.5)));
      flash *= Math.exp(-dt * 3.2);
      const rawPage = T.MathUtils.clamp(scrollY / innerHeight, 0, 1);
      smoothPage += (rawPage - smoothPage) * (1 - Math.exp(-dt * 6));
      const page = smoothPage;
      field.update(dt, mouse, hover || held, charge, camera.aspect);
      bounceLight.position.set(focus.x * w, focus.y * h, 4);
      bounceLight.intensity = flash * 14 + charge * 6 + (hover ? 1 : 0);

      const drift =
        Math.sin(time * 0.63) * 0.21 +
        (reduced.matches
          ? 0
          : 0.44 * Math.sin((time - 0.92) * 3.4) * Math.exp(-Math.max(0, time - 0.92) * 0.86));
      const roll = Math.sin(time * 0.82) * 0.123;
      const swipeX = (focus.x - lastFocus.x) * w;
      const swipeY = (focus.y - lastFocus.y) * h;
      for (const [i, p] of pieces.entries()) {
        const { object, home, offset, velocity, rotation, size } = p;
        const d = dyn[i];
        const main = i === 0;
        const x = home.x;
        const y = home.y;
        const curX = x + offset.x;
        const curY = y + offset.y;
        const curZ = home.z + offset.z;

        // Smooth, continuous 3D curl-like buoyancy drift (calm, non-repeating, zero twitching).
        const s = d.seed;
        const f = 0.3;
        const flowX = Math.sin(curY * f + time * 0.24 + s) * Math.cos(curZ * f - time * 0.19);
        const flowY = Math.cos(curX * f - time * 0.22 + s * 0.7) * Math.sin(curZ * f + time * 0.17);
        const flowZ = Math.sin((curX - curY) * 0.16 + time * 0.18 + s * 1.3);
        const flowGain = main ? 1.3 : 2.5;
        velocity.x += flowX * flowGain * dt;
        velocity.y += flowY * flowGain * dt;
        velocity.z += flowZ * flowGain * 0.35 * dt;

        // Subtle continuous rotational drift paired with buoyancy.
        d.angVel.x += Math.sin(time * 0.84 + s * 0.8) * (main ? 0.42 : 1.28) * dt;
        d.angVel.y += Math.cos(time * 0.71 + s * 1.1) * (main ? 0.42 : 1.28) * dt;
        d.angVel.z += Math.sin(time * 0.79 + s * 1.4) * (main ? 0.27 : 0.99) * dt;

        // Project the pointer into the plane of this body. A fast sweep displaces
        // the front layer first and lets the pieces behind roll through the gap.
        const plane = 1 - curZ / camera.position.z;
        const px = curX - focus.x * w * plane;
        const py = curY - focus.y * h * plane;
        const distance = Math.hypot(px, py);
        const radius = size + Math.min(w, h) * 0.34 * plane;
        const proximity = Math.max(0, 1 - distance / radius);
        const speed = Math.min(1, Math.hypot(swipeX, swipeY) / (dt * 18));
        const force = held
          ? -Math.min(100, distance * 29)
          : hover
            ? proximity * (64 + 185 * speed) * (main ? 0.8 : 1)
            : 0;
        const inv = 1 / Math.max(0.2, distance);

        // Responsive phone gyroscope tilt gravity (moves briskly toward the tilted edge).
        if (tiltMag > 0.015) {
          const gPull = main ? 9.5 : 24;
          velocity.x += gyro.x * gPull * dt;
          velocity.y -= gyro.y * gPull * dt;
          d.angVel.y += gyro.x * (main ? 0.42 : 1.05) * dt;
          d.angVel.x += gyro.y * (main ? 0.42 : 1.05) * dt;
        }

        // Gentle elastic anchor softens during tilt so logos slide freely across the screen.
        velocity.x += dt * (px * inv * force - py * inv * charge * 13);
        velocity.y += dt * (py * inv * force + px * inv * charge * 13);
        if (hover) {
          velocity.x += swipeX * proximity * (main ? 2.6 : 4.5);
          velocity.y += swipeY * proximity * (main ? 2.6 : 4.5);
          d.angVel.x -= swipeY * proximity * (main ? 1.05 : 1.65);
          d.angVel.y += swipeX * proximity * (main ? 1.05 : 1.65);
          d.angVel.z += (swipeY - swipeX) * proximity * (main ? 0.3 : 1.25);
        }

        const springK = (main ? 6.1 : 4.25) * (1 - 0.55 * tiltMag);
        velocity.addScaledVector(offset, -springK * dt);
        velocity.multiplyScalar(Math.exp(-2.85 * dt));
        offset.addScaledVector(velocity, dt);

        // Smoothly damped 3D angular integration.
        d.angVel.addScaledVector(d.rot, -(main ? 3.1 : 2.15) * dt);
        if (charge > 0.01) {
          d.angVel.z += charge * (main ? -1.8 : i % 2 ? 3.4 : -3.4) * dt;
        }
        d.angVel.multiplyScalar(Math.exp(-2.6 * dt));
        d.rot.addScaledVector(d.angVel, dt);

        p.turn += -p.spin * 6.0 * dt;
        p.turn *= Math.exp(-3.6 * dt);
        p.spin += p.turn * dt;

        const enter = reduced.matches ? 0 : Math.exp(-Math.max(0, time - 0.91) * 1.55);
        const parallax = 1 + page * page * 0.25 + enter * 0.22;
        object.position
          .set(
            x * parallax - y * roll + home.z * drift + (focus.x + gyro.x * 0.9) * home.z * 0.35,
            y * parallax +
              x * roll +
              (focus.y - gyro.y * 0.9) * home.z * 0.35 +
              page * home.z * 0.62,
            home.z * (1 + charge * 0.38) - x * drift,
          )
          .add(offset);
        object.scale.setScalar(size * (1 - charge * 0.16));
        const sweep = (main ? 0.45 : 1) * (i % 2 ? 1 : -1) * (page * 0.87 + enter * 1.32);
        object.rotation.set(
          rotation.x + d.rot.x - focus.y * 0.46 + p.spin + sweep,
          rotation.y + d.rot.y + focus.x * 0.48 + p.spin * 0.75 + sweep * 0.65,
          rotation.z + d.rot.z + p.spin * 0.52 + sweep * 0.44,
        );
      }

      // Fast multi-pass isotropic 3D sphere collision solver + velocity bounce + frustum walls.
      const boundX = w * 0.5;
      const boundY = h * 0.515;
      const collisionPasses = isMobileViewport ? 2 : 5;
      for (let pass = 0; pass < collisionPasses; pass++) {
        for (let i = 0; i < pieces.length; i++) {
          const a = pieces[i];
          const ra = pieceBounds[i].r3D * a.object.scale.x;
          if (ra < 0.02) continue;
          const invMassA = i === 0 ? 0.35 : 1.0;

          for (let j = i + 1; j < pieces.length; j++) {
            const b = pieces[j];
            const rb = pieceBounds[j].r3D * b.object.scale.x;
            if (rb < 0.02) continue;
            const invMassB = 1.0;

            const dx = b.object.position.x - a.object.position.x;
            const dy = b.object.position.y - a.object.position.y;
            const dz = b.object.position.z - a.object.position.z;
            const dist = Math.hypot(dx, dy, dz);
            const minD = ra + rb + 0.1;

            if (dist < minD) {
              const totalInv = invMassA + invMassB;
              const wa = invMassA / totalInv;
              const wb = invMassB / totalInv;

              let nx: number;
              let ny: number;
              let nz: number;
              if (dist > 0.0001) {
                nx = dx / dist;
                ny = dy / dist;
                nz = dz / dist;
              } else {
                const ang = (i * 1.7 + j * 2.3) % (Math.PI * 2);
                nx = Math.cos(ang);
                ny = Math.sin(ang);
                nz = 0.25;
                const nl = Math.hypot(nx, ny, nz);
                nx /= nl;
                ny /= nl;
                nz /= nl;
              }

              const overlap = (minD - dist) * 0.58;
              const corrX = nx * overlap;
              const corrY = ny * overlap;
              const corrZ = nz * overlap;

              a.offset.x -= corrX * wa;
              a.offset.y -= corrY * wa;
              a.offset.z -= corrZ * wa;
              a.object.position.x -= corrX * wa;
              a.object.position.y -= corrY * wa;
              a.object.position.z -= corrZ * wa;

              b.offset.x += corrX * wb;
              b.offset.y += corrY * wb;
              b.offset.z += corrZ * wb;
              b.object.position.x += corrX * wb;
              b.object.position.y += corrY * wb;
              b.object.position.z += corrZ * wb;

              if (pass === 0 && minD - dist > 0.02) {
                const rvx = b.velocity.x - a.velocity.x;
                const rvy = b.velocity.y - a.velocity.y;
                const rvz = b.velocity.z - a.velocity.z;
                const vn = rvx * nx + rvy * ny + rvz * nz;
                if (vn < -0.18) {
                  const imp = (-(1 + 0.18) * vn) / totalInv;
                  a.velocity.x -= nx * imp * invMassA;
                  a.velocity.y -= ny * imp * invMassA;
                  a.velocity.z -= nz * imp * invMassA;
                  b.velocity.x += nx * imp * invMassB;
                  b.velocity.y += ny * imp * invMassB;
                  b.velocity.z += nz * imp * invMassB;
                  // Gentle tangential spin coupling only on real impacts (never on resting contact).
                  const tx = rvx - vn * nx;
                  const ty = rvy - vn * ny;
                  const tz = rvz - vn * nz;
                  const spinKick = 0.12;
                  dyn[i].angVel.x -= (ny * tz - nz * ty) * spinKick * invMassA;
                  dyn[i].angVel.y -= (nz * tx - nx * tz) * spinKick * invMassA;
                  dyn[i].angVel.z -= (nx * ty - ny * tx) * spinKick * invMassA;
                  dyn[j].angVel.x += (ny * tz - nz * ty) * spinKick * invMassB;
                  dyn[j].angVel.y += (nz * tx - nx * tz) * spinKick * invMassB;
                  dyn[j].angVel.z += (nx * ty - ny * tx) * spinKick * invMassB;
                }
              }
            }
          }

          // Clamp cleanly inside visible hero box & safe Z range (never clips camera near plane).
          const pad = pieceBounds[i].rXY * a.object.scale.x * 0.055;
          const minX = -boundX + pad;
          const maxX = boundX - pad;
          const minY = -boundY + pad;
          const maxY = boundY - pad;
          if (a.object.position.x < minX) {
            const pen = minX - a.object.position.x;
            a.object.position.x += pen;
            a.offset.x += pen;
            if (a.velocity.x < 0) a.velocity.x *= -0.2;
          } else if (a.object.position.x > maxX) {
            const pen = a.object.position.x - maxX;
            a.object.position.x -= pen;
            a.offset.x -= pen;
            if (a.velocity.x > 0) a.velocity.x *= -0.2;
          }
          if (a.object.position.y < minY) {
            const pen = minY - a.object.position.y;
            a.object.position.y += pen;
            a.offset.y += pen;
            if (a.velocity.y < 0) a.velocity.y *= -0.2;
          } else if (a.object.position.y > maxY) {
            const pen = a.object.position.y - maxY;
            a.object.position.y -= pen;
            a.offset.y -= pen;
            if (a.velocity.y > 0) a.velocity.y *= -0.2;
          }
          if (a.object.position.z < -5.6) {
            const pen = -5.6 - a.object.position.z;
            a.object.position.z += pen;
            a.offset.z += pen;
            if (a.velocity.z < 0) a.velocity.z *= -0.18;
          } else if (a.object.position.z > 6.2) {
            const pen = a.object.position.z - 6.2;
            a.object.position.z -= pen;
            a.offset.z -= pen;
            if (a.velocity.z > 0) a.velocity.z *= -0.18;
          }
        }
      }

      // Front-to-back opaque groups allow early depth rejection of the occluded pieces.
      for (const p of pieces) p.object.renderOrder = -p.object.position.z;
      shade(camera);
      atmosphere.render({
        time,
        aspect: camera.aspect,
        velX: (focus.x - lastFocus.x) * 1.4 + (gyro.x - lastGyro.x) * 0.45,
        velY: (focus.y - lastFocus.y) * 1.4 - (gyro.y - lastGyro.y) * 0.45,
        cursorX: focus.x + 0.5,
        cursorY: focus.y + 0.5,
        cursorPower: flash * 1.0 + charge * 0.72 + (hover ? 0.25 : 0.06),
        burstOriginX: burstOrigin.x,
        burstOriginY: burstOrigin.y,
        burstAmt: flash,
        motionScale: reduced.matches ? 0 : 1,
      });
      if (active || charge > 0.002) frame = requestAnimationFrame(tick);
    }
    let visible = true;
    function resume() {
      cancelAnimationFrame(frame);
      if (
        visible &&
        !context?.isContextLost() &&
        !document.hidden &&
        !document.querySelector('dialog[open]')
      )
        frame = requestAnimationFrame(tick);
    }
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      resume();
    });
    visibility.observe(canvas);
    const dialog = new MutationObserver(resume);
    // Panels mount their dialog on demand as a direct sibling of main.
    const app = canvas.closest('.animated');
    if (app) dialog.observe(app, { childList: true });
    document.addEventListener('visibilitychange', resume);
    reduced.addEventListener('change', resume);
    function lost(e: Event) {
      e.preventDefault();
      cancelAnimationFrame(frame);
      onReady(false);
    }
    function restored() {
      onReady(true);
      resume();
    }
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    tick(performance.now());
    onReady(true);
    return () => {
      cancelAnimationFrame(frame);
      dialog.disconnect();
      observer.disconnect();
      visibility.disconnect();
      window.removeEventListener('deviceorientation', onOrientation);
      window.removeEventListener('deviceorientationabsolute', onOrientation as EventListener);
      document.removeEventListener('visibilitychange', resume);
      reduced.removeEventListener('change', resume);
      canvas.removeEventListener('pointerdown', press);
      canvas.removeEventListener('pointerup', release);
      canvas.removeEventListener('pointercancel', release);
      canvas.removeEventListener('lostpointercapture', release);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerleave', leave);
      canvas.removeEventListener('keydown', keyboard);
      canvas.removeEventListener('keyup', keyboard);
      canvas.removeEventListener('blur', release);
      canvas.removeEventListener('click', scatter);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      atmosphere.dispose();
      disposeMeshes(scene);
      env.dispose();
      renderer.dispose();
    };
  }, [onReady]);
  if (unsupported) return null;
  return (
    <canvas
      ref={ref}
      tabIndex={0}
      role="group"
      aria-label="Gaming logos and controller pieces"
      aria-description="Hold the pointer, Space or Enter to gather the pieces. Release to scatter them."
      aria-keyshortcuts="Space Enter"
    />
  );
}
