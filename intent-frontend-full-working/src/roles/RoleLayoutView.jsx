/**
 * 3-column layout for every role – same structure, content changes per role.
 * Global rule: Left (Context) | Middle (Work Area) | Right (Journey).
 * Used as the only Dashboard view; role comes from auth (no extra link).
 */

import React, { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { ThreeColumnLayout } from "../layouts/ThreeColumnLayout";
import { ROLE_SPECS, ROLE_IDS, AUTH_ROLE_TO_SPEC_ID } from "./roleLayoutSpec";
import { logout } from "../auth/keycloakAuth";
import Agent from "../screens/Agent";
import Seller from "../screens/Seller";
import Lender from "../screens/Lender";
import Title from "../screens/Title";
import Admin from "../screens/Admin";
import "../styles/living-space.css";

function LeftPanelContent({ roleId, activeItem, onActiveItemChange }) {
  const spec = ROLE_SPECS[roleId];
  const current = activeItem ?? spec?.leftItems?.[0] ?? "";
  if (!spec) return null;
  return (
    <>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <span className="title" style={{ fontSize: 14 }}>{spec.leftTitle}</span>
        <span className="pill" style={{ fontSize: 10 }}>{spec.label}</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {spec.leftItems.map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => onActiveItemChange?.(item)}
            className="roomItem"
            style={{
              background: current === item ? "var(--cool-soft)" : "var(--card)",
              borderColor: current === item ? "var(--cool)" : "var(--stroke)",
            }}
          >
            {item}
          </button>
        ))}
      </div>
    </>
  );
}

function MiddlePanelContent({ roleId, onOpenIntent, agentFilterBy, onAgentSelectRequest }) {
  const spec = ROLE_SPECS[roleId];
  if (!spec) return null;
  // Real-time, action-driven dashboards (same session, same events)
  if (roleId === "agent") return <Agent filterBy={agentFilterBy} onSelectRequest={onAgentSelectRequest} />;
  if (roleId === "seller") return <Seller />;
  if (roleId === "lender") return <Lender />;
  if (roleId === "inspector") return <Title />;
  if (roleId === "company_admin" || roleId === "super_admin") return <Admin />;
  // Buyer: static middle with Open Living Space
  return (
    <>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderBottom: "1px solid var(--stroke)", paddingBottom: 12, marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700 }}>{spec.middleTitle}</h2>
          {spec.middleSubtitle && (
            <p className="small" style={{ margin: "4px 0 0", opacity: 0.8 }}>{spec.middleSubtitle}</p>
          )}
        </div>
        <span className="pill">Session: {spec.label}</span>
      </div>
      {roleId === "buyer" && onOpenIntent && (
        <div style={{ marginBottom: 16 }}>
          <button type="button" className="btn primary" onClick={onOpenIntent} style={{ width: "100%" }}>
            Open Living Space (Intent)
          </button>
        </div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {spec.middleItems.map((item, i) => (
          <div
            key={`${item}-${i}`}
            className="card"
            style={{ padding: "10px 12px", fontSize: 13 }}
          >
            {item}
          </div>
        ))}
      </div>
      <div style={{ marginTop: 16, paddingTop: 12, borderTop: "1px solid var(--stroke)" }}>
        <input
          type="text"
          placeholder={roleId === "buyer" ? "e.g. Buy apartment in Hyderabad for 1.5 crores" : "Type a message..."}
          className="input"
          style={{ fontSize: 13 }}
          readOnly
          aria-label="Chat input"
        />
        <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
          <button type="button" className="btn">Send</button>
          {roleId === "buyer" && (
            <button type="button" className="btn primary">Start Video Call</button>
          )}
        </div>
      </div>
    </>
  );
}

