"use client";

import React, { forwardRef, useImperativeHandle, useRef } from "react";

export interface VideoEmbedHandle {
  seekTo: (seconds: number) => void;
}

/** Official YouTube embed (privacy-enhanced). Seeks via the documented IFrame postMessage commands. */
export const VideoEmbed = forwardRef<VideoEmbedHandle, { videoId: string }>(function VideoEmbed({ videoId }, ref) {
  const frame = useRef<HTMLIFrameElement>(null);

  useImperativeHandle(ref, () => ({
    seekTo(seconds: number) {
      const send = (func: string, args: unknown[] = []) =>
        frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), "*");
      send("seekTo", [seconds, true]);
      send("playVideo");
      frame.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    },
  }));

  const origin = typeof window !== "undefined" ? `&origin=${encodeURIComponent(window.location.origin)}` : "";
  return (
    <div className="aspect-video w-full overflow-hidden rounded-lg border border-border bg-black">
      <iframe
        ref={frame}
        src={`https://www.youtube-nocookie.com/embed/${videoId}?enablejsapi=1&rel=0&cc_load_policy=1${origin}`}
        title="YouTube video player"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        className="h-full w-full"
      />
    </div>
  );
});
