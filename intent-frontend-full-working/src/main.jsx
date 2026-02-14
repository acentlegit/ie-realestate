import React from "react";
import ReactDOM from "react-dom/client";
import App from "./routes/App";
import { initKeycloak } from "./auth/keycloakAuth";
// Living Space UI - Private Banking theme (light, premium)
import "./styles/living-space.css";

console.log("Starting Keycloak initialization...");

initKeycloak()
  .then((authenticated) => {
    console.log("Auth initialized, authenticated:", authenticated);
    // Always render app (mock auth always returns true, Keycloak handles redirects)
    // StrictMode off to avoid video double-mount → leave-reconnect loops
    ReactDOM.createRoot(document.getElementById("root")).render(<App />);
  })
  .catch((error) => {
    console.error("Auth initialization error:", error);
    // Even on error, try to render with mock auth
    console.warn("Rendering app anyway - may use mock auth");
    // StrictMode off to avoid video double-mount → leave-reconnect loops
    ReactDOM.createRoot(document.getElementById("root")).render(<App />);
  });
