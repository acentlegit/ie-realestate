/**
 * Admin / Super Admin Dashboard — real-time, observer + enforcer.
 * Subscribes to session events; override/close only via action outcome API.
 */
import { useState, useEffect } from "react";
import {
  getSessionForIntent,
  loadActionsByIntent,
  subscribeToSessionEvents,
  updateActionOutcome,
  getEvidenceFileUrl,
} from "../api/intentApi";
import { getRole } from "../auth/keycloakAuth";

const adminId = "admin-1"; // TODO: from auth

export default function Admin() {
  const [intentId, setIntentId] = useState("");
  const [session, setSession] = useState(null);
  const [actions, setActions] = useState([]);
  const [stage, setStage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const role = getRole();

  const activeIntentId = intentId.trim() || null;

  useEffect(() => {
    if (!activeIntentId) {
      setSession(null);
      setActions([]);
      setStage("");
      return;
    }
    let cancelled = false;
    (async () => {
      const [sess, act] = await Promise.all([
        getSessionForIntent(activeIntentId),
        loadActionsByIntent(activeIntentId),
      ]);
      if (cancelled) return;
      setSession(sess || null);
      setActions(act?.actions || []);
      setStage(sess?.stage || act?.nextLifecycleState || "");
    })();
    return () => { cancelled = true; };
  }, [activeIntentId]);

  useEffect(() => {
    if (!activeIntentId) return;
    const es = subscribeToSessionEvents(activeIntentId, (event) => {
      const { type, payload } = event || {};
      if (type === "stage_changed" && payload?.stage) setStage(payload.stage);
      if (type === "action_created" && Array.isArray(payload?.actions)) {
        setActions((prev) => {
          const next = [...prev];
          for (const a of payload.actions) {
            const id = a.actionId || a.id;
            const mapped = {
              actionId: id,
              description: a.description ?? "",
              outcome: a.outcome ?? null,
              actionType: a.actionType,
              evidenceType: a.evidenceType,
              evidenceId: a.evidenceId,
            };
            const idx = next.findIndex((x) => (x.actionId || x.id) === id);
            if (idx >= 0) next[idx] = mapped;
            else next.push(mapped);
          }
          return next;
        });
      }
      if (type === "action_outcome_updated" && payload?.actionId) {
        setActions((prev) =>
          prev.map((a) =>
            (a.actionId || a.id) === payload.actionId ? { ...a, ...payload } : a
          )
        );
      }
    });
    return () => {
      try { es.close(); } catch (_) {}
    };
  }, [activeIntentId]);

  const handleActionOutcome = async (actionId, outcome, reason = null) => {
    setError(null);
    setLoading(true);
    try {
      await updateActionOutcome(actionId, outcome, adminId, reason, null, role || "admin");
    } catch (e) {
      setError(e.message || "Update failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: 20, maxWidth: 900 }}>
      <h2>Admin / Super Admin</h2>
      <p style={{ color: "#666" }}>View all. Override / close only via actions.</p>

      <div style={{ marginBottom: 16 }}>
        <label style={{ display: "block", marginBottom: 4 }}>Intent ID (session to oversee)</label>
        <input
          type="text"
          placeholder="e.g. intent_abc123"
          value={intentId}
          onChange={(e) => setIntentId(e.target.value)}
          style={{ padding: 8, width: 280 }}
        />
      </div>

      {error && (
        <div style={{ padding: 10, marginBottom: 10, background: "#fee", color: "#c00" }}>
          {error}
        </div>
      )}

      {activeIntentId && (
        <>
          <section style={{ marginBottom: 24 }}>
            <h3>Session (real-time)</h3>
            <p><strong>Stage:</strong> {stage || "—"}</p>
          </section>
          <section>
            <h4>All actions (audit)</h4>
            {actions.length === 0 ? (
              <p>No actions yet.</p>
            ) : (
              <ul style={{ listStyle: "none", padding: 0 }}>
                {actions.map((a) => {
                  const isDoc = a.actionType === "DOCUMENT_SUBMITTED" || a.evidenceType;
                  return (
                    <li
                      key={a.actionId || a.id}
                      style={{ padding: 12, marginBottom: 8, background: "#f9f9f9", borderRadius: 8 }}
                    >
                      <div>{a.description ?? a.actionId} — outcome: {a.outcome ?? "pending"}</div>
                      {isDoc && getEvidenceFileUrl(a.evidenceId || a.actionId) && (
                        <a href={getEvidenceFileUrl(a.evidenceId || a.actionId)} target="_blank" rel="noopener noreferrer" style={{ marginTop: 8, display: "inline-block", fontSize: 12 }}>Preview document</a>
                      )}
                      {isDoc && !a.outcome && (
                        <div className="small" style={{ marginTop: 6, color: "#666" }}>Document verification is done by Lender/Inspector. Admin operates the flow only.</div>
                      )}
                      {!a.outcome && !isDoc && (
                        <div style={{ marginTop: 8, display: "flex", gap: 8 }}>
                          <button
                            type="button"
                            onClick={() => handleActionOutcome(a.actionId || a.id, "COMPLETED")}
                            disabled={loading}
                          >
                            Override (Complete)
                          </button>
                          <button
                            type="button"
                            onClick={() => handleActionOutcome(a.actionId || a.id, "REJECTED", "Admin override")}
                            disabled={loading}
                          >
                            Override (Reject)
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
