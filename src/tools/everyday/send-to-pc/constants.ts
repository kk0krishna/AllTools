// 64 KB chunk size: Optimal balance of WebRTC SCTP throughput, low framing overhead, and universal browser compatibility
export const CHUNK_SIZE = 64 * 1024;

// 512 KB backpressure threshold: Keeps RTCDataChannel hardware buffers populated without memory spikes
export const BUFFER_THRESHOLD = 512 * 1024;

// Give up on a pairing attempt after 20 s (covers slow TURN negotiation on mobile data)
export const CONNECT_TIMEOUT_MS = 20000;

// Sender retries this many times after an unexpected drop (screen lock, Wi-Fi switch, receiver reload)
export const MAX_RECONNECTS = 3;

// sessionStorage key: the receiver keeps its PIN across reloads of the same tab
export const PIN_STORAGE_KEY = "omnidrop-receiver-pin";

// 6-second heartbeat: Keeps mobile Safari / Android background WebRTC channels awake and measures RTT latency
export const HEARTBEAT_INTERVAL_MS = 6000;

// High-resilience multi-tiered ICE configuration:
// 1. Google & Cloudflare Anycast STUN servers for instantaneous WAN hole punching
// 2. OpenRelay TURN servers for symmetric NAT / restrictive enterprise / 4G/5G mobile carrier fallback
export const PEER_CONFIG = {
  debug: 0,
  config: {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
      { urls: "stun:stun.cloudflare.com:3478" },
      { urls: "stun:stun.services.mozilla.com" },
      {
        urls: [
          "turn:openrelay.metered.ca:80",
          "turn:openrelay.metered.ca:443",
          "turn:openrelay.metered.ca:443?transport=tcp",
        ],
        username: "openrelay",
        credential: "openrelay",
      },
    ],
    iceCandidatePoolSize: 10,
  },
};
