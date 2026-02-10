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
import "../styles/living-space.css";

function LeftPanelContent({ roleId }) {
  const spec = ROLE_SPECS[roleId];
  const [activeItem, setActiveItem] = useState(spec?.leftItems?.[0] ?? "");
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
            onClick={() => setActiveItem(item)}
            className="roomItem"
            style={{
              background: activeItem === item ? "var(--cool-soft)" : "var(--card)",
              borderColor: activeItem === item ? "var(--cool)" : "var(--stroke)",
            }}
          >
            {item}
          </button>
        ))}
      </div>
    </>
  );
}

function MiddlePanelContent({ roleId, onOpenIntent }) {
  const spec = ROLE_SPECS[roleId];
  if (!spec) return null;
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

function RightPanelContent({ roleId }) {
  const spec = ROLE_SPECS[roleId];
  if (!spec) return null;
  return (
    <>
      <div className="title" style={{ fontSize: 14, marginBottom: 12 }}>{spec.rightTitle}</div>
      <ol style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 8 }}>
        {spec.rightSteps.map((step, i) => (
          <li
            key={step}
            className="card"
            style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", fontSize: 12 }}
          >
            <span className="pill" style={{ minWidth: 24, height: 24, justifyContent: "center", fontWeight: 700 }}>
              {i + 1}
            </span>
            <span>{step}</span>
            <span style={{ marginLeft: "auto", opacity: 0.6 }}>→</span>
          </li>
        ))}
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
      leftPanel={<LeftPanelContent roleId={effectiveRoleId} />}
      middlePanel={<MiddlePanelContent roleId={effectiveRoleId} onOpenIntent={effectiveRoleId === "buyer" ? handleOpenIntent : null} />}
      rightPanel={<RightPanelContent roleId={effectiveRoleId} />}
    />
  );
}

export { ROLE_SPECS, ROLE_IDS, AUTH_ROLE_TO_SPEC_ID };
