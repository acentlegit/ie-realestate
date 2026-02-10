import { logout, getRole } from "../auth/keycloakAuth";
import { useNavigate } from "react-router-dom";
import keycloak from "../auth/keycloakAuth";

/**
 * TOP BAR (Global - Dark Mode)
 * 
 * Purpose: Expression, not navigation
 * Components: User Avatar only (right side)
 * Intent input is in Intent screen, not here
 */
export default function Topbar() {
  const navigate = useNavigate();
  const role = getRole();
  const tokenParsed = keycloak.tokenParsed;
  const userName = tokenParsed?.preferred_username || tokenParsed?.name || "User";

  return (
    <div
      style={{
        height: 50,
        borderBottom: "1px solid #E5E7EB",
        display: "flex",
        justifyContent: "flex-end",
        alignItems: "center",
        padding: "0 24px",
        background: "#FAFBFC",
      }}
    >
      {/* Right side - Logout button + User */}
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <button
          type="button"
          onClick={() => {
            logout();
            navigate("/", { replace: true });
          }}
          style={{
            padding: "8px 16px",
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
        <div
          style={{
            width: 32,
            height: 32,
            borderRadius: "50%",
            backgroundColor: "#6B7280",
            color: "#FFFFFF",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 14,
            fontWeight: 600,
          }}
          title={`${userName} (${role?.toUpperCase() || "USER"})`}
        >
          {userName.charAt(0).toUpperCase()}
        </div>
      </div>
    </div>
  );
}

