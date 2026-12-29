import { useMemo } from "react";
import { createPortal } from "react-dom";

const COLORS = [
  "#38BDF8", // 天蓝
  "#A78BFA", // 紫
  "#A3E635", // 嫩绿
  "#F43F5E", // 玫红
  "#FACC15", // 明黄
  "#FFFFFF", // 白
  "#CBD5E1", // 银灰
];

interface Dot {
  left: number;
  size: number;
  delay: number;
  duration: number;
  drift: number;
  color: string;
  opacity: number;
}

/** 参考图里的彩色圆点彩带：从顶部飘落、轻微摆动 */
export default function YearConfetti({ count = 46 }: { count?: number }) {
  const dots = useMemo<Dot[]>(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: ((i * 37.3 + Math.random() * 24) % 100),
        size: 8 + Math.random() * 7,
        delay: Math.random() * 1.6,
        duration: 2.6 + Math.random() * 1.9,
        drift: (Math.random() - 0.5) * 90,
        color: COLORS[i % COLORS.length],
        opacity: 0.75 + Math.random() * 0.25,
      })),
    [count],
  );

  return createPortal(
    <>
      <style>{`
        @keyframes ygConfettiFall {
          0%   { transform: translate3d(0, -14vh, 0) rotate(0deg); opacity: 0; }
          8%   { opacity: var(--dot-opacity, 1); }
          88%  { opacity: var(--dot-opacity, 1); }
          100% { transform: translate3d(var(--dot-drift, 0px), 108vh, 0) rotate(220deg); opacity: 0; }
        }
      `}</style>
      <div className="pointer-events-none fixed inset-0 z-[140] overflow-hidden">
        {dots.map((d, i) => (
          <span
            key={i}
            className="absolute rounded-full"
            style={{
              left: `${d.left}%`,
              top: 0,
              width: d.size,
              height: d.size,
              backgroundColor: d.color,
              opacity: d.opacity,
              animation: `ygConfettiFall ${d.duration}s linear ${d.delay}s 2 both`,
              ["--dot-drift" as string]: `${d.drift}px`,
              ["--dot-opacity" as string]: d.opacity,
            }}
          />
        ))}
      </div>
    </>,
    document.body,
  );
}
