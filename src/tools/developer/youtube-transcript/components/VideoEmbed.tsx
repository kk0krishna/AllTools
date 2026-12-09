"use client";

import React, { forwardRef, useEffect, useImperativeHandle, useRef } from "react";

export interface PlayerInfo {
  currentTime: number;
  duration: number;
  /** -1 unstarted, 0 ended, 1 playing, 2 paused, 3 buffering, 5 cued */
  playerState: number;
}

export interface VideoEmbedHandle {
  seekTo: (seconds: number) => void;
  play: () => void;
  pause: () => void;
  setRate: (rate: number) => void;
  info: () => PlayerInfo;
  frame: () => HTMLIFrameElement | null;
}

const EMBED_ORIGIN = "https://www.youtube-nocookie.com";

/** Official YouTube embed (privacy-enhanced), driven by the documented IFrame postMessage protocol. */
export const VideoEmbed = forwardRef<VideoEmbedHandle, { videoId: string }>(function VideoEmbed({ videoId }, ref) {
  const frame = useRef<HTMLIFrameElement>(null);
  const info = useRef<PlayerInfo>({ currentTime: 0, duration: 0, playerState: -1 });

  const send = (func: string, args: unknown[] = []) =>
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), EMBED_ORIGIN);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== EMBED_ORIGIN || e.source !== frame.current?.contentWindow || typeof e.data !== "string") return;
      try {
        const msg = JSON.parse(e.data);
        if (msg.info && typeof msg.info === "object") info.current = { ...info.current, ...msg.info };
      } catch {
        /* not a player message */
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  useImperativeHandle(ref, () => ({
    seekTo(seconds: number) {
      send("seekTo", [seconds, true]);
      send("playVideo");
      frame.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    },
    play: () => send("playVideo"),
    pause: () => send("pauseVideo"),
    setRate: (rate: number) => send("setPlaybackRate", [rate]),
    info: () => info.current,
    frame: () => frame.current,
  }));

  // Ask the player to stream state updates (currentTime, playerState, duration) back to us
  const listen = () =>
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), EMBED_ORIGIN);

  const origin = typeof window !== "undefined" ? `&origin=${encodeURIComponent(window.location.origin)}` : "";
  return (
    <div className="aspect-video w-full overflow-hidden rounded-lg border border-border bg-black">
      <iframe
        ref={frame}
        onLoad={listen}
        src={`${EMBED_ORIGIN}/embed/${videoId}?enablejsapi=1&rel=0&cc_load_policy=1${origin}`}
        title="YouTube video player"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        className="h-full w-full"
      />
    </div>
  );
});
