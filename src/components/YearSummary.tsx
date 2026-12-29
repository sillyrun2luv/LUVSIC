import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, X, RefreshCw } from "lucide-react";
import type { RecordEntry } from "@/types";
import { yearSummary, yearsWithRecords } from "@/lib/yearStats";
import { formatDateCN, formatDateShort, formatDuration, formatInterval } from "@/lib/date";
import { t } from "@/store/useI18nStore";
import StatCard from "@/components/StatCard";
import SectionTitle from "@/components/SectionTitle";
import HourHeatmap from "@/components/charts/HourHeatmap";
import MaterialBars from "@/components/charts/MaterialBars";
import { cn } from "@/lib/utils";

interface YearSummaryProps {
  records: RecordEntry[];
  onClose: () => void;
}

const NOTE_PAGE_SIZE = 5;

/** 年度总结：全屏回顾视图（按年聚合统计） */
export default function YearSummary({ records, onClose }: YearSummaryProps) {
  const currentYear = new Date().getFullYear();

  const years = useMemo(() => {
    const ys = yearsWithRecords(records);
    if (ys.length === 0) return [currentYear];
    if (!ys.includes(currentYear)) ys.push(currentYear);
    return ys.sort((a, b) => a - b);
  }, [records, currentYear]);

  const [year, setYear] = useState<number>(() => {
    const withData = yearsWithRecords(records);
    if (withData.includes(currentYear)) return currentYear;
    return withData.length > 0 ? withData[withData.length - 1] : currentYear;
  });

  const [notePage, setNotePage] = useState(0);
  const data = useMemo(() => yearSummary(records, year), [records, year]);
  const pagedNotes = useMemo(() => {
    const list = data.notes;
    const size = Math.min(NOTE_PAGE_SIZE, list.length);
    if (size === 0) return [];
    return Array.from({ length: size }, (_, i) => list[(notePage * NOTE_PAGE_SIZE + i) % list.length]);
  }, [data.notes, notePage]);
  const idx = years.indexOf(year);
  const canPrev = idx > 0;
  const canNext = idx >= 0 && idx < years.length - 1;

  const maxMonth = Math.max(1, ...data.months.map((m) => m.count));
  const maxWeekday = Math.max(1, ...data.weekday);
  const spanDays =
    data.firstRecord !== null && data.lastRecord !== null
      ? Math.round((data.lastRecord - data.firstRecord) / 86400000) + 1
      : 0;

  const compareText = useMemo(() => {
    if (data.prevYearCount === 0) {
      return data.count > 0 ? t("year.compareNone") : "—";
    }
    const diff = data.count - data.prevYearCount;
    if (diff === 0) return t("year.compareSame");
    const pct = Math.round((Math.abs(diff) / data.prevYearCount) * 100);
    return diff > 0 ? t("year.compareUp", pct) : t("year.compareDown", pct);
  }, [data]);

  const highlights: { label: string; value: string }[] = [
    {
      label: t("year.longestStreak"),
      value: t("year.longestStreakValue", data.longestStreak),
    },
    {
      label: t("year.busiestDay"),
      value: data.busiestDay
        ? t("year.busiestDayValue", data.busiestDay.count, formatDateShort(data.busiestDay.day))
        : "—",
    },
    {
      label: t("year.peakMonth"),
      value: data.peakMonth !== null ? t("year.peakMonthValue", data.peakMonth) : "—",
    },
    {
      label: t("year.peakHour"),
      value: data.peakHour !== null ? t("year.peakHourValue", data.peakHour, data.peakHour) : "—",
    },
    {
      label: t("year.avgInterval"),
      value: data.avgIntervalMs > 0 ? formatInterval(data.avgIntervalMs) : "—",
    },
    { label: t("year.compare"), value: compareText },
  ];

  return createPortal(
    <div className="fixed inset-0 z-50 overflow-y-auto bg-ink-950">
      <div className="mx-auto max-w-2xl animate-fadeIn px-4 pb-16 pt-5">
        {/* 顶栏 */}
        <div className="mb-6 flex items-center justify-between">
          <span className="label-eyebrow">{t("year.title")}</span>
          <button
            onClick={onClose}
            aria-label={t("common.close")}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-line text-muted transition-colors hover:text-cream"
          >
            <X size={18} />
          </button>
        </div>

        {/* 年份标题 + 切换 */}
        <header className="mb-8 flex items-end justify-between gap-4">
          <div>
            <p className="label-eyebrow mb-2">{t("year.eyebrow")}</p>
            <h1 className="font-display text-5xl font-medium leading-none text-cream">
              {year}
              <span className="text-amber-glow">.</span>
            </h1>
            <p className="mt-2 text-sm text-muted">{t("year.subtitle")}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              disabled={!canPrev}
              onClick={() => { if (canPrev) { setYear(years[idx - 1]); setNotePage(0); } }}
              aria-label={t("year.prevYear")}
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-full border border-line transition-colors",
                canPrev
                  ? "text-mist hover:border-amber/50 hover:text-amber-glow"
                  : "cursor-not-allowed text-muted/30",
              )}
            >
              <ChevronLeft size={16} />
            </button>
            <span className="min-w-[52px] text-center font-mono text-sm text-mist">
              {t("year.yearFormat", year)}
            </span>
            <button
              disabled={!canNext}
              onClick={() => { if (canNext) { setYear(years[idx + 1]); setNotePage(0); } }}
              aria-label={t("year.nextYear")}
              className={cn(
                "flex h-8 w-8 items-center justify-center rounded-full border border-line transition-colors",
                canNext
                  ? "text-mist hover:border-amber/50 hover:text-amber-glow"
                  : "cursor-not-allowed text-muted/30",
              )}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </header>

        {data.count === 0 ? (
          <div className="surface flex flex-col items-center gap-3 p-12 text-center">
            <p className="text-sm text-muted">{t("year.empty")}</p>
          </div>
        ) : (
          <div className="space-y-8">
            {/* 核心数字 */}
            <section className="grid grid-cols-2 gap-3">
              <StatCard
                label={t("year.totalCount")}
                value={data.count}
                unit={t("year.countUnit")}
                accent
              />
              <StatCard
                label={t("year.totalDuration")}
                value={formatDuration(data.totalMinutes)}
              />
              <StatCard
                label={t("year.activeDays")}
                value={data.activeDays}
                unit={t("year.dayUnit")}
              />
              <StatCard
                label={t("year.avgDuration")}
                value={data.avgMinutes}
                unit={t("year.minuteUnit")}
              />
            </section>

            {/* 时间线首尾 */}
            <section className="surface p-5">
              <SectionTitle eyebrow={t("year.timeline")} title={t("year.timelineTitle")} />
              <div className="grid grid-cols-3 gap-2 divide-x divide-line/60 text-center">
                <div className="px-1">
                  <p className="label-eyebrow mb-2">{t("year.firstRecord")}</p>
                  <p className="text-sm font-medium text-cream">
                    {data.firstRecord !== null ? formatDateShort(data.firstRecord) : "—"}
                  </p>
                </div>
                <div className="px-1">
                  <p className="label-eyebrow mb-2">{t("year.lastRecord")}</p>
                  <p className="text-sm font-medium text-cream">
                    {data.lastRecord !== null ? formatDateShort(data.lastRecord) : "—"}
                  </p>
                </div>
                <div className="px-1">
                  <p className="label-eyebrow mb-2">{t("year.span")}</p>
                  <p className="text-sm font-medium text-amber-glow">
                    {t("year.spanDays", spanDays)}
                  </p>
                </div>
              </div>
              {data.firstRecord !== null && data.lastRecord !== null && (
                <p className="mt-3 border-t border-line/50 pt-3 text-center text-[11px] text-muted">
                  {t("year.timelineFrom")} {formatDateCN(data.firstRecord)} {t("year.timelineTo")}{" "}
                  {formatDateCN(data.lastRecord)}
                </p>
              )}
            </section>

            {/* 月度分布 */}
            <section className="surface p-5">
              <SectionTitle eyebrow={t("year.monthly")} title={t("year.monthlyTitle")} />
              <div className="flex items-end justify-between gap-1.5 px-1 pt-2">
                {data.months.map((m) => {
                  const heightPct = (m.count / maxMonth) * 100;
                  return (
                    <div key={m.month} className="flex flex-1 flex-col items-center gap-1.5">
                      <div className="flex h-24 w-full items-end justify-center">
                        <div
                          className={cn(
                            "w-full max-w-[20px] rounded-t-md transition-all duration-500",
                            m.count > 0 ? "bg-amber/60" : "bg-amber/15",
                          )}
                          style={{
                            height: `${Math.max(m.count > 0 ? 8 : 2, heightPct)}%`,
                          }}
                          title={t("year.monthTip", m.month, m.count)}
                        />
                      </div>
                      <span className="font-mono text-[10px] text-muted">{m.month}</span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 一句话总结 */}
            <div className="rounded-2xl border border-amber/20 bg-amber/5 px-4 py-3 text-xs leading-relaxed text-amber-glow/90">
              <span className="mr-1">✨</span>
              {t("year.summary", data.count, formatDuration(data.totalMinutes), data.activeDays)}
            </div>

            {/* 年度感想 */}
            <section className="surface p-5">
              <SectionTitle
                eyebrow={t("year.notes")}
                title={t("year.notesTitle")}
                extra={
                  <span className="text-xs text-muted">
                    {t("year.notesCount", data.notes.length)}
                  </span>
                }
              />
              {data.notes.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted">{t("year.notesEmpty")}</p>
              ) : (
                <>
                  <div className="space-y-2.5">
                    {pagedNotes.map((n, i) => (
                      <blockquote
                        key={`${n.timestamp}-${i}`}
                        className="rounded-xl border border-line/60 bg-ink-900/50 px-3.5 py-3"
                      >
                        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-cream/90">
                          “{n.text}”
                        </p>
                        <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-muted">
                          <span>{formatDateShort(n.timestamp)}</span>
                          {n.forms.length > 0 && <span>{n.forms.join(" · ")}</span>}
                        </div>
                      </blockquote>
                    ))}
                  </div>
                  {data.notes.length > NOTE_PAGE_SIZE && (
                    <button
                      onClick={() => setNotePage((p) => p + 1)}
                      className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg border border-line/60 py-2 text-xs text-amber-glow/80 transition-colors hover:border-amber/40 hover:text-amber-glow"
                    >
                      <RefreshCw size={13} />
                      {t("year.notesMore")}
                    </button>
                  )}
                </>
              )}
            </section>

            {/* 星期分布 */}
            <section className="surface p-5">
              <SectionTitle
                eyebrow={t("year.weekday")}
                title={t("year.weekdayTitle")}
                extra={
                  data.peakWeekday !== null ? (
                    <span className="text-xs text-amber-glow">
                      {t("year.weekdayPeak", data.weekday[data.peakWeekday], t(`calendar.weekday${data.peakWeekday === 0 ? 7 : data.peakWeekday}`))}
                    </span>
                  ) : undefined
                }
              />
              <div className="flex items-end justify-between gap-1.5 px-1 pt-2">
                {data.weekday.map((count, w) => {
                  const heightPct = (count / maxWeekday) * 100;
                  const isPeak = w === data.peakWeekday;
                  return (
                    <div key={w} className="flex flex-1 flex-col items-center gap-1.5">
                      <div className="flex h-20 w-full items-end justify-center">
                        <div
                          className={cn(
                            "w-full max-w-[20px] rounded-t-md transition-all duration-500",
                            count > 0 ? (isPeak ? "bg-amber-glow" : "bg-amber/50") : "bg-amber/15",
                          )}
                          style={{ height: `${Math.max(count > 0 ? 8 : 2, heightPct)}%` }}
                          title={t("year.weekdayTip", count, t(`calendar.weekday${w === 0 ? 7 : w}`))}
                        />
                      </div>
                      <span className={cn("font-mono text-[11px]", isPeak ? "text-amber-glow" : "text-muted")}>
                        {t(`calendar.weekday${w === 0 ? 7 : w}`)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* 时段分布 */}
            <section className="surface p-5">
              <SectionTitle eyebrow={t("year.timeOfDay")} title={t("year.withinDay")} />
              <HourHeatmap buckets={data.hourly} />
            </section>

            {/* 偏好 */}
            <section className="surface p-5">
              <SectionTitle eyebrow={t("year.preference")} title={t("year.formPreference")} />
              <MaterialBars data={data.forms} />
            </section>
            <section className="surface p-5">
              <SectionTitle eyebrow={t("year.preference")} title={t("year.toolPreference")} />
              <MaterialBars data={data.tools} />
            </section>

            {/* 年度之最 */}
            <section className="surface p-5">
              <SectionTitle eyebrow={t("year.highlights")} title={t("year.highlightsTitle")} />
              <div className="divide-y divide-line/50">
                {highlights.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-4 py-3 text-sm"
                  >
                    <span className="text-muted">{row.label}</span>
                    <span className="text-right font-medium text-cream">{row.value}</span>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
