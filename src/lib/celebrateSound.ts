/** 首次引导的欢呼 +「耶~」音效（CC0，随 App 本地打包，离线可播） */
const CELEBRATE_AUDIO = "./audio/cheer-yay.mp3";

let audio: HTMLAudioElement | null = null;

export function playCelebrateSound(): void {
  try {
    if (!audio) {
      audio = new Audio(CELEBRATE_AUDIO);
      audio.volume = 0.55;
      audio.preload = "auto";
    }
    audio.currentTime = 0;
    void audio.play().catch(() => {
      /* 自动播放被系统拦截时静默忽略，不影响引导动画 */
    });
  } catch {
    /* ignore */
  }
}