function RightPanelContent({ roleId, agentSelectedRequest }) {
  const spec = ROLE_SPECS[roleId];
  if (!spec) return null;
  // Agent Journey: highlight step based on selected request status (steps: Request received, Accepted/Rejected, Site visit, Offer negotiation, Closed)
  const agentStepIndex = roleId === "agent" && agentSelectedRequest
    ? (agentSelectedRequest.status === "PENDING" ? 0 : agentSelectedRequest.status === "REJECTED" ? 1 : agentSelectedRequest.status === "IN_PROGRESS" ? 2 : agentSelectedRequest.status === "CLOSED" ? 4 : 2)
    : -1;
  return (
    <>
      <div className="title" style={{ fontSize: 14, marginBottom: 12 }}>{spec.rightTitle}</div>
      <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
        {spec.rightSteps.map((step, i) => {
          const isActive = roleId === "agent" && agentStepIndex === i;
          const isDone = roleId === "agent" && agentStepIndex >= 0 && i < agentStepIndex;
          return (
            <li
              key={step}
              className="card"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 12px",
                fontSize: 12,
                borderLeft: isActive ? "3px solid var(--cool)" : "3px solid transparent",
                background: isActive ? "var(--cool-soft)" : isDone ? "var(--good-soft)" : "var(--card)",
              }}
            >
              <span
                className="pill"
                style={{
                  minWidth: 26,
                  height: 26,
                  justifyContent: "center",
                  fontWeight: 700,
                  background: isActive ? "var(--cool)" : isDone ? "var(--good)" : "var(--neutral-soft)",
                  color: isActive || isDone ? "#fff" : "var(--text)",
                }}
              >
                {isDone ? "✓" : i + 1}
              </span>
              <span style={{ flex: 1, fontWeight: isActive ? 600 : 400 }}>{step}</span>
              {!isDone && <span style={{ opacity: 0.5 }}>→</span>}
            </li>
          );
        })}
      </ol>
    </>
  );
}

/**
 * @param {string} [authRole] - Keycloak realm role (buyer, agent, seller, admin, superuser, lender, inspector). Property owner = seller.
 * @param {boolean} [showRoleSwitcher] - If true, show role dropdown (e.g. /role-layouts). If false, role = authRole only (Dashboard).
 */
export default function RoleLayoutView({ authRole, initialRoleId, showRoleSwitcher = false }) {
  const navigate = useNavigate();
  const resolvedSpecId = useMemo(() => {
    if (showRoleSwitcher && initialRoleId) return initialRoleId;
    const specId = authRole && AUTH_ROLE_TO_SPEC_ID[authRole];
    return specId || AUTH_ROLE_TO_SPEC_ID.buyer || "buyer";
  }, [authRole, initialRoleId, showRoleSwitcher]);
  const [roleId, setRoleId] = useState(resolvedSpecId);
  const [leftActiveItem, setLeftActiveItem] = useState(null);
  const [agentSelectedRequest, setAgentSelectedRequest] = useState(null);

  const effectiveRoleId = showRoleSwitcher ? roleId : resolvedSpecId;
  const spec = ROLE_SPECS[effectiveRoleId];
  if (!spec) {
    return (
      <div style={{ padding: 40, textAlign: "center", color: "var(--muted)" }}>
        No dashboard for role: {authRole ?? "none"}. Assign a realm role (buyer, agent, seller, admin, superuser, lender, inspector).
      </div>
    );
  }

  const handleLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  const handleOpenIntent = () => navigate("/intent");

  return (
    <ThreeColumnLayout
      title="Intent AI Platform – Real Estate"
      subtitle="Living Space UI • All Engines Connected • Same layout, content per role"
      headerActions={
        <>
          {showRoleSwitcher && (
            <select
              value={roleId}
              onChange={(e) => setRoleId(e.target.value)}
              className="input"
              style={{ width: "auto", minWidth: 160, fontSize: 12 }}
              aria-label="Select role"
            >
              {ROLE_IDS.map((id) => (
                <option key={id} value={id}>{ROLE_SPECS[id].label}</option>
              ))}
            </select>
          )}
          {showRoleSwitcher && (
            <button type="button" className="btn" onClick={() => navigate("/dashboard")}>
              Back to Dashboard
            </button>
          )}
          <button type="button" className="btn" onClick={() => window.location.reload()}>Refresh</button>
          <span className="pill" style={{ background: "var(--good-soft)", color: "var(--good)" }}>Status: Active</span>
          <button type="button" className="btn" onClick={handleLogout}>Logout</button>
        </>
      }
      leftPanel={
        <LeftPanelContent
          roleId={effectiveRoleId}
          activeItem={leftActiveItem}
          onActiveItemChange={setLeftActiveItem}
        />
      }
      middlePanel={
        <MiddlePanelContent
          roleId={effectiveRoleId}
          onOpenIntent={effectiveRoleId === "buyer" ? handleOpenIntent : null}
          agentFilterBy={effectiveRoleId === "agent" ? (leftActiveItem ?? spec?.leftItems?.[0]) : null}
          onAgentSelectRequest={effectiveRoleId === "agent" ? setAgentSelectedRequest : null}
        />
      }
      rightPanel={<RightPanelContent roleId={effectiveRoleId} agentSelectedRequest={effectiveRoleId === "agent" ? agentSelectedRequest : null} />}
    />
  );
}

export { ROLE_SPECS, ROLE_IDS, AUTH_ROLE_TO_SPEC_ID };
