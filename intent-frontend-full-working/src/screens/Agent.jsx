/**
 * Agent Dashboard — real-time, action-driven.
 * Subscribes to same session events as Buyer; acts only via action/agent-request APIs.
 * No local state for "approved"; backend is source of truth.
 */
import { useState, useEffect, useCallback } from "react";
import {
  listAgentRequests,
  acceptAgentRequest,
  rejectAgentRequest,
  getSessionForIntent,
  loadActionsByIntent,
  subscribeToSessionEvents,
  updateActionOutcome,
  getDecisions,
} from "../api/intentApi";
import keycloak, { getRole } from "../auth/keycloakAuth";

const AGENT_LEFT_FILTER_MAP = {
  "Assigned Requests": null,
  "Pending Requests": "PENDING",
  "Active Buyers": "IN_PROGRESS",
  "Completed Deals": "CLOSED",
  "Availability Status (Online / Busy)": null,
  "Performance stats (optional)": null,
};

export default function Agent({ filterBy, onSelectRequest }) {
  const [requests, setRequests] = useState([]);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [session, setSession] = useState(null);
  const [actions, setActions] = useState([]);
  const [decisions, setDecisions] = useState([]);
  const [stage, setStage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [availabilityStatus, setAvailabilityStatus] = useState("Online");
  const role = getRole();

  const statusFilter = (filterBy && AGENT_LEFT_FILTER_MAP[filterBy]) ?? null;
  const filteredRequests = statusFilter === "CLOSED"
    ? requests.filter((r) => ["CLOSED", "REJECTED"].includes(r.status))
    : statusFilter
      ? requests.filter((r) => r.status === statusFilter)
      : requests.filter((r) => ["PENDING", "IN_PROGRESS"].includes(r.status));

  // Must match buyer's selected agent option id (e.g. agent1). Use logged-in username so agent1 sees their requests.
  const agentId = keycloak?.tokenParsed?.preferred_username || keycloak?.tokenParsed?.username || "agent1";

  // Load agent requests (assigned buyers)
  const loadRequests = useCallback(async () => {
    const { requests: list } = await listAgentRequests(agentId);
    setRequests(list);
  }, [agentId]);

  useEffect(() => {
    loadRequests();
    const t = setInterval(loadRequests, 15000);
    return () => clearInterval(t);
  }, [loadRequests]);

  const intentId = selectedRequest?.intentId || null;

  // Session snapshot + actions + decisions on select
  useEffect(() => {
    if (!intentId) {
      setSession(null);
      setActions([]);
      setDecisions([]);
      setStage("");
      return;
    }
    let cancelled = false;
    (async () => {
      const [sess, act] = await Promise.all([
        getSessionForIntent(intentId),
        loadActionsByIntent(intentId),
      ]);
      if (cancelled) return;
      setSession(sess || null);
      setActions(act?.actions || []);
      setStage(sess?.stage || act?.nextLifecycleState || "");
      // Load decisions (including offer) for agent view — minimal intent from session/request
      const intent = {
        id: intentId,
        type: "BUY_PROPERTY",
        payload: sess?.payload || {},
        extractedInfo: sess?.extractedInfo || {},
      };
      try {
        const decRes = await getDecisions(intent, "compliant", []);
        if (!cancelled && decRes?.decisions) setDecisions(decRes.decisions);
      } catch (_) {
        if (!cancelled) setDecisions([]);
      }
    })();
    return () => { cancelled = true; };
  }, [intentId]);

  // Subscribe to session events (same as Buyer) — real-time updates; refetch actions when buyer completes one
  useEffect(() => {
    if (!intentId) return;
    const es = subscribeToSessionEvents(intentId, async (event) => {
      const { type, payload } = event || {};
      if (type === "stage_changed" && payload?.stage) setStage(payload.stage);
      if (type === "action_created" && Array.isArray(payload?.actions)) {
        setActions(payload.actions.map((a) => ({
          actionId: a.actionId || a.id,
          description: a.description ?? "",
          outcome: a.outcome ?? null,
          actionType: a.actionType,
          evidenceType: a.evidenceType,
        })));
      }
      if (type === "document_submitted" && payload?.actionId) {
        // Buyer uploaded a document; refetch actions so new DOCUMENT_SUBMITTED action appears
        try {
          const { actions: next } = await loadActionsByIntent(intentId);
          if (Array.isArray(next)) setActions(next);
        } catch (_) {}
      }
      if (type === "action_outcome_updated" && payload?.actionId) {
        // Update local state immediately so UI reflects completion
        setActions((prev) =>
          prev.map((a) =>
            (a.actionId || a.id) === payload.actionId
              ? { ...a, outcome: payload.outcome ?? "COMPLETED" }
              : a
          )
        );
        // Refetch actions from backend so agent dashboard stays in sync with buyer
        try {
          const { actions: next } = await loadActionsByIntent(intentId);
          if (Array.isArray(next) && next.length) setActions(next);
        } catch (_) {}
      }
    });
    return () => {
      try {
        es.close();
      } catch (_) {}
    };
  }, [intentId]);

  const handleSelectRequest = (r) => {
    setSelectedRequest(r);
    onSelectRequest?.(r);
  };

  const handleAccept = async (requestId) => {
    setError(null);
    setLoading(true);
    try {
      await acceptAgentRequest(requestId, agentId);
      const updated = { ...selectedRequest, status: "IN_PROGRESS" };
      if (selectedRequest?.id === requestId) {
        setSelectedRequest(updated);
        onSelectRequest?.(updated);
      }
      setRequests((prev) =>
        prev.map((r) => (r.id === requestId ? { ...r, status: "IN_PROGRESS" } : r))
      );
    } catch (e) {
      setError(e.message || "Accept failed");
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async (requestId) => {
    if (!rejectReason.trim()) {
      setError("Reason is required for rejection");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await rejectAgentRequest(requestId, agentId, rejectReason.trim());
      const updated = { ...selectedRequest, status: "REJECTED" };
      if (selectedRequest?.id === requestId) {
        setSelectedRequest(updated);
        onSelectRequest?.(updated);
      }
      setRequests((prev) =>
        prev.map((r) => (r.id === requestId ? { ...r, status: "REJECTED" } : r))
      );
      setRejectReason("");
    } catch (e) {
      setError(e.message || "Reject failed");
    } finally {
      setLoading(false);
    }
  };

  const handleActionOutcome = async (actionId, outcome, reason = null) => {
    setError(null);
    setLoading(true);
    try {
      await updateActionOutcome(actionId, outcome, agentId, reason, null, role || "agent");
      setActions((prev) =>
        prev.map((a) =>
          (a.actionId || a.id) === actionId ? { ...a, outcome } : a
        )
      );
    } catch (e) {
      setError(e.message || "Update failed");
    } finally {
      setLoading(false);
    }
  };

  const showRequests = filterBy === "Availability Status (Online / Busy)" || filterBy === "Performance stats (optional)" ? [] : filteredRequests;
  const showAvailability = filterBy === "Availability Status (Online / Busy)";
  const showPerformance = filterBy === "Performance stats (optional)";

  return (
    <div style={{ padding: "16px 20px", maxWidth: 920 }}>
      <div style={{ marginBottom: 20 }}>
        <h2 style={{ margin: "0 0 4px", fontSize: 20, fontWeight: 700, color: "var(--text)" }}>Agent Portal</h2>
        <p style={{ margin: 0, color: "var(--muted)", fontSize: 13 }}>Same session, same events. Act via actions.</p>
      </div>

      {error && (
        <div style={{ padding: 12, marginBottom: 16, background: "var(--bad-soft)", color: "var(--bad)", borderRadius: 8, fontSize: 13 }}>
          {error}
        </div>
      )}

      {showAvailability && (
        <section className="card" style={{ padding: 20, marginBottom: 24 }}>
          <h3 style={{ margin: "0 0 12px", fontSize: 15 }}>Availability</h3>
          <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn"
              style={{ background: availabilityStatus === "Online" ? "var(--good-soft)" : "var(--card)", borderColor: availabilityStatus === "Online" ? "var(--good)" : "var(--stroke)" }}
              onClick={() => setAvailabilityStatus("Online")}
            >
              Online
            </button>
            <button
              type="button"
              className="btn"
              style={{ background: availabilityStatus === "Busy" ? "var(--warn-soft)" : "var(--card)", borderColor: availabilityStatus === "Busy" ? "var(--warn)" : "var(--stroke)" }}
              onClick={() => setAvailabilityStatus("Busy")}
            >
              Busy
            </button>
          </div>
          <p className="small" style={{ marginTop: 12, opacity: 0.8 }}>Buyers see your status when selecting an agent.</p>
        </section>
      )}

      {showPerformance && (
        <section className="card" style={{ padding: 20, marginBottom: 24 }}>
          <h3 style={{ margin: "0 0 12px", fontSize: 15 }}>Performance</h3>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 12 }}>
            <div style={{ padding: 12, background: "var(--neutral-soft)", borderRadius: 8, textAlign: "center" }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: "var(--cool)" }}>{requests.filter((r) => r.status === "PENDING").length}</div>
              <div className="small" style={{ marginTop: 4 }}>Pending</div>
            </div>
            <div style={{ padding: 12, background: "var(--neutral-soft)", borderRadius: 8, textAlign: "center" }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: "var(--good)" }}>{requests.filter((r) => r.status === "IN_PROGRESS").length}</div>
              <div className="small" style={{ marginTop: 4 }}>Active</div>
            </div>
            <div style={{ padding: 12, background: "var(--neutral-soft)", borderRadius: 8, textAlign: "center" }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: "var(--muted)" }}>{requests.filter((r) => r.status === "CLOSED" || r.status === "REJECTED").length}</div>
              <div className="small" style={{ marginTop: 4 }}>Closed</div>
            </div>
          </div>
        </section>
      )}

      {!showAvailability && !showPerformance && (
        <section style={{ marginBottom: 24 }}>
          <h3 style={{ margin: "0 0 12px", fontSize: 15, fontWeight: 600 }}>Assigned requests</h3>
          {showRequests.length === 0 ? (
            <div className="card" style={{ padding: 24, textAlign: "center", color: "var(--muted)", fontSize: 13 }}>
              {requests.length === 0
                ? "No requests assigned. Buyers will appear here when they select you."
                : `No ${filterBy || "active"} requests. Try another filter in the left panel.`}
            </div>
          ) : (
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 10 }}>
              {showRequests.map((r) => {
                const isSelected = selectedRequest?.id === r.id;
                const statusColor = r.status === "PENDING" ? "var(--warn)" : r.status === "IN_PROGRESS" ? "var(--good)" : r.status === "REJECTED" ? "var(--bad)" : "var(--muted)";
                const shortId = (r.intentId || "—").slice(0, 8);
                return (
                  <li
                    key={r.id}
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
                      onClick={() => handleSelectRequest(r)}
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
                        <span
                          className="pill"
                          style={{
                            fontSize: 11,
                            fontWeight: 600,
                            background: `${statusColor}22`,
                            color: statusColor,
                          }}
                        >
                          {r.status}
                        </span>
                      </div>
                      {r.userEmail && (
                        <div style={{ marginTop: 6, fontSize: 13, color: "var(--text)" }}>{r.userEmail}</div>
                      )}
                      {r.userDetails?.whatUserWants && (
                        <div className="small" style={{ marginTop: 4, opacity: 0.85 }}>{r.userDetails.whatUserWants}</div>
                      )}
                    </button>
                    {r.status === "PENDING" && isSelected && (
                      <div style={{ padding: "12px 16px", borderTop: "1px solid var(--stroke)", background: "var(--card)" }}>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                          <button type="button" className="btn primary" onClick={() => handleAccept(r.id)} disabled={loading} style={{ padding: "8px 16px" }}>
                            Accept
                          </button>
                          <input
                            type="text"
                            placeholder="Rejection reason (required)"
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            style={{ flex: "1 1 180px", minWidth: 0, padding: "8px 12px", borderRadius: 8, border: "1px solid var(--stroke)", fontSize: 13 }}
                          />
                          <button type="button" className="btn" onClick={() => handleReject(r.id)} disabled={loading || !rejectReason.trim()} style={{ padding: "8px 16px" }}>
                            Reject
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      {selectedRequest?.intentId && !showAvailability && !showPerformance && (
        <section className="card" style={{ padding: 20, marginTop: 8 }}>
          <h3 style={{ margin: "0 0 12px", fontSize: 15 }}>Session (real-time)</h3>
          <p style={{ margin: "0 0 16px", fontSize: 13 }}><strong>Stage:</strong> {stage || "—"}</p>
          <h4 style={{ margin: "0 0 10px", fontSize: 13 }}>Actions</h4>
          {actions.length === 0 ? (
            <p className="small" style={{ margin: 0, color: "var(--muted)" }}>No actions yet.</p>
          ) : (
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
              {actions.map((a) => (
                <li
                  key={a.actionId || a.id}
                  style={{
                    padding: "10px 12px",
                    background: "var(--neutral-soft)",
                    borderRadius: 8,
                    fontSize: 13,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: 8,
                  }}
                >
                  <span>{a.description ?? a.actionId}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <span className="pill" style={{ fontSize: 11, background: (a.outcome === "COMPLETED" || a.outcome === "Completed") ? "var(--good-soft)" : (a.outcome === "VERIFIED") ? "var(--good-soft)" : (a.outcome === "REJECTED") ? "var(--bad-soft)" : undefined, color: (a.outcome === "COMPLETED" || a.outcome === "Completed" || a.outcome === "VERIFIED") ? "var(--good)" : (a.outcome === "REJECTED") ? "var(--bad)" : undefined }}>{a.outcome ?? "pending"}</span>
                    {!a.outcome && (a.actionType === "DOCUMENT_SUBMITTED" || a.evidenceType) ? (
                      <span className="small" style={{ color: "var(--muted)" }}>Awaiting verification (Lender/Admin/Inspector)</span>
                    ) : !a.outcome && (
                      <>
                        <button type="button" className="btn primary" style={{ padding: "4px 10px", fontSize: 12 }} onClick={() => handleActionOutcome(a.actionId || a.id, "COMPLETED")} disabled={loading}>Complete</button>
                        <button type="button" className="btn" style={{ padding: "4px 10px", fontSize: 12 }} onClick={() => handleActionOutcome(a.actionId || a.id, "REJECTED", "Declined")} disabled={loading}>Reject</button>
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <h4 style={{ margin: "20px 0 10px", fontSize: 13 }}>Decisions (incl. Offer)</h4>
          {decisions.length === 0 ? (
            <p className="small" style={{ margin: 0, color: "var(--muted)" }}>No decisions loaded.</p>
          ) : (
            <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 6 }}>
              {decisions.map((d) => {
                const label = d.label || d.decisionId || "Decision";
                const opts = d.options || [];
                const selectedId = d.selectedOptionId ?? d.selectedOption?.id;
                const selected = opts.find((o) => (o.id || o.optionId) === selectedId) || (selectedId ? { label: selectedId } : null);
                return (
                  <li
                    key={d.decisionId}
                    style={{
                      padding: "8px 12px",
                      background: "var(--neutral-soft)",
                      borderRadius: 8,
                      fontSize: 13,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: 8,
                    }}
                  >
                    <span style={{ fontWeight: 500 }}>{label}</span>
                    <span className="pill" style={{ fontSize: 11 }}>{selected ? (selected.label || selected.value || selectedId || "—") : "—"}</span>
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
