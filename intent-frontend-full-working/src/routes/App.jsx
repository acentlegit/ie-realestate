import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Login from "../screens/Login";
import Dashboard from "../screens/Dashboard";
import Intent from "../screens/Intent";
import IntentLivingSpace from "../screens/IntentLivingSpace";
import RoleLayoutView from "../roles/RoleLayoutView";
import VideoJoinPage from "../screens/VideoJoinPage";
import { isAuthenticated, getRole } from "../auth/keycloakAuth";

function PrivateRoute({ children }) {
  return isAuthenticated() ? children : <Navigate to="/" />;
}

/** After login: buyer → Intent (Living Space); seller/agent/lender/inspector/admin → Dashboard. */
function AuthRedirect() {
  const role = getRole();
  if (role === "buyer") {
    return <Navigate to="/intent" replace />;
  }
  return <Navigate to="/dashboard" replace />;
}

/** Buyer sees Intent (Living Space); agent/seller/lender/inspector/admin see dashboard. */
function IntentRoute({ children }) {
  const role = getRole();
  if (role === "seller" || role === "property_owner" || role === "agent" || role === "lender" || role === "inspector" || role === "legal" || role === "admin" || role === "superuser") {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <Routes>
        {/* Login: agent/admin → dashboard, others → intent */}
        <Route
          path="/"
          element={isAuthenticated() ? <AuthRedirect /> : <Login />}
        />
        {/* Public: 3rd person joins video call via link from buyer/agent (no login) */}
        <Route path="/video-join" element={<VideoJoinPage />} />
        {/* Dashboard: buyer never sees it — redirect to /intent; other roles see role dashboard */}
        <Route
          path="/dashboard"
          element={
            <PrivateRoute>
              {getRole() === "buyer" ? <Navigate to="/intent" replace /> : <Dashboard />}
            </PrivateRoute>
          }
        />
        {/* Intent = Living Space UI only (header + Sessions + Main + Journey), no Dashboard/Intent/My History sidebar */}
        <Route
          path="/intent"
          element={
            <PrivateRoute>
              <IntentRoute>
                <Intent />
              </IntentRoute>
            </PrivateRoute>
          }
        />
        <Route
          path="/living-space"
          element={
            <PrivateRoute>
              <IntentRoute>
                <IntentLivingSpace />
              </IntentRoute>
            </PrivateRoute>
          }
        />
        {/* 3-column role layouts (same spec as RSRM) – integrated in one app */}
        <Route
          path="/role-layouts"
          element={
            <PrivateRoute>
              <RoleLayoutView showRoleSwitcher={true} />
            </PrivateRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
