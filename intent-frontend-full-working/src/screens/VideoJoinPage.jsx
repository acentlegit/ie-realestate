/**
 * Public page for 3rd person to join a video call via invite link.
 * URL: /video-join?room=ROOM_NAME
 * No login required – anyone with the link can join.
 */

import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import VideoCall from "../components/VideoCall";
import "../styles/living-space.css";

export default function VideoJoinPage() {
  const [searchParams] = useSearchParams();
  const roomFromUrl = searchParams.get("room") || "";
  const [displayName, setDisplayName] = useState("");
  const [joined, setJoined] = useState(false);

  const roomName = (roomFromUrl || "").trim();
  const canJoin = roomName && displayName.trim();

  if (joined && canJoin) {
    return (
      <div style={{ minHeight: "100vh", padding: 20, background: "var(--bg)", boxSizing: "border-box" }}>
        <div className="card" style={{ maxWidth: 720, margin: "0 auto", padding: 20 }}>
          <div className="title" style={{ marginBottom: 12 }}>Video call</div>
          <div className="small" style={{ marginBottom: 16 }}>You joined as <b>{displayName.trim()}</b>. You can leave anytime.</div>
          <VideoCall
            userName={displayName.trim()}
            roomName={roomName}
            autoJoin={true}
          />
        </div>
      </div>
    );
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, background: "var(--bg)", boxSizing: "border-box" }}>
      <div className="card" style={{ maxWidth: 420, width: "100%", padding: 24 }}>
        <div style={{ fontSize: 48, textAlign: "center", marginBottom: 16 }}>📹</div>
        <div className="title" style={{ textAlign: "center", marginBottom: 8 }}>You're invited to join a video call</div>
        <div className="small" style={{ textAlign: "center", marginBottom: 24, color: "var(--muted)" }}>
          Enter your name and click Join to enter the call with the buyer and agent.
        </div>
        <div className="small" style={{ textAlign: "center", marginBottom: 16, padding: "10px 12px", background: "var(--cool-soft)", borderRadius: 10, color: "var(--text)", fontSize: 12 }}>
          <strong>Tip:</strong> If the call won’t connect, try <strong>another network</strong> (e.g. phone hotspot), <strong>turn off VPN</strong>, or use a different browser. The link is correct; the connection depends on your network.
        </div>
        {!roomName ? (
          <div style={{ padding: 12, background: "var(--bad-soft)", color: "var(--bad)", borderRadius: 8, fontSize: 13 }}>
            Invalid or missing invite link. Use the link shared by the buyer or agent.
          </div>
        ) : (
          <>
            <label className="small" style={{ display: "block", marginBottom: 6 }}>Your name</label>
            <input
              type="text"
              className="input"
              placeholder="e.g. John"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              style={{ width: "100%", marginBottom: 16 }}
            />
            <button
              type="button"
              className="btn primary"
              onClick={() => setJoined(true)}
              disabled={!displayName.trim()}
              style={{ width: "100%", padding: 12 }}
            >
              Join video call
            </button>
          </>
        )}
      </div>
    </div>
  );
}
