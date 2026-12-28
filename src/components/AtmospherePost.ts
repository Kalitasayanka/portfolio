import * as T from 'three';
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js';

const FULLSCREEN_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Interleaved Gradient Noise + 2D FBM helpers: dithered taps prevent discrete ghost steps.
const SHARED_GLSL = `
  float atmIgn(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }
  float atmHash(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }
  float atmNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(atmHash(i), atmHash(i + vec2(1.0, 0.0)), u.x),
      mix(atmHash(i + vec2(0.0, 1.0)), atmHash(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }
  float atmFbm(vec2 p) {
    float v = 0.0;
    float amp = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 3; i++) {
      v += amp * atmNoise(p);
      p = rot * p * 2.03 + vec2(13.1, 7.7);
      amp *= 0.5;
    }
    return v;
  }
`;

export interface HeroAtmosphereParams {
  time: number;
  aspect: number;
  velX: number;
  velY: number;
  cursorX: number;
  cursorY: number;
  cursorPower: number;
  burstOriginX: number;
  burstOriginY: number;
  burstAmt: number;
  motionScale: number;
}

/**
 * Single-pass velocity-dithered motion blur + crisp localized volumetric light shafts
 * for the Hero 3D stage (gap-masked only so foreground PBR pieces stay sharp & rich).
 */
