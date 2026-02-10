import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { isAuthenticated, login, getRole } from "../auth/keycloakAuth";

export default function Login() {
  const navigate = useNavigate();

  useEffect(() => {
    if (isAuthenticated()) {
      const role = getRole();
      if (role === "buyer") navigate("/intent", { replace: true });
      else navigate("/dashboard", { replace: true });
      return;
    }
    login();
    // Keycloak: login() redirects the page. Mock: re-navigate to "/" so AuthRedirect runs with correct role.
    navigate("/", { replace: true });
  }, [navigate]);

  return <p>Redirecting to login...</p>;
}

