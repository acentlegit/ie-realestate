/**
 * Video Call Component - LiveKit Integration
 * For Agent/Buyer communication. Buyer and agent share the same room; either can invite a 3rd person via link.
 * Styled to match Intent Platform (living-space theme).
 */

import { useState, useEffect, useRef } from "react";
import { Room, createLocalTracks } from "livekit-client";

function InviteLinkButton({ roomName }) {
  const [copied, setCopied] = useState(false);
  const joinUrl = typeof window !== "undefined"
    ? `${window.location.origin}/video-join?room=${encodeURIComponent(roomName || "")}`
    : "";
  const handleCopy = async () => {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch (e) {
      console.warn("Copy failed", e);
    }
  };
  return (
    <div className="video-call-invite-row">
      <button type="button" className="btn" onClick={handleCopy}>
        {copied ? "✓ Link copied!" : "🔗 Invite someone (copy link)"}
      </button>
      {copied && <span className="small video-call-invite-hint">Share the link so they can join.</span>}
    </div>
  );
}

const LIVEKIT_TOKEN_URL = import.meta.env.VITE_LIVEKIT_TOKEN_URL || (import.meta.env.DEV ? "/api/video/token" : "http://localhost:3010/token");
const LIVEKIT_URL = import.meta.env.VITE_LIVEKIT_URL || "wss://realestate-app-z4z24uf3.livekit.cloud";

// Only one Room per tab so we never have two connections in the same tab
let globalRoomRef = { current: null };

// Unique id per tab/window so joining from another tab doesn't kick the first (LiveKit allows one identity per room)
function getTabId() {
  if (typeof sessionStorage === "undefined") return Math.random().toString(36).slice(2, 10);
  let id = sessionStorage.getItem("videoTabId");
  if (!id) {
    id = Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem("videoTabId", id);
  }
  return id;
}

// User-friendly message for network/WebRTC failures
function friendlyConnectionError(message) {
  if (!message) return "Connection failed. Please try again.";
  if (message.includes("could not establish") || message.includes("signal connection") || message.includes("pc connection") || message.includes("Abort"))
    return "Could not connect. Try: another network (e.g. mobile hotspot), turn off VPN, or allow *.livekit.cloud and *.turn.livekit.cloud on port 443.";
  if (message.includes("token service") || message.includes("non-JSON") || message.includes("Failed to fetch"))
    return "Video token service not reachable. Run: cd video-service && npm start (port 3010).";
  return message;
}