export function createHeroAtmosphere(
  renderer: T.WebGLRenderer,
  scene: T.Scene,
  camera: T.PerspectiveCamera,
  rtType: T.TextureDataType,
  mobile: boolean,
) {
  const rtScene = new T.WebGLRenderTarget(1, 1, {
    type: rtType,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    depthBuffer: true,
    stencilBuffer: false,
  });

  const blurTaps = mobile ? 4 : 6;
  const raySamples = mobile ? 5 : 8;
  const uniforms = {
    tScene: { value: rtScene.texture as T.Texture },
    uTime: { value: 0 },
    uAspect: { value: 1 },
    uVel: { value: new T.Vector2() },
    uKeyUv: { value: new T.Vector2(0.22, 0.88) },
    uCursorUv: { value: new T.Vector2(0.5, 0.5) },
    uCursorPower: { value: 0.08 },
    uBurstOrigin: { value: new T.Vector2(0.5, 0.5) },
    uBurstAmt: { value: 0 },
    uMotionScale: { value: 1 },
  };

  const material = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    vertexShader: FULLSCREEN_VERT,
    fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D tScene;
      uniform float uTime, uAspect, uCursorPower, uBurstAmt, uMotionScale;
      uniform vec2 uVel, uKeyUv, uCursorUv, uBurstOrigin;
      ${SHARED_GLSL}

      void main() {
        vec4 curr = texture2D(tScene, vUv);

        // Tight IGN-dithered velocity blur active only during fast swipes, tilt, or scatter bursts.
        vec2 burstDir = vUv - uBurstOrigin;
        float burstLen = length(burstDir);
        vec2 radial = burstLen > 0.001 ? burstDir / burstLen : vec2(0.0);
        vec2 rawStep = (uVel * 0.34 + radial * uBurstAmt * 0.0075 * clamp(burstLen * 2.0, 0.1, 1.0)) * uMotionScale;
        float rawMag = length(rawStep);
        float blurAmt = smoothstep(0.0016, 0.013, rawMag) * uMotionScale;

        vec4 base = curr;
        if (blurAmt > 0.005) {
          vec2 dir = rawStep * min(1.0, 0.011 / max(rawMag, 0.0001)) * blurAmt;
          float jitter = atmIgn(gl_FragCoord.xy) - 0.5;
          vec4 acc = curr * 1.6;
          float wSum = 1.6;
          for (int i = 1; i <= ${blurTaps}; i++) {
            float t = (float(i) + jitter) / float(${blurTaps});
            float w = 1.0 - t * 0.58;
            vec2 off = dir * t;
            acc += texture2D(tScene, clamp(vUv - off, 0.0, 1.0)) * w;
            wSum += w;
          }
          base = acc / wSum;
        }

        // Occlusion-aware volumetric shafts localized strictly behind/between pieces (via 1 - alpha).
        vec2 ratio = vec2(uAspect, 1.0) / max(1.0, min(1.0, uAspect));
        vec2 p = vUv * ratio;
        float mist = atmFbm(p * 2.4 + vec2(uTime * 0.04, -uTime * 0.025));

        vec2 deltaKey = (uKeyUv - vUv) * (0.68 / float(${raySamples}));
        float raysKey = 0.0;
        float kWeight = 1.0;
        vec2 kUv = vUv;
        for (int i = 0; i < ${raySamples}; i++) {
          kUv += deltaKey;
          float occ = texture2D(tScene, clamp(kUv, 0.0, 1.0)).a;
          raysKey += (1.0 - occ * 0.94) * kWeight;
          kWeight *= 0.84;
        }
        raysKey /= float(${raySamples});
        float keyDist = length((vUv - uKeyUv) * ratio);
        float keyFalloff = exp(-keyDist * 1.9);

        vec2 deltaCur = (uCursorUv - vUv) * 0.16;
        float raysCur = 0.0;
        for (int j = 1; j <= 4; j++) {
          float occ = texture2D(tScene, clamp(vUv + deltaCur * float(j), 0.0, 1.0)).a;
          raysCur += 1.0 - occ * 0.9;
        }
        raysCur *= 0.25;
        float curDist = length((vUv - uCursorUv) * ratio);
        float curGlow = exp(-curDist * 2.9) * clamp(uCursorPower, 0.0, 1.1);

        float edge = 1.0 - smoothstep(0.39, 0.50, max(abs(vUv.x - 0.5), abs(vUv.y - 0.5)));
        float gapMask = (1.0 - base.a) * edge;

        float shaftKey = raysKey * keyFalloff * (0.16 + 0.16 * mist);
        float shaftCur = raysCur * curGlow * (0.18 + 0.14 * mist);
        vec3 fogRgb = (vec3(0.16, 0.30, 0.92) * shaftKey + vec3(0.12, 0.34, 1.0) * shaftCur) * gapMask;
        float fogAlpha = clamp((shaftKey + shaftCur) * gapMask * 0.85, 0.0, 0.28);

        gl_FragColor = vec4(base.rgb + fogRgb, clamp(base.a + fogAlpha, 0.0, 1.0));
        #include <colorspace_fragment>
      }
    `,
  });

  const quad = new FullScreenQuad(material);
  const clearColor = new T.Color();

  return {
    setSize(pixelWidth: number, pixelHeight: number) {
      rtScene.setSize(Math.max(1, Math.round(pixelWidth)), Math.max(1, Math.round(pixelHeight)));
    },
    render(p: HeroAtmosphereParams) {
      const prevAlpha = renderer.getClearAlpha();
      renderer.getClearColor(clearColor);
      renderer.setRenderTarget(rtScene);
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, true, false);
      renderer.render(scene, camera);
      renderer.setClearColor(clearColor, prevAlpha);

      uniforms.uTime.value = p.time;
      uniforms.uAspect.value = p.aspect;
      uniforms.uVel.value.set(p.velX, p.velY);
      uniforms.uCursorUv.value.set(p.cursorX, p.cursorY);
      uniforms.uCursorPower.value = p.cursorPower;
      uniforms.uBurstOrigin.value.set(p.burstOriginX, p.burstOriginY);
      uniforms.uBurstAmt.value = p.burstAmt;
      uniforms.uMotionScale.value = p.motionScale;

      renderer.setRenderTarget(null);
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, false, false);
      quad.render(renderer);
    },
    dispose() {
      rtScene.dispose();
      material.dispose();
      quad.dispose();
    },
  };
}

export interface JourneyAtmosphereParams {
  time: number;
  aspect: number;
  lightX: number;
  lightY: number;
  rayStrength: number;
  fogDensity: number;
  fogR: number;
  fogG: number;
  fogB: number;
  radialBlur: number;
  panX: number;
  panY: number;
  centerX: number;
  centerY: number;
  finaleFade: number;
  reduced: boolean;
}

/**
 * Stateless linear-HDR EffectComposer pass providing analytical volumetric light shafts
 * (never duplicating bright foreground astronaut pixels) and peripheral speed blur.
 */
export class JourneyAtmospherePass extends Pass {
  private material: T.ShaderMaterial;
  private quad: FullScreenQuad;

  uniforms: {
    tDiffuse: { value: T.Texture | null };
    uTime: { value: number };
    uAspect: { value: number };
    uLightUv: { value: T.Vector2 };
    uRayStrength: { value: number };
    uFogDensity: { value: number };
    uFogColor: { value: T.Vector3 };
    uRadialBlur: { value: number };
    uPanVel: { value: T.Vector2 };
    uBlurCenter: { value: T.Vector2 };
    uFinaleFade: { value: number };
  };

  constructor(mobile: boolean) {
    super();
    this.needsSwap = true;

    const blurTaps = mobile ? 4 : 5;

    this.uniforms = {
      tDiffuse: { value: null },
      uTime: { value: 0 },
      uAspect: { value: 1 },
      uLightUv: { value: new T.Vector2(0.28, 0.72) },
      uRayStrength: { value: 0.2 },
      uFogDensity: { value: 0.06 },
      uFogColor: { value: new T.Vector3(0.06, 0.18, 0.56) },
      uRadialBlur: { value: 0 },
      uPanVel: { value: new T.Vector2() },
      uBlurCenter: { value: new T.Vector2(0.5, 0.5) },
      uFinaleFade: { value: 0 },
    };

    this.material = new T.ShaderMaterial({
      uniforms: this.uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: `
        varying vec2 vUv;
        uniform sampler2D tDiffuse;
        uniform float uTime, uAspect, uRayStrength, uFogDensity, uRadialBlur, uFinaleFade;
        uniform vec2 uLightUv, uPanVel, uBlurCenter;
        uniform vec3 uFogColor;
        ${SHARED_GLSL}

        void main() {
          vec3 base = texture2D(tDiffuse, vUv).rgb;

          // 1. Peripheral-only radial speed blur: keep central astronaut zone completely sharp (zero ghosting).
          vec2 toEdge = vUv - uBlurCenter;
          float dist = length(toEdge);
          float radialMask = smoothstep(0.38, 0.94, dist);
          vec2 blurVec = toEdge * (uRadialBlur * radialMask) + uPanVel * radialMask;
          float blurMag = length(blurVec);

          vec3 col = base;
          if (blurMag > 0.0009) {
            vec2 maxBlur = blurVec * min(1.0, 0.015 / blurMag);
            float jitter = atmIgn(gl_FragCoord.xy) - 0.5;
            vec3 acc = base * 1.4;
            float wSum = 1.4;
            for (int i = 1; i <= ${blurTaps}; i++) {
              float t = (float(i) + jitter) / float(${blurTaps});
              float w = 1.0 - t * 0.55;
              vec2 off = maxBlur * t;
              acc += texture2D(tDiffuse, clamp(vUv - off, 0.0, 1.0)).rgb * w;
              wSum += w;
            }
            col = acc / wSum;
          }

          // 2. Smooth organic volumetric mist cone (no starburst spokes or pixel cloning).
          vec2 ratio = vec2(uAspect, 1.0);
          float lightDist = length((vUv - uLightUv) * ratio);
          float mist = atmFbm(vUv * ratio * 2.4 + vec2(uTime * 0.04, -uTime * 0.028));
          float cone = exp(-lightDist * 2.1);

          float clarity = 1.0 - uFinaleFade * 0.85;
          float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
          float foregroundKeep = 1.0 - smoothstep(0.28, 0.72, lum) * 0.82;

          float haze = cone * (0.35 + 0.65 * mist) * (uFogDensity + uRayStrength * 0.25);
          col += uFogColor * haze * clarity * foregroundKeep;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.quad = new FullScreenQuad(this.material);
  }

  update(p: JourneyAtmosphereParams) {
    this.uniforms.uTime.value = p.time;
    this.uniforms.uAspect.value = p.aspect;
    this.uniforms.uLightUv.value.set(p.lightX, p.lightY);
    this.uniforms.uRayStrength.value = p.rayStrength;
    this.uniforms.uFogDensity.value = p.fogDensity;
    this.uniforms.uFogColor.value.set(p.fogR, p.fogG, p.fogB);
    this.uniforms.uRadialBlur.value = p.reduced ? 0 : p.radialBlur;
    this.uniforms.uPanVel.value.set(p.reduced ? 0 : p.panX, p.reduced ? 0 : p.panY);
    this.uniforms.uBlurCenter.value.set(p.centerX, p.centerY);
    this.uniforms.uFinaleFade.value = p.finaleFade;
  }

  render(
    renderer: T.WebGLRenderer,
    writeBuffer: T.WebGLRenderTarget,
    readBuffer: T.WebGLRenderTarget,
  ) {
    this.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    if (this.clear) renderer.clear();
    this.quad.render(renderer);
  }

  dispose() {
    this.material.dispose();
    this.quad.dispose();
  }
}
