import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { t } from "@/store/useI18nStore";
import { useUIStore } from "@/store/useUIStore";
import YearConfetti from "@/components/YearConfetti";

interface ArrowGeom {
  vw: number;
  vh: number;
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  endX: number;
  endY: number;
}

const ENTRY_SELECTOR = "[data-year-entry-icon]";

/** 只有目标入口确实在当前视口内可见时才返回箭头几何，避免指错位置 */
function measureArrow(vw: number, vh: number): ArrowGeom | null {
  const el = document.querySelector(ENTRY_SELECTOR);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (r.width <= 0 || r.height <= 0) return null;
  if (r.bottom < 24 || r.top > vh - 24 || r.right < 24 || r.left > vw - 24) return null;
  const style = getComputedStyle(el);
  if (style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0) {
    return null;
  }
  const endX = r.left + r.width / 2;
  const endY = r.top + r.height / 2 + 8;
  const startX = Math.max(28, Math.min(vw - 120, endX - 210));
  const startY = Math.min(vh - 150, Math.max(120, r.bottom + 150));
  return {
    vw,
    vh,
    startX,
    startY,
    ctrlX: startX + 55,
    ctrlY: startY - 145,
    endX,
    endY,
  };
}

/** 跳转到洞察页后的引导动画：彩带飘落 + 红箭头实时指向年度总结入口 */
export default function YearCelebration({
  token,
  onDone,
}: {
  token: number;
  onDone: () => void;
}) {
  const view = useUIStore((s) => s.view);
  const subTab = useUIStore((s) => s.overviewSubTab);
  const atTarget = view === "overview" && subTab === "insights";
  const [geom, setGeom] = useState<ArrowGeom | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    let raf = 0;
    const schedule = () => {
      if (cancelled || raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        if (cancelled) return;
        setGeom(atTarget ? measureArrow(window.innerWidth, window.innerHeight) : null);
      });
    };
    schedule();
    // 兜底一帧：部分 WebView / 无头环境下 rAF 不会主动推进
    const kickTimer = setTimeout(schedule, 120);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, true);
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    const timer = setTimeout(onDone, 5500);
    return () => {
      cancelled = true;
      clearTimeout(kickTimer);
      clearTimeout(timer);
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule, true);
      observer.disconnect();
    };
  }, [token, onDone, atTarget]);

  if (!token) return null;

  return createPortal(
    <>
      <YearConfetti count={52} />
      <style>{`
        @keyframes ygArrowBob {
          0%,100% { transform: translateY(0); }
          50%     { transform: translateY(-9px); }
        }
        @keyframes ygTipPop {
          0%   { opacity: 0; transform: translateY(14px) scale(0.9); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>
      <div
        className="fixed inset-0 z-[145]"
        onPointerDown={onDone}
        aria-hidden
      >
        {geom && (
          <>
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full"
              viewBox={`0 0 ${geom.vw} ${geom.vh}`}
            >
              <defs>
                <marker
                  id="ygArrowHead"
                  markerUnits="userSpaceOnUse"
                  markerWidth="38"
                  markerHeight="38"
                  refX="30"
                  refY="19"
                  orient="auto"
                >
                  <path d="M0,0 L38,19 L0,38 Z" fill="#EF4444" />
                </marker>
              </defs>
              <path
                d={`M ${geom.startX} ${geom.startY} Q ${geom.ctrlX} ${geom.ctrlY} ${geom.endX} ${geom.endY}`}
                fill="none"
                stroke="#EF4444"
                strokeWidth="20"
                strokeLinecap="round"
                markerEnd="url(#ygArrowHead)"
                style={{
                  animation: "ygTipPop 0.5s ease-out both, ygArrowBob 1.6s ease-in-out 0.5s infinite",
                }}
              />
            </svg>
            <div
              className="pointer-events-none absolute flex flex-col items-center gap-1"
              style={{
                left: Math.max(12, geom.startX - 95),
                top: Math.min(geom.startY + 52, geom.vh - 96),
                animation: "ygTipPop 0.45s ease-out 0.5s both",
              }}
            >
              <div className="text-3xl leading-none">👀&nbsp;&nbsp;✌️</div>
              <div className="rounded-full border border-amber/40 bg-ink-950/90 px-3 py-1 text-xs font-medium text-amber-glow shadow-glow">
                {t("year.celebrateTip")}
              </div>
            </div>
          </>
        )}
      </div>
    </>,
    document.body,
  );
}