export default function VideoCall({ userName, roomName = "intent-platform", onTranscript, autoJoin = false }) {
  const [room, setRoom] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [connectionError, setConnectionError] = useState(null);
  // Default true: TURN/relay works through most firewalls; direct UDP often fails ("could not establish pc connection")
  const [useRelay, setUseRelay] = useState(true);
  const [participants, setParticipants] = useState([]);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const autoJoinDoneRef = useRef(false);
  const joiningRef = useRef(false);
  const roomRef = useRef(null);
  const publishTimeoutRef = useRef(null);
  const autoJoinTimeoutRef = useRef(null);
  const unmountedRef = useRef(false);

  const joinRoom = async () => {
    if (joiningRef.current) return;
    joiningRef.current = true;
    setConnectionError(null);
    setIsConnecting(true);

    let lkRoom = null;
    try {
      // Disconnect any existing room (this instance or another) so only one connection exists
      if (globalRoomRef.current) {
        try {
          globalRoomRef.current.disconnect();
        } catch (_) {}
        globalRoomRef.current = null;
      }
      if (roomRef.current) {
        try {
          roomRef.current.disconnect();
        } catch (_) {}
        roomRef.current = null;
        setRoom(null);
      }

      // Use a unique identity per tab so the same user can join from multiple tabs (each tab stays in the room)
      const tabId = getTabId();
      const identityName = `${userName || "Guest"} (${tabId})`;
      const response = await fetch(`${LIVEKIT_TOKEN_URL}?name=${encodeURIComponent(identityName)}&room=${encodeURIComponent(roomName)}`);
      if (unmountedRef.current) return;
      const contentType = response.headers.get("content-type") || "";
      const text = await response.text();

      if (!response.ok) {
        let msg = `${response.status}: ${response.statusText}`;
        try {
          const errBody = JSON.parse(text);
          if (errBody?.message) msg += ` — ${errBody.message}`;
        } catch (_) {}
        throw new Error(`Token service returned ${msg}`);
      }

      if (!contentType.includes("application/json")) {
        throw new Error(`Token service returned non-JSON. Is the video service running? Response: ${text.substring(0, 100)}`);
      }

      const data = JSON.parse(text);
      const token = typeof data.token === "string" ? data.token : (data.token?.token ?? data.token?.jwt ?? data.token?.access_token ?? "");
      const url = typeof data.url === "string" ? data.url : LIVEKIT_URL;

      if (!token) throw new Error("No token received from video service");

      // No reconnect: fail fast so user sees "Call ended" instead of endless leave-reconnect loops
      const noReconnectPolicy = { nextRetryDelayInMs: () => null };

      lkRoom = new Room({
        adaptiveStream: true,
        dynacast: true,
        disconnectOnPageLeave: false,
        reconnectPolicy: noReconnectPolicy,
      });
      globalRoomRef.current = lkRoom;

      // Default: try direct + TURN. If useRelay, force TURN-only (helps behind strict firewalls).
      const connectOpts = {
        peerConnectionTimeout: 30_000,
        websocketTimeout: 25_000,
        maxRetries: 1,
        ...(useRelay ? { rtcConfig: { iceTransportPolicy: "relay" } } : {}),
      };
      await lkRoom.connect(url, token, connectOpts);
      if (unmountedRef.current || globalRoomRef.current !== lkRoom) return;
      roomRef.current = lkRoom;
      setRoom(lkRoom);
      setIsConnected(true);

      // Publish tracks after a short delay so the engine is fully ready (reduces "engine not connected within timeout")
      const doPublish = async () => {
        if (!roomRef.current || roomRef.current !== lkRoom) return;
        try {
          const tracks = await createLocalTracks({ audio: true, video: true });
          for (const track of tracks) {
            if (!roomRef.current || roomRef.current !== lkRoom) break;
            await lkRoom.localParticipant.publishTrack(track);
            if (track.kind === "video" && localVideoRef.current) {
              const el = track.attach();
              localVideoRef.current.innerHTML = "";
              localVideoRef.current.appendChild(el);
            }
          }
        } catch (e) {
          console.warn("[Video Call] Publish failed (non-blocking):", e);
        }
      };
      publishTimeoutRef.current = setTimeout(doPublish, 800);

      // When room disconnects (network drop, server leave, or reconnection failure), reset UI so user can start a new call
      lkRoom.on("disconnected", () => {
        if (roomRef.current !== lkRoom) return;
        if (globalRoomRef.current === lkRoom) globalRoomRef.current = null;
        if (publishTimeoutRef.current) {
          clearTimeout(publishTimeoutRef.current);
          publishTimeoutRef.current = null;
        }
        roomRef.current = null;
        setRoom(null);
        setIsConnected(false);
        setParticipants([]);
        setConnectionError("Call ended. If you couldn’t connect, try another network (e.g. mobile hotspot), turn off VPN, or allow *.livekit.cloud. Then start a new call.");
        if (localVideoRef.current) localVideoRef.current.innerHTML = "";
        if (remoteVideoRef.current) remoteVideoRef.current.innerHTML = "";
      });

      lkRoom.on("trackSubscribed", (track, publication, participant) => {
        if (track.kind === "video" && remoteVideoRef.current) {
          const el = track.attach();
          remoteVideoRef.current.innerHTML = "";
          remoteVideoRef.current.appendChild(el);
        }
        setParticipants(Array.from(lkRoom.remoteParticipants.values()));
      });
      lkRoom.on("participantConnected", () => setParticipants(Array.from(lkRoom.remoteParticipants.values())));
      lkRoom.on("participantDisconnected", () => setParticipants(Array.from(lkRoom.remoteParticipants.values())));
    } catch (error) {
      console.error("[Video Call] Failed to join room:", error);
      if (publishTimeoutRef.current) {
        clearTimeout(publishTimeoutRef.current);
        publishTimeoutRef.current = null;
      }
      if (lkRoom) {
        if (globalRoomRef.current === lkRoom) globalRoomRef.current = null;
        try { lkRoom.disconnect(); } catch (_) {}
      }
      roomRef.current = null;
      setRoom(null);
      if (!unmountedRef.current) {
        setIsConnected(false);
        const msg = friendlyConnectionError(error?.message);
        setConnectionError(msg);
        alert(msg);
      }
    } finally {
      joiningRef.current = false;
      if (!unmountedRef.current) setIsConnecting(false);
    }
  };

  const leaveRoom = async () => {
    if (publishTimeoutRef.current) {
      clearTimeout(publishTimeoutRef.current);
      publishTimeoutRef.current = null;
    }
    if (roomRef.current) {
      if (globalRoomRef.current === roomRef.current) globalRoomRef.current = null;
      roomRef.current.disconnect();
      roomRef.current = null;
    }
    setRoom(null);
    setIsConnected(false);
    setParticipants([]);
    setConnectionError(null);
    if (localVideoRef.current) localVideoRef.current.innerHTML = "";
    if (remoteVideoRef.current) remoteVideoRef.current.innerHTML = "";
  };

  useEffect(() => {
    unmountedRef.current = false;
    return () => {
      unmountedRef.current = true;
      if (autoJoinTimeoutRef.current) {
        clearTimeout(autoJoinTimeoutRef.current);
        autoJoinTimeoutRef.current = null;
      }
      if (publishTimeoutRef.current) clearTimeout(publishTimeoutRef.current);
      if (roomRef.current) {
        if (globalRoomRef.current === roomRef.current) globalRoomRef.current = null;
        roomRef.current.disconnect();
        roomRef.current = null;
      }
    };
  }, []);

  // Delay autoJoin so React Strict Mode's double-mount doesn't start a connection that immediately gets torn down (which causes "leave-reconnect" / "Received leave request while trying to (re)connect").
  useEffect(() => {
    if (!autoJoin || !roomName || !userName || isConnected || isConnecting || autoJoinDoneRef.current) return;
    autoJoinDoneRef.current = true;
    const delay = 300;
    autoJoinTimeoutRef.current = setTimeout(() => {
      autoJoinTimeoutRef.current = null;
      joinRoom();
    }, delay);
    return () => {
      if (autoJoinTimeoutRef.current) {
        clearTimeout(autoJoinTimeoutRef.current);
        autoJoinTimeoutRef.current = null;
      }
    };
  }, [autoJoin, roomName, userName, isConnected, isConnecting]);

  return (
    <div className="video-call-wrap card">
      {!isConnected ? (
        <div className="video-call-pre-connect portal-empty">
          <div className="video-call-pre-icon portal-empty-icon-wrap">
            <span className="portal-empty-icon" aria-hidden>📹</span>
          </div>
          <h3 className="video-call-pre-title">Video call</h3>
          <p className="small video-call-pre-desc">
            {isConnecting ? "Connecting…" : autoJoin ? "Joining the call…" : `Live call — ${roomName === "agent" ? "Agent" : "Buyer"}`}
          </p>
          {isConnecting && (
            <div className="portal-loading" style={{ justifyContent: "center", marginTop: 16 }}>
              <div className="portal-loading-spin" />
              <span>Connecting to room…</span>
            </div>
          )}
          {connectionError && (
            <>
              <div className="video-call-error portal-error small" style={{ marginTop: 16 }}>
                {connectionError}
              </div>
              <div className="small video-call-tips" style={{ marginTop: 12, padding: 12, background: "var(--neutral-soft)", borderRadius: 12, border: "1px solid var(--stroke)", textAlign: "left" }}>
                <strong>If the call won’t connect:</strong>
                <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>
                  <li>Try another network (e.g. phone hotspot) or turn off VPN</li>
                  <li>Open the invite link in a <strong>new tab</strong> or in an <strong>incognito/private</strong> window</li>
                  <li>Use the same room name in the link (e.g. <code style={{ fontSize: 11 }}>.../video-join?room=intent-default</code>)</li>
                </ul>
              </div>
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 16, justifyContent: "center" }}>
                <button type="button" className="btn primary" onClick={() => { setConnectionError(null); joinRoom(); }}>
                  Retry connection
                </button>
                {!useRelay && (
                  <button type="button" className="btn" onClick={() => { setConnectionError(null); setUseRelay(true); joinRoom(); }}>
                    Try firewall-friendly mode (TURN only)
                  </button>
                )}
              </div>
            </>
          )}
          {!autoJoin && !isConnecting && !connectionError && (
            <>
              <button type="button" className="btn primary" onClick={joinRoom} style={{ marginTop: 20 }}>
                Start video call
              </button>
              <p className="small" style={{ marginTop: 12, opacity: 0.85 }}>
                {useRelay ? "Using firewall-friendly connection (TURN). " : ""}
                If it won&apos;t connect, try another network or turn off VPN.
              </p>
              {useRelay && (
                <button type="button" className="btn" onClick={() => setUseRelay(false)} style={{ marginTop: 8, fontSize: 11 }}>
                  Use direct connection instead
                </button>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="video-call-in-call">
          <div className="video-call-header">
            <div className="video-call-pill pill">
              <span className="video-call-dot" />
              Connected · {participants.length + 1} participant{participants.length !== 0 ? "s" : ""}
            </div>
            <button type="button" className="btn video-call-end-btn" onClick={leaveRoom}>
              End call
            </button>
          </div>
          <InviteLinkButton roomName={roomName} />

          <div className="video-call-grid" style={{ gridTemplateColumns: participants.length > 0 ? "1fr 1fr" : "1fr" }}>
            <div className="video-call-tile">
              <div ref={localVideoRef} className="video-call-video-inner" />
              <div className="video-call-label">You ({userName})</div>
            </div>
            {participants.length > 0 && (
              <div className="video-call-tile">
                <div ref={remoteVideoRef} className="video-call-video-inner" />
                <div className="video-call-label">{participants[0]?.name || participants[0]?.identity || "Participant"}</div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
