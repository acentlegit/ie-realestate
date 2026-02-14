/**
 * LiveKit Token Service
 * Generates tokens for video calls
 */

import "dotenv/config"; // Load .env file
import express from "express";
import { AccessToken } from "livekit-server-sdk";
import cors from "cors";

const app = express();
app.use(cors());
app.use(express.json());

// Use 3010 to avoid clashing with Vite fallback ports. Must match Vite proxy target.
const PORT = process.env.VIDEO_SERVICE_PORT || 3010;
// Trim and strip surrounding quotes (e.g. LIVEKIT_SECRET="sk_live_..." from .env)
const _trim = (v) => {
  if (v == null || typeof v !== "string") return "";
  const s = v.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) return s.slice(1, -1).trim();
  return s;
};
const LIVEKIT_API_KEY = _trim(process.env.LIVEKIT_API_KEY || "demo_key");
const LIVEKIT_SECRET = _trim(process.env.LIVEKIT_SECRET || process.env.LIVEKIT_API_SECRET || "demo_secret");
const LIVEKIT_URL = _trim(process.env.LIVEKIT_URL || "wss://demo.livekit.cloud") || "wss://demo.livekit.cloud";

const isConfigured = LIVEKIT_API_KEY && LIVEKIT_SECRET && LIVEKIT_API_KEY !== "demo_key" && LIVEKIT_SECRET !== "demo_secret";

// Short random id so each token has a unique identity (allows same user to join from multiple tabs)
const randomId = () => Math.random().toString(36).slice(2, 8);

app.get("/token", async (req, res) => {
  try {
    const { name, room, uniqueId } = req.query;

    if (!name || !room) {
      return res.status(400).json({ error: "Missing 'name' or 'room' parameter" });
    }

    if (!isConfigured) {
      console.error("❌ LiveKit not configured: set LIVEKIT_API_KEY and LIVEKIT_SECRET (or LIVEKIT_API_SECRET) in video-service/.env");
      return res.status(500).json({
        error: "LiveKit not configured",
        message: "Add LIVEKIT_API_KEY and LIVEKIT_SECRET to video-service/.env (from LiveKit Cloud)",
      });
    }

    const displayName = String(name).slice(0, 128);
    const identity = uniqueId ? `${displayName}-${String(uniqueId).slice(0, 20)}` : `${displayName}-${randomId()}`;

    let jwt;
    try {
      const at = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_SECRET, {
        identity,
        name: displayName,
      });

      at.addGrant({
        roomJoin: true,
        room: String(room),
        canPublish: true,
        canSubscribe: true,
      });

      // livekit-server-sdk v2: toJwt() is async and returns Promise<string>
      jwt = await at.toJwt();
    } catch (err) {
      console.error("❌ LiveKit token build/toJwt error:", err);
      return res.status(500).json({
        error: "Token generation failed",
        message: err.message || String(err) || "Check LIVEKIT_API_KEY and LIVEKIT_SECRET in video-service/.env (from LiveKit Cloud → Project Settings → Keys).",
      });
    }

    if (typeof jwt !== "string" || jwt.length < 20) {
      console.error("❌ toJwt() returned invalid value:", typeof jwt, typeof jwt === "string" ? jwt.length : "n/a");
      return res.status(500).json({
        error: "Token generation failed",
        message: "Token generation returned empty or invalid value. Check LIVEKIT_API_KEY and LIVEKIT_SECRET in video-service/.env (from LiveKit Cloud → Project Settings → Keys). No quotes around values.",
      });
    }

    console.log(`✅ Token generated for ${name} in room ${room}`);

    res.json({
      token: jwt,
      url: LIVEKIT_URL,
    });
  } catch (error) {
    console.error("❌ Failed to generate token:", error);
    res.status(500).json({
      error: "Failed to generate token",
      message: error.message || String(error),
    });
  }
});

// Health check
app.get("/health", (req, res) => {
  res.json({ 
    status: "ok", 
    service: "video-service",
    livekit: LIVEKIT_API_KEY ? "configured" : "not configured"
  });
});

app.listen(PORT, () => {
  console.log(`📹 Video Service running on port ${PORT}`);
  console.log(`📹 LiveKit URL: ${LIVEKIT_URL}`);
  if (isConfigured) {
    console.log(`📹 LiveKit: configured (API key length ${LIVEKIT_API_KEY.length}, secret length ${LIVEKIT_SECRET.length})`);
  } else {
    console.log("⚠️  LiveKit: using demo key/secret — add LIVEKIT_API_KEY and LIVEKIT_SECRET to video-service/.env (from LiveKit Cloud → Project Settings → Keys)");
  }
});
