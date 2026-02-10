import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import keycloak, { logout } from "../auth/keycloakAuth";
import {
  listAgentRequests,
  acceptAgentRequest,
  rejectAgentRequest,
  closeAgentRequest,
} from "../api/agentRequestApi";
import { sendAgentAcceptedEmail } from "../services/emailService";
import VideoCall from "../components/VideoCall";
import "../styles/living-space.css";

const POLL_INTERVAL_MS = 3000;

/** Left: "Only 3 will be there" — Handles (In Handles, Buyer Handles, Property handles) + History. Sketch: "Here left is: Handles → In Handles, Buyer Handles, Property handles; History" */
const HANDLES_LEFT = [
  { key: "in", label: "In Handles", icon: "🔄", subtitle: "Active / in progress" },
  { key: "buyer", label: "Buyer Handles", icon: "👤", subtitle: "Buyer requests" },
  { key: "property", label: "Property handles", icon: "🏠", subtitle: "Property context" },
];

function LogoutButton() {
  const navigate = useNavigate();
  const handleLogout = () => {
    logout();
    navigate("/", { replace: true });
  };
  return (
    <button type="button" className="btn" onClick={handleLogout} title="Sign out">
      Logout
    </button>
  );
}

/**
 * Agent Dashboard – same layout as buyer:
 * Topbar (title, sub, Refresh, Status, Logout) + 3-column grid (Sessions | Request list | Request details).
 */
