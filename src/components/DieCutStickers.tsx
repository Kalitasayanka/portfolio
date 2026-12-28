import { type CSSProperties, forwardRef, useImperativeHandle, useRef } from 'react';

export interface DieCutStickersHandle {
  update: (reveal: number, time: number) => void;
}

interface StickerItem {
  id: string;
  baseX: string;
  baseY: string;
  size: number;
  rotate: number;
  burstX: number;
  burstY: number;
  bobPhase: number;
  render: () => JSX.Element;
}

const STICKERS: StickerItem[] = [
  {
    id: 'gamepad',
    baseX: '9%',
    baseY: '23%',
    size: 117,
    rotate: -16,
    burstX: -140,
    burstY: -90,
    bobPhase: 0.4,
    render: () => (
      <svg viewBox="0 0 150 110" width="100%" height="100%">
        <g stroke="#ffffff" strokeWidth="14" strokeLinejoin="round" strokeLinecap="round">
          <path
            d="M36 28 h78 c20 0 26 26 19 48 c-5 15 -19 18 -29 6 l-10 -12 h-38 l-10 12 c-10 12 -24 9 -29 -6 c-7 -22 -1 -48 19 -48z"
            fill="#3255ff"
          />
        </g>
        <path
          d="M36 28 h78 c20 0 26 26 19 48 c-5 15 -19 18 -29 6 l-10 -12 h-38 l-10 12 c-10 12 -24 9 -29 -6 c-7 -22 -1 -48 19 -48z"
          fill="#3255ff"
          stroke="#0c1020"
          strokeWidth="3.5"
        />
        <rect
          x="38"
          y="42"
          width="10"
          height="24"
          rx="2"
          fill="#adc0ff"
          stroke="#0c1020"
          strokeWidth="2.5"
        />
        <rect
          x="31"
          y="49"
          width="24"
          height="10"
          rx="2"
          fill="#adc0ff"
          stroke="#0c1020"
          strokeWidth="2.5"
        />
        <circle cx="102" cy="46" r="5.5" fill="#ff3b7f" stroke="#0c1020" strokeWidth="2" />
        <circle cx="114" cy="54" r="5.5" fill="#ffd93d" stroke="#0c1020" strokeWidth="2" />
        <circle cx="96" cy="58" r="5.5" fill="#adc0ff" stroke="#0c1020" strokeWidth="2" />
      </svg>
    ),
  },
  {
    id: 'd20',
    baseX: '79%',
    baseY: '33%',
    size: 99,
    rotate: 18,
    burstX: 120,
    burstY: 36,
    bobPhase: 2.1,
    render: () => (
      <svg viewBox="0 0 120 120" width="100%" height="100%">
        <polygon
          points="60,12 104,37 104,83 60,108 16,83 16,37"
          fill="#0c0e16"
          stroke="#ffffff"
          strokeWidth="14"
          strokeLinejoin="round"
        />
        <polygon
          points="60,12 104,37 104,83 60,108 16,83 16,37"
          fill="#0c0e16"
          stroke="#adc0ff"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <polygon points="60,26 88,74 32,74" fill="none" stroke="#ffffff" strokeWidth="2.5" />
        <text
          x="60"
          y="66"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="22"
          fontWeight="800"
          fontFamily="Inter Variable, sans-serif"
        >
          20
        </text>
      </svg>
    ),
  },
  {
    id: 'iitm',
    baseX: '19%',
    baseY: '76%',
    size: 108,
    rotate: -9,
    burstX: -90,
    burstY: 105,
    bobPhase: 5.9,
    render: () => (
      <svg viewBox="0 0 156 80" width="100%" height="100%">
        <rect
          x="14"
          y="14"
          width="128"
          height="52"
          rx="14"
          fill="#ffffff"
          stroke="#ffffff"
          strokeWidth="12"
        />
        <rect
          x="14"
          y="14"
          width="128"
          height="52"
          rx="14"
          fill="#0c1020"
          stroke="#3255ff"
          strokeWidth="3.5"
        />
        <text
          x="78"
          y="38"
          textAnchor="middle"
          fill="#adc0ff"
          fontSize="13"
          fontWeight="700"
          fontFamily="Plex Mono, monospace"
        >
          IITM
        </text>
        <text
          x="78"
          y="55"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="11"
          fontWeight="600"
          fontFamily="Plex Mono, monospace"
        >
          GAME DEV
        </text>
      </svg>
    ),
  },
];
const badges = [
  ['★', '#ff315c', 5, 72],
  ['✦', '#fff136', 78, 12],
  ['♥', '#fb276d', 63, 76],
  ['✿', '#fc46ff', 19, 42],
  ['☺', '#ffeb00', 67, 31],
  ['✶', '#90ff37', 39, 7],
  ['✦', '#5bf7fa', 84, 60],
  ['★', '#ff8b18', 28, 14],
  ['☺', '#9afb41', -2, 9],
  ['♥', '#ff3957', 89, 24],
  ['✿', '#fa6cff', 96, 82],
  ['✶', '#e0ff40', 31, 65],
] as const;
badges.forEach(([icon, fill, x, y], i) =>
  STICKERS.push({
    id: 'symbol' + i,
    baseX: x + '%',
    baseY: y + '%',
    size: 54 + ((i * 41) % 74),
    rotate: ((i % 3) - 1) * 21,
    burstX: (50 - x) * 8,
    burstY: (50 - y) * 5,
    bobPhase: i,
    render: () => (
      <svg viewBox="0 0 120 120" aria-hidden="true">
        {[12, 5, 0].map((stroke, j) => (
          <text
            key={j}
            x="60"
            y="92"
            textAnchor="middle"
            fontFamily="Segoe UI Symbol,Arial,sans-serif"
            fontWeight="bold"
            fontSize="88"
            strokeLinejoin="round"
            stroke={j === 0 ? 'white' : 'black'}
            strokeWidth={stroke}
            fill={fill}
          >
            {icon}
          </text>
        ))}
      </svg>
    ),
  }),
);
const phoneSlots = [
  [6, 20],
  [82, 49],
  [13, 76],
  [5, 62],
  [70, 13],
  [65, 78],
  [7, 42],
  [79, 30],
  [32, 12],
  [84, 67],
  [26, 60],
  [4, 31],
  [53, 21],
  [88, 83],
  [39, 73],
];
export const DieCutStickers = forwardRef<DieCutStickersHandle>(function DieCutStickers(_, ref) {
  const elRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dragOffsets = useRef<{ x: number; y: number }[]>(STICKERS.map(() => ({ x: 0, y: 0 })));
  const hidden = useRef(false);
  const dragState = useRef<{
    idx: number;
    startX: number;
    startY: number;
    ox: number;
    oy: number;
    pointer: number;
    left: number;
    top: number;
    right: number;
    bottom: number;
  } | null>(null);

  useImperativeHandle(ref, () => ({
    update: (reveal: number, time: number) => {
      if (reveal === 0 && hidden.current) return;
      hidden.current = reveal === 0;
      for (let i = 0; i < STICKERS.length; i++) {
        const el = elRefs.current[i];
        if (!el) continue;
        const item = STICKERS[i];
        const delay = (i % 4) * 0.065;
        const clamped = Math.max(0, Math.min(1, (reveal - delay) / (1 - delay)));
        const t = 1 - clamped;
        const spring = 1 - t * t * (1 - 2.3 * clamped);
        const drag = dragOffsets.current[i];

        const bobY = Math.sin(time * 1.7 + item.bobPhase) * 4 * clamped;
        const bobRot = Math.cos(time * 1.3 + item.bobPhase) * 1.8 * clamped;
        const scale = 0.22 + spring * 0.78;
        const tx =
          (1 - spring) * item.burstX * Math.min(1, innerWidth / 980) +
          drag.x +
          Math.sin(time * 0.75 + item.bobPhase) * 5;
        const ty = (1 - spring) * (innerHeight * 0.83 + item.burstY) + bobY + drag.y;
        const rot = item.rotate + bobRot + (1 - spring) * (item.burstX > 0 ? 110 : -110);

        el.style.opacity = clamped > 0.02 ? String(Math.min(1, clamped * 1.5)) : '0';
        el.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${scale}) rotate(${rot}deg)`;
        el.style.pointerEvents = clamped > 0.35 ? 'auto' : 'none';
      }
    },
  }));

  return (
    <div className="stickers-layer">
      {STICKERS.map((item, i) => (
        <div
          key={item.id}
          ref={(node) => {
            elRefs.current[i] = node;
          }}
          className="diecut-sticker"
          style={
            {
              '--phone-x': phoneSlots[i][0] + '%',
              '--phone-y': phoneSlots[i][1] + '%',
              left: item.baseX,
              top: item.baseY,
              width: item.size,
              opacity: 0,
              pointerEvents: 'none',
            } as CSSProperties
          }
          title="Drag sticker"
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            const r = e.currentTarget.getBoundingClientRect();
            dragState.current = {
              pointer: e.pointerId,
              left: -r.left,
              top: -r.top,
              right: innerWidth - r.right,
              bottom: innerHeight - r.bottom,
              idx: i,
              startX: e.clientX,
              startY: e.clientY,
              ox: dragOffsets.current[i].x,
              oy: dragOffsets.current[i].y,
            };
          }}
          onPointerMove={(e) => {
            if (
              !dragState.current ||
              dragState.current.idx !== i ||
              dragState.current.pointer !== e.pointerId
            )
              return;
            const d = dragState.current;
            dragOffsets.current[i] = {
              x: d.ox + Math.min(d.right, Math.max(d.left, e.clientX - d.startX)),
              y: d.oy + Math.min(d.bottom, Math.max(d.top, e.clientY - d.startY)),
            };
          }}
          onPointerUp={() => {
            dragState.current = null;
          }}
          onPointerCancel={() => {
            dragState.current = null;
          }}
        >
          {item.render()}
        </div>
      ))}
    </div>
  );
});
