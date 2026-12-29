import type { RecordEntry } from "@/types";
import { startOfDay } from "./date";
import { formFrequency, toolFrequency } from "./stats";

export interface MonthBucket {
  month: number; // 1-12
  count: number;
  totalMinutes: number;
}

export interface YearNote {
  timestamp: number;
  text: string;
  forms: string[];
}

export interface YearSummaryData {
  year: number;
  count: number;
  totalMinutes: number;
  avgMinutes: number;
  activeDays: number;
  months: MonthBucket[];
  hourly: number[]; // 长度 24
  weekday: number[]; // 长度 7，0=周日 … 6=周六
  peakWeekday: number | null; // 0-6
  notes: YearNote[]; // 当年写下的感想（按时间升序）
  forms: { name: string; count: number }[];
  tools: { name: string; count: number }[];
  longestStreak: number;
  busiestDay: { day: number; count: number } | null;
  peakMonth: number | null; // 1-12
  peakHour: number | null; // 0-23
  firstRecord: number | null;
  lastRecord: number | null;
  avgIntervalMs: number;
  prevYearCount: number;
}

/** 某一年内的全部记录（按 timestamp 年份过滤） */
export function recordsOfYear(records: RecordEntry[], year: number): RecordEntry[] {
  return records.filter((r) => new Date(r.timestamp).getFullYear() === year);
}

/** 有记录的全部年份（升序）；无数据时返回空数组 */
export function yearsWithRecords(records: RecordEntry[]): number[] {
  const set = new Set<number>();
  for (const r of records) set.add(new Date(r.timestamp).getFullYear());
  return [...set].sort((a, b) => a - b);
}

/** 年度聚合统计：一次性算出年度总结要用的全部指标 */
export function yearSummary(records: RecordEntry[], year: number): YearSummaryData {
  const list = recordsOfYear(records, year);
  const byTime = [...list].sort((a, b) => a.timestamp - b.timestamp);

  const months: MonthBucket[] = Array.from({ length: 12 }, (_, i) => ({
    month: i + 1,
    count: 0,
    totalMinutes: 0,
  }));
  const hourly = new Array(24).fill(0) as number[];
  const weekday = new Array(7).fill(0) as number[];
  const dayCount = new Map<number, number>();

  for (const r of list) {
    const d = new Date(r.timestamp);
    const m = months[d.getMonth()];
    m.count++;
    m.totalMinutes += r.duration;
    hourly[d.getHours()]++;
    weekday[d.getDay()]++;
    const dayKey = startOfDay(r.timestamp);
    dayCount.set(dayKey, (dayCount.get(dayKey) ?? 0) + 1);
  }

  // 最长连续记录天数（年内）
  const dayKeys = [...dayCount.keys()].sort((a, b) => a - b);
  let longestStreak = 0;
  let run = 0;
  let prev: number | null = null;
  for (const k of dayKeys) {
    if (prev !== null && Math.round((k - prev) / 86400000) === 1) {
      run++;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prev = k;
  }

  // 单日最多
  let busiestDay: { day: number; count: number } | null = null;
  for (const [day, count] of dayCount) {
    if (!busiestDay || count > busiestDay.count) busiestDay = { day, count };
  }

  // 最活跃月份 / 时段
  let peakMonth: number | null = null;
  let peakMonthCount = 0;
  for (const m of months) {
    if (m.count > peakMonthCount) {
      peakMonthCount = m.count;
      peakMonth = m.month;
    }
  }
  let peakHour: number | null = null;
  let peakHourCount = 0;
  for (let h = 0; h < 24; h++) {
    if (hourly[h] > peakHourCount) {
      peakHourCount = hourly[h];
      peakHour = h;
    }
  }
  let peakWeekday: number | null = null;
  let peakWeekdayCount = 0;
  for (let w = 0; w < 7; w++) {
    if (weekday[w] > peakWeekdayCount) {
      peakWeekdayCount = weekday[w];
      peakWeekday = w;
    }
  }

  // 当年的感想（备注），按时间升序保留原文
  const notes: YearNote[] = byTime
    .filter((r) => typeof r.note === "string" && r.note.trim().length > 0)
    .map((r) => ({
      timestamp: r.timestamp,
      text: r.note!.trim(),
      forms: Array.isArray(r.forms) ? r.forms : [],
    }));

  const prevYearCount = recordsOfYear(records, year - 1).length;

  // 平均间隔（年内相邻记录）
  let avgIntervalMs = 0;
  if (byTime.length >= 2) {
    let sum = 0;
    for (let i = 1; i < byTime.length; i++) {
      sum += byTime[i].timestamp - byTime[i - 1].timestamp;
    }
    avgIntervalMs = sum / (byTime.length - 1);
  }

  const totalMinutes = list.reduce((s, r) => s + r.duration, 0);

  return {
    year,
    count: list.length,
    totalMinutes,
    avgMinutes: list.length > 0 ? Math.round(totalMinutes / list.length) : 0,
    activeDays: dayCount.size,
    months,
    hourly,
    weekday,
    peakWeekday,
    notes,
    forms: formFrequency(list),
    tools: toolFrequency(list),
    longestStreak,
    busiestDay,
    peakMonth,
    peakHour,
    firstRecord: byTime.length > 0 ? byTime[0].timestamp : null,
    lastRecord: byTime.length > 0 ? byTime[byTime.length - 1].timestamp : null,
    avgIntervalMs,
    prevYearCount,
  };
}