export default function AgentDashboard() {
  const agentId = keycloak.tokenParsed?.sub || keycloak.tokenParsed?.preferred_username || "agent";

  const [handleFilter, setHandleFilter] = useState("in"); // "in" | "buyer" | "property" — left: Only 3 (In Handles, Buyer Handles, Property handles)
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionLoading, setActionLoading] = useState(null);
  const [selectedRequest, setSelectedRequest] = useState(null); // when he clicks on handler, buyer & property handles show in middle panel

  const [rejectModal, setRejectModal] = useState(null);
  const [rejectReason, setRejectReason] = useState("");
  const [closeModal, setCloseModal] = useState(null);
  const [closeNote, setCloseNote] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [showVideoCall, setShowVideoCall] = useState(false);
  const [journeySection, setJourneySection] = useState("accept");
  const [showHistory, setShowHistory] = useState(false); // History section: view closed/history list

  const fetchRequests = useCallback(async () => {
    try {
      const list = await listAgentRequests(agentId);
      setRequests(list);
      setError(null);
    } catch (e) {
      setError(e.message || "Failed to load requests");
      setRequests([]);
    } finally {
      setLoading(false);
    }
  }, [agentId]);

  useEffect(() => {
    fetchRequests();
    const interval = setInterval(fetchRequests, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [fetchRequests]);

  useEffect(() => {
    if (selectedRequest) setJourneySection("accept");
  }, [selectedRequest?.id]);

  const handleAccept = async (req) => {
    setActionLoading(req.id);
    setError(null);
    try {
      await acceptAgentRequest(req.id, agentId);
      const userEmail = req.userEmail;
      if (userEmail) {
        sendAgentAcceptedEmail({
          userEmail,
          requestId: req.id,
          intentId: req.intentId,
          agentName: keycloak.tokenParsed?.name || keycloak.tokenParsed?.preferred_username || "Agent",
        }).catch((emailErr) => console.warn("[Email] Agent accepted notification failed:", emailErr));
      }
      await fetchRequests();
      setSelectedRequest(null);
    } catch (e) {
      setError(e.message || "Accept failed");
    } finally {
      setActionLoading(null);
    }
  };

  const handleRejectOpen = (req) => {
    setRejectModal(req);
    setRejectReason("");
    setError(null);
  };
  const handleRejectSubmit = async () => {
    const reason = (rejectReason || "").trim();
    if (!reason) {
      setError("Rejection reason is required");
      return;
    }
    setActionLoading(rejectModal.id);
    setError(null);
    try {
      await rejectAgentRequest(rejectModal.id, agentId, reason);
      setRejectModal(null);
      setRejectReason("");
      setSelectedRequest(null);
      await fetchRequests();
    } catch (e) {
      setError(e.message || "Reject failed");
    } finally {
      setActionLoading(null);
    }
  };

  const handleCloseOpen = (req) => {
    setCloseModal(req);
    setCloseNote("");
    setError(null);
  };
  const handleCloseSubmit = async () => {
    setActionLoading(closeModal.id);
    setError(null);
    try {
      await closeAgentRequest(closeModal.id, agentId, closeNote || "Completed");
      setCloseModal(null);
      setCloseNote("");
      setSelectedRequest(null);
      await fetchRequests();
    } catch (e) {
      setError(e.message || "Close failed");
    } finally {
      setActionLoading(null);
    }
  };

  const pending = requests.filter((r) => r.status === "PENDING");
  const inProgress = requests.filter((r) => r.status === "IN_PROGRESS");
  const rejectedOrClosed = requests.filter((r) => r.status === "REJECTED" || r.status === "CLOSED");

  const hasPropertyContext = (r) => {
    const p = r.userDetails?.payload;
    if (!p || typeof p !== "object") return false;
    return !!(p.propertyType || p.location || p.address || p.bedrooms || p.budget || p.propertyId);
  };
  const propertyRequests = requests.filter(hasPropertyContext);

  /** When he clicks on handler: center shows list for that handle type. Only 3 handle types: In Handles, Buyer Handles, Property handles; + History */
  const listToShow =
    handleFilter === "in"
      ? inProgress
      : handleFilter === "buyer"
        ? requests
        : handleFilter === "property"
          ? propertyRequests
          : rejectedOrClosed; // history

  const reqCardStyle = {
    padding: 16,
    backgroundColor: "var(--neutral-soft, #f9fafb)",
    borderRadius: 6,
    border: "1px solid var(--stroke)",
    marginBottom: 12,
    cursor: "pointer",
  };
  const btn = (primary, disabled = false) => ({
    padding: "8px 16px",
    border: "none",
    borderRadius: 6,
    cursor: disabled ? "not-allowed" : "pointer",
    fontWeight: 600,
    fontSize: 13,
    opacity: disabled ? 0.7 : 1,
    ...(primary
      ? { backgroundColor: "var(--cool)", color: "#fff" }
      : { backgroundColor: "var(--neutral-soft)", color: "var(--text)" }),
  });
  const badge = (status) => {
    const colors = {
      PENDING: { bg: "var(--warn-soft)", color: "var(--warn)" },
      IN_PROGRESS: { bg: "var(--cool-soft)", color: "var(--cool)" },
      REJECTED: { bg: "var(--bad-soft)", color: "var(--bad)" },
      CLOSED: { bg: "var(--good-soft)", color: "var(--good)" },
    };
    const c = colors[status] || colors.PENDING;
    return { padding: "4px 8px", borderRadius: 4, fontSize: 11, fontWeight: 600, backgroundColor: c.bg, color: c.color };
  };

  return (
    <div className="container">
      {/* Same topbar as buyer */}
      <div className="topbar">
        <div>
          <div className="h1">Intent AI Platform — Real Estate</div>
          <div className="sub">Living Space UI · Agent · Request management</div>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          <button className="btn" onClick={() => { setLoading(true); fetchRequests(); }} disabled={loading}>Refresh</button>
          <button className="btn" onClick={() => setShowPreview((p) => !p)}>Preview</button>
          <span className="pill">Status: <b>{loading && requests.length === 0 ? "Loading…" : "Ready"}</b></span>
          <span className="pill" style={{ background: "var(--cool-soft)", color: "var(--cool)" }}>agent</span>
          <LogoutButton />
        </div>
      </div>

      {error && (
        <div style={{ marginTop: 14, marginBottom: 0, padding: 12, borderRadius: 8, backgroundColor: "var(--bad-soft)", color: "var(--bad)", fontSize: 14 }}>
          {error}
        </div>
      )}

      {showPreview && (
        <div style={{ marginTop: 12, padding: 10, borderRadius: 10, background: "var(--neutral-soft)", border: "1px solid var(--stroke)", fontSize: 12, color: "var(--muted)" }}>
          Preview: Sessions (Agent Handles) · Request list · Your Agent Journey. Layout matches buyer Living Space.
        </div>
      )}

      {/* Same 3-column grid as buyer: Sessions | Main content | Your Agent Journey */}
      <div className="grid" style={{ height: "calc(100vh - 140px)", maxHeight: "900px" }}>
        {/* LEFT: "Here left is:" — Only 3 will be there: Handles (In Handles, Buyer Handles, Property handles) + History */}
        <div className="card" style={{ overflowY: "auto", overflowX: "hidden", padding: 12 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
            <div className="title" style={{ fontSize: 14 }}>Sessions</div>
            <span className="pill" style={{ fontSize: 10, background: "var(--cool-soft)", color: "var(--cool)" }}>agent</span>
          </div>
          <div className="title" style={{ fontSize: 12, marginBottom: 8 }}>Handles</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {HANDLES_LEFT.map((h) => (
              <div
                key={h.key}
                onClick={() => { setHandleFilter(h.key); setShowHistory(false); }}
                style={{
                  cursor: "pointer",
                  padding: 8,
                  borderRadius: 8,
                  background: !showHistory && handleFilter === h.key ? "var(--cool-soft)" : "var(--neutral-soft)",
                  border: !showHistory && handleFilter === h.key ? "1px solid var(--cool)" : "1px solid var(--stroke)",
                  fontSize: 12,
                }}
              >
                <span>{h.icon} {h.label}</span>
                <div className="small" style={{ fontSize: 10, opacity: 0.8, marginTop: 2 }}>{h.subtitle}</div>
                <div className="small" style={{ fontSize: 10, opacity: 0.7, marginTop: 2 }}>
                  {h.key === "in" && inProgress.length}
                  {h.key === "buyer" && requests.length}
                  {h.key === "property" && propertyRequests.length}
                  {" "}item{(h.key === "in" ? inProgress.length : h.key === "buyer" ? requests.length : propertyRequests.length) === 1 ? "" : "s"}
                </div>
              </div>
            ))}
          </div>
          <div style={{ marginTop: 14, paddingTop: 12, borderTop: "1px solid var(--stroke)" }}>
            <div
              role="button"
              tabIndex={0}
              onClick={() => { setShowHistory(true); setHandleFilter("history"); }}
              onKeyDown={(e) => e.key === "Enter" && (setShowHistory(true), setHandleFilter("history"))}
              style={{
                cursor: "pointer",
                padding: 8,
                borderRadius: 8,
                background: showHistory ? "var(--cool-soft)" : "var(--neutral-soft)",
                border: showHistory ? "1px solid var(--cool)" : "1px solid var(--stroke)",
                fontSize: 12,
              }}
            >
              <span className="title" style={{ fontSize: 12 }}>History</span>
              <div className="small" style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>Previous requests: {rejectedOrClosed.length}</div>
            </div>
          </div>
        </div>

        {/* MIDDLE: "When he clicks on handler, the buyer handles & Property handles show here middle panel" + Chat, Call, Video call */}
        <div className="card" style={{ overflowY: "auto", minWidth: 0, padding: 14 }}>
          <div className="title" style={{ fontSize: 14, marginBottom: 8 }}>View</div>
          {selectedRequest ? (
            <>
              <div
                role="button"
                tabIndex={0}
                onClick={() => setSelectedRequest(null)}
                onKeyDown={(e) => e.key === "Enter" && setSelectedRequest(null)}
                style={{
                  padding: 14,
                  borderRadius: 10,
                  background: "var(--cool-soft)",
                  border: "1px solid var(--cool)",
                  marginBottom: 12,
                  cursor: "pointer",
                }}
              >
                <div className="small" style={{ color: "var(--muted)", marginBottom: 4 }}>Handler — click here to deselect</div>
                <div className="title" style={{ fontSize: 16 }}>
                  {selectedRequest.userDetails?.whatUserWants || selectedRequest.intentId || "—"}
                </div>
              </div>
              <div style={{ marginBottom: 12, padding: 10, borderRadius: 8, background: "var(--neutral-soft)", border: "1px solid var(--stroke)" }}>
                <div className="small" style={{ fontWeight: 600, color: "var(--muted)", marginBottom: 6 }}>Buyer handles & Property handles</div>
                <div className="small" style={{ marginBottom: 4 }}><strong>Buyer:</strong> {selectedRequest.userDetails?.whatUserWants || "—"} · {selectedRequest.userDetails?.problemDescription || "—"}</div>
                <div className="small" style={{ marginTop: 4 }}><strong>Property:</strong> {selectedRequest.userDetails?.payload ? JSON.stringify(selectedRequest.userDetails.payload) : "—"}</div>
              </div>
              <div style={{ display: "flex", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
                <button type="button" className="btn" title="Chat with buyer">💬 Chat</button>
                <button type="button" className="btn" onClick={() => window.open(`tel:${selectedRequest.userDetails?.phone || ""}`, "_self")} title="Call buyer">📞 Call</button>
                <button type="button" className="btn primary" onClick={() => setShowVideoCall(true)} title="Video call with buyer">📹 Video call</button>
              </div>
            </>
          ) : (
            <div
              style={{
                padding: 14,
                borderRadius: 10,
                background: "var(--neutral-soft)",
                border: "1px dashed var(--stroke)",
                marginBottom: 14,
                color: "var(--muted)",
                fontSize: 14,
              }}
            >
              When he clicks on handler, the buyer handles & Property handles show here. Click a request below.
            </div>
          )}
          {loading && requests.length === 0 ? (
            <div style={{ color: "var(--text)" }}>Loading…</div>
          ) : listToShow.length === 0 ? (
            <div style={{ padding: 16, borderRadius: 10, background: "var(--neutral-soft)", border: "1px dashed var(--stroke)", color: "var(--muted)", fontSize: 13 }}>
              {handleFilter === "history" && "No history yet."}
              {handleFilter === "property" && "No property-context requests."}
              {handleFilter === "in" && "No in-progress requests."}
              {handleFilter === "buyer" && (
                <>
                  No requests yet. New requests appear here when buyers select you as their agent.
                  <div className="small" style={{ marginTop: 8, opacity: 0.9 }}>List refreshes every {POLL_INTERVAL_MS / 1000}s. Use Refresh to fetch now.</div>
                </>
              )}
            </div>
          ) : (
            <>
              <h2 style={{ margin: "0 0 12px", fontSize: 16, fontWeight: 600, color: "var(--text)" }}>
                {handleFilter === "in" && "In Handles"}
                {handleFilter === "buyer" && "Buyer Handles"}
                {handleFilter === "property" && "Property handles"}
                {handleFilter === "history" && "History"}
                {" "}({listToShow.length})
              </h2>
              {listToShow.map((req) => (
                <div
                  key={req.id}
                  style={{
                    ...reqCardStyle,
                    borderColor: selectedRequest?.id === req.id ? "var(--cool)" : undefined,
                    background: selectedRequest?.id === req.id ? "var(--cool-soft)" : undefined,
                  }}
                  onClick={() => setSelectedRequest(selectedRequest?.id === req.id ? null : req)}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 8 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontWeight: 600, color: "var(--text)", marginBottom: 4 }}>{req.userDetails?.whatUserWants || req.intentId}</div>
                      <div className="small" style={{ opacity: 0.9 }}>{req.userDetails?.problemDescription || "—"}</div>
                      <div className="small" style={{ marginTop: 6, opacity: 0.7 }}>
                        {req.createdAt && new Date(req.createdAt).toLocaleString()}
                        {req.acceptedAt && ` · Accepted ${new Date(req.acceptedAt).toLocaleString()}`}
                      </div>
                      <span style={badge(req.status)}>{req.status}</span>
                    </div>
                    <div style={{ display: "flex", gap: 8 }} onClick={(e) => e.stopPropagation()}>
                      {req.status === "PENDING" && (
                        <>
                          <button className="btn primary" style={{ fontSize: 12 }} disabled={!!actionLoading} onClick={() => handleAccept(req)}>{actionLoading === req.id ? "Accepting…" : "Accept"}</button>
                          <button className="btn" disabled={!!actionLoading} onClick={() => handleRejectOpen(req)}>Reject</button>
                        </>
                      )}
                      {req.status === "IN_PROGRESS" && (
                        <button className="btn primary" style={{ fontSize: 12 }} disabled={!!actionLoading} onClick={() => handleCloseOpen(req)}>{actionLoading === req.id ? "Closing…" : "Close"}</button>
                      )}
                    </div>
                  </div>
                  {req.rejectionReason && <div style={{ marginTop: 8, padding: 8, borderRadius: 6, backgroundColor: "var(--bad-soft)", fontSize: 12 }}>Rejection: {req.rejectionReason}</div>}
                  {req.resolutionNote && <div style={{ marginTop: 8, padding: 8, borderRadius: 6, backgroundColor: "var(--good-soft)", fontSize: 12 }}>Resolution: {req.resolutionNote}</div>}
                </div>
              ))}
            </>
          )}
        </div>

        {/* RIGHT: Your Agent Journey – Accept/Reject, Buyer details, Property details, Actions, Session History */}
        <div className="card" style={{ overflowY: "auto", padding: 14 }}>
          <div className="title" style={{ fontSize: 14, marginBottom: 10 }}>Your Agent Journey</div>
          {!selectedRequest ? (
            <p className="small" style={{ opacity: 0.8 }}>Select a request from the list to view full details, timestamps, and actions.</p>
          ) : (
            <>
              {/* Accept / Reject – if rejected, mandatory reason */}
              <section style={{ marginBottom: 16 }}>
                <button
                  type="button"
                  className="btn"
                  style={{ width: "100%", justifyContent: "space-between", marginBottom: 8, fontSize: 12 }}
                  onClick={() => setJourneySection(journeySection === "accept" ? null : "accept")}
                >
                  <span>Accept / Reject</span>
                  <span>{journeySection === "accept" ? "−" : "+"}</span>
                </button>
                {journeySection === "accept" && (
                  <div style={{ padding: "8px 0", borderLeft: "2px solid var(--stroke)", paddingLeft: 10 }}>
                    <p className="small" style={{ marginBottom: 8 }}>If rejected, a mandatory reason is required.</p>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {selectedRequest.status === "PENDING" && (
                        <>
                          <button className="btn primary" style={{ fontSize: 12 }} disabled={!!actionLoading} onClick={() => handleAccept(selectedRequest)}>
                            {actionLoading === selectedRequest.id ? "Accepting…" : "Accept"}
                          </button>
                          <button className="btn" disabled={!!actionLoading} onClick={() => handleRejectOpen(selectedRequest)}>Reject</button>
                        </>
                      )}
                      {selectedRequest.status === "IN_PROGRESS" && (
                        <button className="btn primary" style={{ fontSize: 12 }} disabled={!!actionLoading} onClick={() => handleCloseOpen(selectedRequest)}>
                          {actionLoading === selectedRequest.id ? "Closing…" : "Close request"}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </section>

              {/* Buyer details */}
              <section style={{ marginBottom: 16 }}>
                <button
                  type="button"
                  className="btn"
                  style={{ width: "100%", justifyContent: "space-between", marginBottom: 8, fontSize: 12 }}
                  onClick={() => setJourneySection(journeySection === "buyer" ? null : "buyer")}
                >
                  <span>Buyer details</span>
                  <span>{journeySection === "buyer" ? "−" : "+"}</span>
                </button>
                {journeySection === "buyer" && (
                  <dl style={{ margin: 0, fontSize: 13, paddingLeft: 10, borderLeft: "2px solid var(--stroke)" }}>
                    <dt className="small" style={{ fontWeight: 600, marginTop: 8, color: "var(--muted)" }}>What user wants</dt>
                    <dd style={{ margin: "2px 0 0" }}>{selectedRequest.userDetails?.whatUserWants || "—"}</dd>
                    <dt className="small" style={{ fontWeight: 600, marginTop: 8, color: "var(--muted)" }}>Problem / description</dt>
                    <dd style={{ margin: "2px 0 0" }}>{selectedRequest.userDetails?.problemDescription || "—"}</dd>
                    <dt className="small" style={{ fontWeight: 600, marginTop: 8, color: "var(--muted)" }}>Priority / category</dt>
                    <dd style={{ margin: "2px 0 0" }}>{selectedRequest.userDetails?.priority || "—"} / {selectedRequest.userDetails?.category || "—"}</dd>
                  </dl>
                )}
              </section>

              {/* Property details */}
              <section style={{ marginBottom: 16 }}>
                <button
                  type="button"
                  className="btn"
                  style={{ width: "100%", justifyContent: "space-between", marginBottom: 8, fontSize: 12 }}
                  onClick={() => setJourneySection(journeySection === "property" ? null : "property")}
                >
                  <span>Property details</span>
                  <span>{journeySection === "property" ? "−" : "+"}</span>
                </button>
                {journeySection === "property" && (
                  <div style={{ paddingLeft: 10, borderLeft: "2px solid var(--stroke)", fontSize: 12 }}>
                    {selectedRequest.userDetails?.payload ? (
                      <pre style={{ margin: 0, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                        {JSON.stringify(selectedRequest.userDetails.payload, null, 2)}
                      </pre>
                    ) : (
                      <span className="small" style={{ color: "var(--muted)" }}>No property payload in this request.</span>
                    )}
                  </div>
                )}
              </section>

              {/* Actions */}
              <section style={{ marginBottom: 16 }}>
                <button
                  type="button"
                  className="btn"
                  style={{ width: "100%", justifyContent: "space-between", marginBottom: 8, fontSize: 12 }}
                  onClick={() => setJourneySection(journeySection === "actions" ? null : "actions")}
                >
                  <span>Actions</span>
                  <span>{journeySection === "actions" ? "−" : "+"}</span>
                </button>
                {journeySection === "actions" && (
                  <div style={{ paddingLeft: 10, borderLeft: "2px solid var(--stroke)" }}>
                    <p className="small" style={{ marginBottom: 8 }}>Update action status, add notes, or close with resolution.</p>
                    {selectedRequest.status === "IN_PROGRESS" && (
                      <button className="btn primary" style={{ fontSize: 12 }} disabled={!!actionLoading} onClick={() => handleCloseOpen(selectedRequest)}>
                        {actionLoading === selectedRequest.id ? "Closing…" : "Close request"}
                      </button>
                    )}
                  </div>
                )}
              </section>

              {/* Session History */}
              <section style={{ marginBottom: 0 }}>
                <button
                  type="button"
                  className="btn"
                  style={{ width: "100%", justifyContent: "space-between", marginBottom: 8, fontSize: 12 }}
                  onClick={() => setJourneySection(journeySection === "history" ? null : "history")}
                >
                  <span>Session History</span>
                  <span>{journeySection === "history" ? "−" : "+"}</span>
                </button>
                {journeySection === "history" && (
                  <div style={{ paddingLeft: 10, borderLeft: "2px solid var(--stroke)", fontSize: 12 }}>
                    <div className="small" style={{ marginBottom: 6 }}>
                      Request: {selectedRequest.createdAt ? new Date(selectedRequest.createdAt).toLocaleString() : "—"}
                    </div>
                    {selectedRequest.acceptedAt && (
                      <div className="small" style={{ marginBottom: 6 }}>Accepted: {new Date(selectedRequest.acceptedAt).toLocaleString()}</div>
                    )}
                    {selectedRequest.rejectedAt && (
                      <div className="small" style={{ marginBottom: 6 }}>Rejected: {new Date(selectedRequest.rejectedAt).toLocaleString()}</div>
                    )}
                    {selectedRequest.closedAt && (
                      <div className="small" style={{ marginBottom: 6 }}>Closed: {new Date(selectedRequest.closedAt).toLocaleString()}</div>
                    )}
                    {selectedRequest.rejectionReason && (
                      <div style={{ marginTop: 8, padding: 8, borderRadius: 6, backgroundColor: "var(--bad-soft)", fontSize: 12 }}>
                        Rejection: {selectedRequest.rejectionReason}
                      </div>
                    )}
                    {selectedRequest.resolutionNote && (
                      <div style={{ marginTop: 8, padding: 8, borderRadius: 6, backgroundColor: "var(--good-soft)", fontSize: 12 }}>
                        Resolution: {selectedRequest.resolutionNote}
                      </div>
                    )}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>

      {/* Video call modal – agent ↔ buyer */}
      {showVideoCall && selectedRequest && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1001 }} onClick={() => setShowVideoCall(false)}>
          <div style={{ background: "var(--card)", borderRadius: 18, padding: 20, maxWidth: 900, width: "95%", maxHeight: "90vh", overflow: "auto", boxShadow: "0 4px 24px rgba(0,0,0,0.2)" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <span className="title">Video call — Request</span>
              <button type="button" className="btn" onClick={() => setShowVideoCall(false)}>Close</button>
            </div>
            <VideoCall
              userName={keycloak.tokenParsed?.name || keycloak.tokenParsed?.preferred_username || "Agent"}
              roomName={`request-${selectedRequest.id}`}
            />
          </div>
        </div>
      )}

      {/* Reject modal – mandatory reason */}
      {rejectModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }} onClick={() => setRejectModal(null)}>
          <div className="card" style={{ padding: 24, maxWidth: 480, width: "100%", boxShadow: "0 4px 20px rgba(0,0,0,0.15)" }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: "0 0 16px" }}>Reject request</h3>
            <p className="small" style={{ margin: "0 0 12px" }}>You must provide a reason (visible to admin and optionally to the user).</p>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason for rejection…"
              rows={4}
              className="input"
              style={{ marginBottom: 16 }}
            />
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button className="btn" onClick={() => { setRejectModal(null); setRejectReason(""); }}>Cancel</button>
              <button className="btn primary" onClick={handleRejectSubmit} disabled={!rejectReason.trim()}>Reject</button>
            </div>
          </div>
        </div>
      )}

      {/* Close modal – resolution note */}
      {closeModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 }} onClick={() => setCloseModal(null)}>
          <div className="card" style={{ padding: 24, maxWidth: 480, width: "100%", boxShadow: "0 4px 20px rgba(0,0,0,0.15)" }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: "0 0 16px" }}>Close request</h3>
            <p className="small" style={{ margin: "0 0 12px" }}>Add a summary or resolution note (optional but recommended).</p>
            <textarea
              value={closeNote}
              onChange={(e) => setCloseNote(e.target.value)}
              placeholder="Summary / resolution note…"
              rows={4}
              className="input"
              style={{ marginBottom: 16 }}
            />
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button className="btn" onClick={() => { setCloseModal(null); setCloseNote(""); }}>Cancel</button>
              <button className="btn primary" onClick={handleCloseSubmit}>Close request</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
