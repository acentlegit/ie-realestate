/**
 * Global 3-column layout – same structure for every role.
 * Left = Context / Sessions | Middle = Primary Work Area | Right = Journey / Actions
 * Matches UI_LAYOUTS_SPEC and Living Space UI.
 */

import React from "react";
import "../styles/living-space.css";

export function ThreeColumnLayout({
  title = "Intent AI Platform – Real Estate",
  subtitle = "Living Space UI • All Engines Connected • Email Automation",
  leftPanel,
  middlePanel,
  rightPanel,
  headerActions,
}) {
  return (
    <div className="container" style={{ maxWidth: "100%", padding: 12 }}>
      <div className="topbar">
        <div>
          <div className="h1">{title}</div>
          {subtitle && <div className="sub">{subtitle}</div>}
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
          {headerActions}
        </div>
      </div>

      <div
        className="grid"
        style={{ height: "calc(100vh - 140px)", maxHeight: 900 }}
      >
        <aside className="card" style={{ overflowY: "auto", overflowX: "hidden", padding: 12 }}>
          {leftPanel}
        </aside>
        <main className="card" style={{ overflowY: "auto", padding: 16 }}>
          {middlePanel}
        </main>
        <aside className="card" style={{ overflowY: "auto", padding: 12 }}>
          {rightPanel}
        </aside>
      </div>
    </div>
  );
}
