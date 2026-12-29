import { Capacitor, registerPlugin, type Plugin, type PluginListenerHandle } from "@capacitor/core";

export interface ApkDownloadProgress {
  percent: number; // -1 表示服务器未返回 Content-Length
  loaded: number;
  total: number;
}

interface ApkUpdatePluginInstance extends Plugin {
  download(options: { url: string; fileName?: string }): Promise<{ path: string; size: number }>;
  cancel(): Promise<void>;
  install(options: { path: string }): Promise<void>;
  addListener(
    eventName: "progress" | "complete" | "failed",
    listenerFunc: (data: ApkDownloadProgress | { message: string }) => void,
  ): Promise<PluginListenerHandle>;
}

const ApkUpdate = registerPlugin<ApkUpdatePluginInstance>("ApkUpdate", {
  web: {
    async download() {
      throw new Error("ApkUpdate is Android-only");
    },
    async cancel() {},
    async install() {},
    async addListener() {
      return { remove: async () => {} };
    },
  },
});

/** 应用内下载 APK（带进度回调）并调起系统安装器。Web 端回退为浏览器打开链接。 */
export async function downloadAndInstallApk(
  url: string,
  onProgress: (p: ApkDownloadProgress) => void,
): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }

  let handle: PluginListenerHandle | null = null;
  try {
    handle = await ApkUpdate.addListener("progress", (data) => {
      onProgress(data as ApkDownloadProgress);
    });
    const { path } = await ApkUpdate.download({ url });
    await ApkUpdate.install({ path });
  } finally {
    if (handle) await handle.remove();
  }
}

/** 取消进行中的 APK 下载 */
export async function cancelApkDownload(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  await ApkUpdate.cancel();
}
