/**
 * Ask the visitor to share the current tab. The browser shows its own consent dialog;
 * the stream includes cross-origin embeds (pixels and sound), which page scripts cannot read otherwise.
 */
export function isTabCaptureSupported(): boolean {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getDisplayMedia;
}

export async function captureThisTab(opts: { audio: boolean }): Promise<MediaStream> {
  if (!isTabCaptureSupported()) {
    throw new Error("This browser can't share a tab. Use Chrome, Edge or Firefox on a computer.");
  }
  const constraints = {
    video: { displaySurface: "browser" },
    audio: opts.audio ? { suppressLocalAudioPlayback: true } : false,
    // Chromium hints: offer this tab first, and include its audio
    preferCurrentTab: true,
    selfBrowserSurface: "include",
    surfaceSwitching: "exclude",
    systemAudio: "exclude",
  } as DisplayMediaStreamOptions;
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia(constraints);
  } catch (e) {
    if (e instanceof DOMException && e.name === "NotAllowedError") throw new Error("Sharing was cancelled.");
    throw e;
  }
  const surface = stream.getVideoTracks()[0]?.getSettings().displaySurface;
  if (surface && surface !== "browser") {
    stream.getTracks().forEach((t) => t.stop());
    throw new Error("Please pick this browser tab (not a window or the whole screen).");
  }
  if (opts.audio && stream.getAudioTracks().length === 0) {
    stream.getTracks().forEach((t) => t.stop());
    throw new Error("No sound was shared. Pick this tab and keep \"Also share tab audio\" switched on.");
  }
  return stream;
}
