import { useEffect, useState } from 'react';

// Generates a pure optical glass meniscus normal map modeled after imageLens.ts:
// curved dome + strong rim bevel + subtle concentric ripple (no blur).
function buildGlassMeniscusMap(rimPower: number, rimStrength: number, rippleStrength: number): string {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(size, size);
  const d = img.data;
  const half = size * 0.5;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (x - half) / half;
      const ny = (y - half) / half;
      const r = Math.pow(Math.pow(Math.abs(nx), 2.8) + Math.pow(Math.abs(ny), 2.8), 1 / 2.8);
      const rc = Math.max(0, Math.min(1, r));
      const len = Math.hypot(nx, ny) || 1;
      const ux = nx / len;
      const uy = ny / len;

      const dome = -Math.exp(-rc * rc * 2.1) * rc * 0.3;
      const edgeRim = Math.pow(rc, rimPower) * rimStrength;
      const ripple = Math.sin(rc * 14.0) * rippleStrength * Math.exp(-rc * 0.9) * rc;
      const mag = dome + edgeRim + ripple;

      const edgeFade = rc > 0.96 ? Math.max(0, (1 - rc) / 0.04) : 1;
      const dx = ux * mag * edgeFade;
      const dy = uy * mag * edgeFade;

      const idx = (y * size + x) * 4;
      d[idx] = Math.max(0, Math.min(255, Math.round(128 + dx * 124)));
      d[idx + 1] = Math.max(0, Math.min(255, Math.round(128 + dy * 124)));
      d[idx + 2] = 128;
      d[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

// Mounts hidden zero-blur optical refraction filters with chromatic RGB edge dispersion
// consumed by buttons, controls, inputs, and popups via CSS backdrop-filter.
export function PageLens({ motion }: { motion: boolean }) {
  const [maps, setMaps] = useState<{ lens: string; subtle: string } | null>(null);

  useEffect(() => {
    if (!motion) return;
    setMaps({
      lens: buildGlassMeniscusMap(2.7, 0.94, 0.12),
      subtle: buildGlassMeniscusMap(3.6, 0.68, 0.05),
    });
  }, [motion]);

  if (!motion || !maps) return null;

  return (
    <svg className="page-lens-defs" aria-hidden="true" width="0" height="0">
      <defs>
        <filter
          id="apple-liquid-glass"
          x="0%"
          y="0%"
          width="100%"
          height="100%"
          colorInterpolationFilters="sRGB"
        >
          <feImage
            href={maps.lens}
            x="0"
            y="0"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            result="meniscus"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="meniscus"
            scale="20"
            xChannelSelector="R"
            yChannelSelector="G"
            result="dispR"
          />
          <feColorMatrix
            in="dispR"
            type="matrix"
            values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
            result="red"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="meniscus"
            scale="14"
            xChannelSelector="R"
            yChannelSelector="G"
            result="dispG"
          />
          <feColorMatrix
            in="dispG"
            type="matrix"
            values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
            result="green"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="meniscus"
            scale="8"
            xChannelSelector="R"
            yChannelSelector="G"
            result="dispB"
          />
          <feColorMatrix
            in="dispB"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
            result="blue"
          />
          <feBlend in="red" in2="green" mode="screen" result="rg" />
          <feBlend in="rg" in2="blue" mode="screen" />
        </filter>

        <filter
          id="apple-liquid-glass-subtle"
          x="0%"
          y="0%"
          width="100%"
          height="100%"
          colorInterpolationFilters="sRGB"
        >
          <feImage
            href={maps.subtle}
            x="0"
            y="0"
            width="100%"
            height="100%"
            preserveAspectRatio="none"
            result="meniscus"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="meniscus"
            scale="11"
            xChannelSelector="R"
            yChannelSelector="G"
            result="dispR"
          />
          <feColorMatrix
            in="dispR"
            type="matrix"
            values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
            result="red"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="meniscus"
            scale="8"
            xChannelSelector="R"
            yChannelSelector="G"
            result="dispG"
          />
          <feColorMatrix
            in="dispG"
            type="matrix"
            values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0"
            result="green"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="meniscus"
            scale="5"
            xChannelSelector="R"
            yChannelSelector="G"
            result="dispB"
          />
          <feColorMatrix
            in="dispB"
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0"
            result="blue"
          />
          <feBlend in="red" in2="green" mode="screen" result="rg" />
          <feBlend in="rg" in2="blue" mode="screen" />
        </filter>
      </defs>
    </svg>
  );
}
