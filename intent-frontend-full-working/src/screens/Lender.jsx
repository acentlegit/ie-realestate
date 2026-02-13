/**
 * Lender Dashboard — real-time, action-driven.
 * Verify/reject financial docs; approve/reject loan. Same session, same events.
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
import { getRecentIntentIds } from "../utils/recentIntentIds";
import "../styles/living-space.css";

const lenderId = "lender-1"; // TODO: from auth

const LENDER_VERIFY_EVIDENCE = ["INCOME_PROOF", "BANK_STATEMENTS", "BANK_STATEMENT"];
const INSPECTOR_VERIFY_EVIDENCE = ["PROPERTY_ID", "AGREEMENT"];
const ADMIN_VERIFY_EVIDENCE = ["IDENTITY", "KYC", "ADDRESS_PROOF"];

function lenderCanVerifyDocument(evidenceType) {
  if (!evidenceType) return false;
  const t = String(evidenceType).toUpperCase().replace(/\s/g, "_");
  return LENDER_VERIFY_EVIDENCE.includes(t);
}
function isOtherRoleDocument(evidenceType) {
  if (!evidenceType) return false;
  const t = String(evidenceType).toUpperCase().replace(/\s/g, "_");
  return INSPECTOR_VERIFY_EVIDENCE.includes(t) || ADMIN_VERIFY_EVIDENCE.includes(t);
}

function OutcomePill({ outcome }) {
  const o = (outcome || "pending").toLowerCase();
  const cls = o === "verified" || o === "completed" ? "verified" : o === "rejected" ? "rejected" : "pending";
  return <span className={`portal-outcome ${cls}`}>{outcome || "Pending"}</span>;
}

export default function Lender() {
  const [intentId, setIntentId] = useState("");
  const [session, setSession] = useState(null);
  const [actions, setActions] = useState([]);
  const [stage, setStage] = useState("");
  const [loading, setLoading] = useState(false);
  const [loadingSession, setLoadingSession] = useState(false);
  const [error, setError] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const role = getRole();

  const activeIntentId = intentId.trim() || null;
  const recentIntents = getRecentIntentIds();

  useEffect(() => {
    if (!activeIntentId) {
      setSession(null);
      setActions([]);
      setStage("");
      setLoadingSession(false);
      return;
    }
    setLoadingSession(true);
    let cancelled = false;
    (async () => {
      const [sess, act] = await Promise.all([
        getSessionForIntent(activeIntentId),
        loadActionsByIntent(activeIntentId),
      ]);
      if (cancelled) return;
      setSession(sess || null);
      setActions((act?.actions || []).map((a) => ({ ...a, actionType: a.actionType, evidenceType: a.evidenceType, evidenceId: a.evidenceId })));
      setStage(sess?.stage || act?.nextLifecycleState || "");
      setLoadingSession(false);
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
            (a.actionId || a.id) === payload.actionId ? { ...a, outcome: payload.outcome } : a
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
      await updateActionOutcome(actionId, outcome, lenderId, reason, null, role || "lender");
    } catch (e) {
      setError(e.message || "Update failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: "16px 20px", maxWidth: 920 }}>
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ margin: "0 0 4px", fontSize: 20, fontWeight: 700, color: "var(--text)" }}>Lender Portal</h2>
        <p style={{ margin: 0, color: "var(--muted)", fontSize: 13 }}>Same session, same events. Verify/reject only via actions.</p>
      </div>

      {error && (
        <div style={{ padding: 12, marginBottom: 16, background: "var(--bad-soft)", color: "var(--bad)", borderRadius: 8, fontSize: 13 }}>
          {error}
        </div>
      )}

      <section style={{ marginBottom: 24 }}>
        <h3 style={{ margin: "0 0 12px", fontSize: 15, fontWeight: 600 }}>Assigned requests</h3>
        <p className="small" style={{ margin: "0 0 12px", color: "var(--muted)" }}>Pick a session below. When a buyer creates an intent and you're involved, it will appear here.</p>
        {recentIntents.length === 0 ? (
          <div className="card" style={{ padding: 24, textAlign: "center", color: "var(--muted)", fontSize: 13 }}>
            No sessions yet. When a buyer creates an intent and the agent involves you, it will appear here.
          </div>
        ) : (
          <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 10 }}>
            {recentIntents.map((entry) => {
              const isSelected = activeIntentId === entry.id;
              const shortId = (entry.id || "").slice(0, 8);
              return (
                <li
                  key={entry.id}
                  className="card"
                  style={{
                    padding: 0,
                    overflow: "hidden",
                    border: isSelected ? "2px solid var(--cool)" : "1px solid var(--stroke)",
                    borderRadius: 12,
                    background: isSelected ? "var(--cool-soft)" : "var(--card)",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setIntentId(entry.id)}
                    style={{
                      textAlign: "left",
                      width: "100%",
                      cursor: "pointer",
                      padding: "14px 16px",
                      border: "none",
                      background: "none",
                      display: "block",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                      <span style={{ fontSize: 12, color: "var(--muted)" }}>Intent · {shortId}…</span>
                      <span className="pill" style={{ fontSize: 11, fontWeight: 600, background: "var(--good-soft)", color: "var(--good)" }}>
                        Session
                      </span>
                    </div>
                    <div style={{ marginTop: 6, fontSize: 13, color: "var(--text)" }}>{entry.label || entry.id}</div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {activeIntentId && loadingSession && (
        <div className="portal-loading" style={{ padding: 24 }}>
          <div className="portal-loading-spin" aria-hidden />
          <span>Loading session…</span>
        </div>
      )}

      {activeIntentId && !loadingSession && (
        <section className="card" style={{ padding: 20, marginTop: 8 }}>
          <h3 style={{ margin: "0 0 12px", fontSize: 15 }}>Session (real-time)</h3>
          <p style={{ margin: "0 0 16px", fontSize: 13 }}><strong>Stage:</strong> {stage || "—"}</p>
          <h4 style={{ margin: "0 0 10px", fontSize: 13 }}>Actions</h4>
          <p className="small" style={{ margin: "0 0 12px", color: "var(--muted)" }}>Verify financial docs (income, bank); approve or reject loan. Lender does not verify property/title.</p>
          {actions.length === 0 ? (
            <p className="small" style={{ margin: 0, color: "var(--muted)" }}>No actions yet for this session.</p>
          ) : (
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
              {actions.map((a) => {
                const isDoc = a.actionType === "DOCUMENT_SUBMITTED" || a.evidenceType;
                const canVerifyDoc = isDoc && lenderCanVerifyDocument(a.evidenceType);
                const otherRoleDoc = isDoc && isOtherRoleDocument(a.evidenceType);
                const isTaskNotDoc = !isDoc;
                const showVerifyReject = !a.outcome && canVerifyDoc;
                const showApproveRejectLoan = !a.outcome && isTaskNotDoc;
                const showAwaitingOther = !a.outcome && otherRoleDoc;
                const o = (a.outcome || "").toLowerCase();
                return (
                  <li
                    key={a.actionId || a.id}
                    style={{
                      padding: "10px 12px",
                      background: "var(--neutral-soft)",
                      borderRadius: 8,
                      display: "flex",
                      flexDirection: "column",
                      gap: 8,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                      <span style={{ fontSize: 13 }}>{a.description ?? a.actionId}{a.evidenceType ? <span className="small" style={{ color: "var(--muted)" }}> — {a.evidenceType}</span> : ""}</span>
                      <OutcomePill outcome={a.outcome} />
                    </div>
                    {isDoc && getEvidenceFileUrl(a.evidenceId || a.actionId) && (
                      <a href={getEvidenceFileUrl(a.evidenceId || a.actionId)} target="_blank" rel="noopener noreferrer" className="btn" style={{ fontSize: 12, padding: "6px 12px", alignSelf: "flex-start" }}>Preview document</a>
                    )}
                    {showAwaitingOther && (
                      <div className="small" style={{ color: "var(--muted)" }}>Awaiting verification (Inspector / Legal / Admin). Lender does not verify this document type.</div>
                    )}
                    {showVerifyReject && (
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                        <button type="button" className="btn primary" onClick={() => handleActionOutcome(a.actionId || a.id, "VERIFIED")} disabled={loading}>Verify Document</button>
                        <input type="text" className="input" placeholder="Rejection reason (required)" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} style={{ flex: "1 1 180px", minWidth: 0 }} />
                        <button type="button" className="btn" onClick={() => handleActionOutcome(a.actionId || a.id, "REJECTED", rejectReason.trim() || "Not provided")} disabled={loading}>Reject Document</button>
                      </div>
                    )}
                    {showApproveRejectLoan && (
                      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                        <button type="button" className="btn primary" onClick={() => handleActionOutcome(a.actionId || a.id, "COMPLETED")} disabled={loading}>Approve Loan</button>
                        <input type="text" className="input" placeholder="Rejection reason (optional)" value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} style={{ flex: "1 1 180px", minWidth: 0 }} />
                        <button type="button" className="btn" onClick={() => handleActionOutcome(a.actionId || a.id, "REJECTED", rejectReason.trim() || "Rejected")} disabled={loading}>Reject Loan</button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
