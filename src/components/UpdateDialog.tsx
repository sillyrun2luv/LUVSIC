import { useState } from "react";
import { createPortal } from "react-dom";
import { Download, AlertCircle, CheckCircle2, ExternalLink } from "lucide-react";
import { Capacitor } from "@capacitor/core";
import type { VersionInfo } from "@/config/appVersion";
import { cancelApkDownload, downloadAndInstallApk, type ApkDownloadProgress } from "@/lib/apkUpdate";
import { t } from "@/store/useI18nStore";

type Phase = "idle" | "downloading" | "installing" | "done" | "error";

function mb(bytes: number): string {
  return (bytes / 1048576).toFixed(1);
}

/** 更新弹窗：APK 环境内下载 + 实时进度条 + 自动调起系统安装；Web 端跳浏览器下载 */
export default function UpdateDialog({
  info,
  onClose,
}: {
  info: VersionInfo;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState<ApkDownloadProgress>({ percent: -1, loaded: 0, total: -1 });
  const [error, setError] = useState("");

  const isNative = Capacitor.isNativePlatform();

  const startDownload = async () => {
    if (!isNative) {
      window.open(info.apkUrl, "_blank", "noopener,noreferrer");
      return;
    }
    setError("");
    setProgress({ percent: -1, loaded: 0, total: -1 });
    setPhase("downloading");
    try {
      await downloadAndInstallApk(info.apkUrl, (p) => setProgress(p));
      setProgress((p) => ({ ...p, percent: 100 }));
      setPhase("installing");
      // 调起系统安装器后给一个收尾提示；正常情况下系统安装页会盖住 App
      setTimeout(() => setPhase((cur) => (cur === "installing" ? "done" : cur)), 1500);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg === "cancelled") {
        setPhase("idle");
        return;
      }
      setError(msg);
      setPhase("error");
    }
  };

  const handleCancel = async () => {
    if (phase === "downloading" || phase === "installing") {
      try {
        await cancelApkDownload();
      } catch {
        // ignore
      }
      setPhase("idle");
      return;
    }
    onClose();
  };

  const busy = phase === "downloading" || phase === "installing";
  const pct = progress.percent >= 0 ? Math.min(100, Math.max(0, progress.percent)) : 0;
  const sizeText =
    progress.total > 0
      ? t("settings.about.downloadSize", mb(progress.loaded), mb(progress.total))
      : t("settings.about.downloadSizeUnknown", mb(progress.loaded));

  return createPortal(
    <div
      className="fixed inset-0 z-[140] flex items-center justify-center bg-black/60 p-6"
      onClick={() => {
        if (!busy) onClose();
      }}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-line bg-ink-900 p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber/15 text-amber-glow">
            {phase === "done" ? (
              <CheckCircle2 size={20} />
            ) : phase === "error" ? (
              <AlertCircle size={20} />
            ) : (
              <Download size={20} />
            )}
          </div>
          <div>
            <h3 className="text-base font-medium text-cream">
              {phase === "downloading"
                ? t("settings.about.downloading")
                : phase === "installing" || phase === "done"
                  ? t("settings.about.downloadInstalling")
                  : phase === "error"
                    ? t("settings.about.downloadFailed")
                    : t("settings.about.hasNewVersion")}
            </h3>
            <p className="text-xs text-muted">v{info.version}</p>
          </div>
        </div>

        {info.notes && phase === "idle" && (
          <div className="mb-4 max-h-40 overflow-y-auto rounded-lg border border-line bg-ink-800/60 p-3 text-xs leading-relaxed text-mist whitespace-pre-wrap">
            {info.notes}
          </div>
        )}

        {(phase === "downloading" || phase === "installing") && (
          <div className="mb-4">
            <div className="mb-2 flex items-center justify-between text-xs text-muted">
              <span>{phase === "installing" ? t("settings.about.downloadInstalling") : sizeText}</span>
              {progress.percent >= 0 && (
                <span className="font-mono text-amber-glow">{progress.percent}%</span>
              )}
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-ink-700">
              <div
                className={`h-full rounded-full bg-amber transition-all duration-200 ${
                  progress.percent < 0 ? "animate-pulse w-2/3" : ""
                }`}
                style={progress.percent >= 0 ? { width: `${pct}%` } : undefined}
              />
            </div>
            <p className="mt-2 text-[11px] text-muted/80">{t("settings.about.downloadHint")}</p>
          </div>
        )}

        {phase === "done" && (
          <p className="mb-4 text-xs leading-relaxed text-mist">
            {t("settings.about.downloadDone")}
          </p>
        )}

        {phase === "error" && (
          <div className="mb-4 space-y-2">
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-2.5 text-[11px] leading-relaxed text-red-300 break-all">
              {error || t("settings.about.downloadFailed")}
            </p>
            <p className="text-[11px] text-muted/80">{t("settings.about.downloadHint")}</p>
          </div>
        )}

        <div className="flex gap-3">
          {phase === "idle" ? (
            <>
              <button
                onClick={onClose}
                className="flex-1 rounded-full border border-line bg-ink-800 py-2.5 text-sm text-mist transition-colors hover:bg-ink-700"
              >
                {t("common.cancel")}
              </button>
              <button
                onClick={startDownload}
                className="flex flex-1 items-center justify-center gap-2 rounded-full bg-amber px-4 py-2.5 text-sm text-ink-950 transition-colors hover:bg-amber-glow"
              >
                <Download size={15} />
                {t("settings.about.downloadUpdate")}
              </button>
            </>
          ) : phase === "error" ? (
            <>
              <button
                onClick={() => window.open(info.apkUrl, "_blank", "noopener,noreferrer")}
                className="flex-1 items-center justify-center gap-1.5 rounded-full border border-line bg-ink-800 py-2.5 text-xs text-mist transition-colors hover:bg-ink-700 flex"
              >
                <ExternalLink size={13} />
                {t("settings.about.openInBrowser")}
              </button>
              <button
                onClick={startDownload}
                className="flex-1 rounded-full bg-amber px-4 py-2.5 text-sm text-ink-950 transition-colors hover:bg-amber-glow"
              >
                {t("settings.about.retry")}
              </button>
            </>
          ) : (
            <button
              onClick={handleCancel}
              className="w-full rounded-full border border-line bg-ink-800 py-2.5 text-sm text-mist transition-colors hover:bg-ink-700"
            >
              {busy ? t("settings.about.cancelDownload") : t("common.close")}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
