import { createPortal } from "react-dom";
import { CalendarRange, Sparkles, X } from "lucide-react";
import { t } from "@/store/useI18nStore";
import { playCelebrateSound } from "@/lib/celebrateSound";
import YearConfetti from "@/components/YearConfetti";

const SEEN_KEY = "zwba_year_guide_seen";
const OPENED_KEY = "zwba_year_opened";

/** 首次引导是否已经展示过 */
export function hasSeenYearGuide(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

export function markYearGuideSeen(): void {
  try {
    localStorage.setItem(SEEN_KEY, "1");
  } catch {
    /* ignore */
  }
}

/** 用户是否点开过年度总结（用于入口的「新」角标） */
export function hasOpenedYearSummary(): boolean {
  try {
    return localStorage.getItem(OPENED_KEY) === "1";
  } catch {
    return false;
  }
}

export function markYearSummaryOpened(): void {
  try {
    localStorage.setItem(OPENED_KEY, "1");
  } catch {
    /* ignore */
  }
}

interface YearGuideProps {
  open: boolean;
  onClose: () => void;
  onGo: () => void;
}

/** 首次打开 App 时的年度总结入口引导（仅展示一次） */
export default function YearGuide({ open, onClose, onGo }: YearGuideProps) {
  if (!open) return null;

  return createPortal(
    <>
    <YearConfetti count={40} />
    <div className="fixed inset-0 z-[135] flex items-center justify-center p-6">
      <div
        className="absolute inset-0 animate-fadeIn bg-ink-950/80 backdrop-blur-sm"
        onPointerDown={onClose}
        aria-hidden
      />
      <div
        className="relative w-full max-w-sm animate-slideUp overflow-hidden rounded-3xl border border-amber/30 bg-ink-900 p-6 shadow-glow"
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-amber/15 blur-3xl" />
        <button
          onClick={onClose}
          className="absolute right-4 top-4 z-10 text-muted hover:text-mist"
          aria-label={t("announcement.close")}
        >
          <X size={18} />
        </button>

        <div className="relative mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber/15 text-amber-glow">
          <CalendarRange size={26} strokeWidth={1.9} />
        </div>

        <div className="relative mb-2 inline-flex items-center gap-1 rounded-full border border-amber/25 bg-amber/10 px-2.5 py-0.5 text-[10px] text-amber-glow">
          <Sparkles size={11} />
          {t("year.guideEyebrow")}
        </div>
        <h3 className="relative font-display text-xl text-cream">{t("year.guideTitle")}</h3>
        <p className="relative mt-2 text-sm leading-relaxed text-mist">
          {t("year.guideDesc")}
        </p>
        <p className="relative mt-2 text-xs text-amber-glow/90">{t("year.guidePath")}</p>

        <div className="relative mt-6 flex gap-2.5">
          <button
            onClick={onClose}
            className="flex-1 rounded-full border border-line bg-ink-800 py-2.5 text-sm text-mist transition-colors hover:bg-ink-700"
          >
            {t("year.guideLater")}
          </button>
          <button
            onClick={() => {
              playCelebrateSound();
              onGo();
            }}
            className="flex-[1.4] rounded-full bg-amber py-2.5 text-sm font-medium text-ink-950 transition-colors hover:bg-amber-glow"
          >
            {t("year.guideGo")}
          </button>
        </div>
      </div>
    </div>
    </>,
    document.body,
  );
}
