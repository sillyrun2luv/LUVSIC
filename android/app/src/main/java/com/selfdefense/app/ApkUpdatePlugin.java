package com.selfdefense.app;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.util.Log;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * 应用内下载 APK 更新并调起系统安装。
 *
 * 设计要点：
 * - 使用原生 HttpURLConnection 而非 WebView 下载，才能拿到真实进度百分比。
 * - 下载到 cacheDir/apk_updates/，复用 Manifest 里已有的 FileProvider
 *   (${applicationId}.fileprovider + @xml/file_paths 的 cache-path)，
 *   避免 Android 7+ 的 FileUriExposedException，也不需要任何存储权限。
 * - progress / complete / failed 事件推送给 JS；download() 本身在下载完成后 resolve。
 * - 安装由系统安装器完成，Android 8+ 会按需引导用户开启「允许安装未知应用」。
 */
@CapacitorPlugin(name = "ApkUpdate")
public class ApkUpdatePlugin extends Plugin {

    private static final String TAG = "ApkUpdatePlugin";
    private static final String EVENT_PROGRESS = "progress";
    private static final String EVENT_COMPLETE = "complete";
    private static final String EVENT_FAILED = "failed";

    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    private volatile boolean downloading = false;
    private volatile boolean cancelled = false;
    private volatile HttpURLConnection currentConnection = null;

    /** 开始下载 APK，下载完成后 resolve({ path }) */
    @PluginMethod
    public void download(PluginCall call) {
        final String url = call.getString("url");
        final String fileName = call.getString("fileName", "ziweiba-update.apk");

        if (url == null || !url.startsWith("https://")) {
            call.reject("A valid https URL is required");
            return;
        }
        if (downloading) {
            call.reject("already downloading");
            return;
        }

        downloading = true;
        cancelled = false;
        final Context ctx = getContext();

        executor.execute(() -> {
            File dir = new File(ctx.getCacheDir(), "apk_updates");
            if (!dir.exists() && !dir.mkdirs()) {
                finishWithError(call, "cannot create update directory");
                return;
            }
            File target = new File(dir, safeFileName(fileName));
            File part = new File(dir, target.getName() + ".part");
            if (part.exists() && !part.delete()) {
                finishWithError(call, "cannot remove stale partial file");
                return;
            }

            HttpURLConnection conn = null;
            try {
                conn = (HttpURLConnection) new URL(url).openConnection();
                currentConnection = conn;
                conn.setInstanceFollowRedirects(true);
                conn.setConnectTimeout(15000);
                conn.setReadTimeout(30000);
                conn.setRequestMethod("GET");
                conn.setRequestProperty("Accept", "application/octet-stream");

                int status = conn.getResponseCode();
                if (status < 200 || status >= 300) {
                    finishWithError(call, "HTTP " + status);
                    return;
                }

                long total = conn.getContentLengthLong(); // 未知时为 -1
                long loaded = 0;
                long lastNotify = 0;
                int lastPercent = -1;
                byte[] buffer = new byte[8192];

                try (InputStream raw = new BufferedInputStream(conn.getInputStream());
                     FileOutputStream out = new FileOutputStream(part)) {
                    int read;
                    while ((read = raw.read(buffer)) != -1) {
                        if (cancelled) {
                            finishWithError(call, "cancelled");
                            return;
                        }
                        out.write(buffer, 0, read);
                        loaded += read;

                        long now = System.currentTimeMillis();
                        int percent = total > 0 ? (int) (loaded * 100 / total) : -1;
                        if (now - lastNotify >= 150
                                || (percent >= 0 && percent - lastPercent >= 2)) {
                            lastNotify = now;
                            lastPercent = percent;
                            emitProgress(percent, loaded, total);
                        }
                    }
                }

                if (cancelled) {
                    finishWithError(call, "cancelled");
                    return;
                }
                if (loaded == 0 || (total > 0 && loaded < total)) {
                    finishWithError(call, "incomplete download");
                    return;
                }

                if (target.exists() && !target.delete()) {
                    finishWithError(call, "cannot replace old apk");
                    return;
                }
                if (!part.renameTo(target)) {
                    finishWithError(call, "cannot finalize apk");
                    return;
                }

                emitProgress(100, loaded, total > 0 ? total : loaded);
                JSObject ret = new JSObject();
                ret.put("path", target.getAbsolutePath());
                ret.put("size", loaded);
                mainHandler.post(() -> {
                    notifyListeners(EVENT_COMPLETE, ret);
                    call.resolve(ret);
                });
                Log.i(TAG, "APK downloaded: " + target.getAbsolutePath() + " (" + loaded + " bytes)");
            } catch (Exception e) {
                Log.e(TAG, "Download failed", e);
                finishWithError(call, e.getMessage() != null ? e.getMessage() : "download failed");
            } finally {
                currentConnection = null;
                downloading = false;
                if (conn != null) conn.disconnect();
                if (part.exists() && cancelled) {
                    // 保留未完成文件给下次覆盖，仅清理取消态
                    part.delete();
                }
            }
        });
    }

    /** 取消进行中的下载 */
    @PluginMethod
    public void cancel(PluginCall call) {
        cancelled = true;
        HttpURLConnection conn = currentConnection;
        if (conn != null) {
            try {
                conn.disconnect();
            } catch (Exception ignored) {
            }
        }
        call.resolve();
    }

    /** 调起系统安装器安装已下载的 APK */
    @PluginMethod
    public void install(PluginCall call) {
        String path = call.getString("path");
        if (path == null) {
            call.reject("path is required");
            return;
        }
        Context ctx = getContext();
        File file = new File(path);
        if (!file.exists() || !file.isFile()) {
            call.reject("apk not found");
            return;
        }
        try {
            Uri uri = FileProvider.getUriForFile(
                    ctx, ctx.getPackageName() + ".fileprovider", file);
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            if (intent.resolveActivity(ctx.getPackageManager()) == null) {
                call.reject("no apk installer available");
                return;
            }
            ctx.startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            Log.e(TAG, "Install failed", e);
            call.reject("install failed: " + e.getMessage());
        }
    }

    private void emitProgress(int percent, long loaded, long total) {
        JSObject data = new JSObject();
        data.put("percent", percent);
        data.put("loaded", loaded);
        data.put("total", total);
        mainHandler.post(() -> notifyListeners(EVENT_PROGRESS, data));
    }

    private void finishWithError(PluginCall call, String message) {
        final String finalMessage = cancelled ? "cancelled" : message;
        JSObject data = new JSObject();
        data.put("message", finalMessage);
        mainHandler.post(() -> {
            notifyListeners(EVENT_FAILED, data);
            call.reject(finalMessage);
        });
    }

    private String safeFileName(String name) {
        String base = new File(name).getName();
        if (!base.endsWith(".apk")) base += ".apk";
        return base.replaceAll("[^A-Za-z0-9._-]", "_");
    }
}
