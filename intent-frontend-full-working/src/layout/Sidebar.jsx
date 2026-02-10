import { useNavigate, useLocation } from "react-router-dom";
import { getRole, logout } from "../auth/keycloakAuth";

/**
 * LEFT NAVIGATION — Same layout for all roles (buyer/agent style only).
 * Dashboard, Intent, My History, My Evidence for everyone.
 */
export default function Sidebar() {
  const role = getRole();
  const navigate = useNavigate();
  const location = useLocation();

  const isActive = (path) => location.pathname === path;

  const navItemStyle = (active) => ({
    padding: "12px 20px",
    cursor: "pointer",
    backgroundColor: active ? "#F1F3F5" : "transparent",
    borderLeft: active ? "3px solid #111827" : "3px solid transparent",
    fontWeight: active ? 600 : 400,
    color: active ? "#111827" : "#4B5563",
    fontSize: 14,
  });

  return (
    <div
      style={{
        width: 240,
        background: "#FAFBFC",
        borderRight: "1px solid #E5E7EB",
        padding: 0,
        height: "100vh",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* UIP Logo */}
      <div
        style={{
          padding: "20px",
          borderBottom: "1px solid #E5E7EB",
          display: "flex",
          alignItems: "center",
          gap: 10,
        }}
      >
        <div
          style={{
            fontSize: 24,
            fontWeight: 700,
            color: "#111827",
            letterSpacing: -0.5,
          }}
        >
          UIP
        </div>
      </div>

      {/* Same nav for all roles: buyer/agent layout only */}
      <nav style={{ flex: 1, padding: "16px 0" }}>
        <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
          <li
            style={navItemStyle(isActive("/dashboard"))}
            onClick={() => navigate("/dashboard")}
          >
            📊 Dashboard
          </li>
          <li
            style={navItemStyle(isActive("/intent"))}
            onClick={() => navigate("/intent")}
          >
            🧭 Intent
          </li>
          <li
            style={{
              ...navItemStyle(isActive("/history")),
              cursor: "not-allowed",
              opacity: 0.5,
            }}
          >
            🕘 My History
          </li>
          <li
            style={{
              ...navItemStyle(isActive("/evidence")),
              cursor: "not-allowed",
              opacity: 0.5,
            }}
          >
            🔗 My Evidence
          </li>
        </ul>
      </nav>

      {/* Logout + Role (bottom) */}
      <div
        style={{
          padding: "16px 20px",
          borderTop: "1px solid #E5E7EB",
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <button
          type="button"
          onClick={() => {
            logout();
            navigate("/", { replace: true });
          }}
          style={{
            width: "100%",
            padding: "10px 16px",
            backgroundColor: "#111827",
            color: "#FFFFFF",
            border: "none",
            borderRadius: 6,
            fontSize: 14,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Logout
        </button>
        <div style={{ fontSize: 12, color: "#6B7280" }}>
          Role: <strong style={{ color: "#111827" }}>{role?.toUpperCase() || "USER"}</strong>
        </div>
      </div>
    </div>
  );
}

