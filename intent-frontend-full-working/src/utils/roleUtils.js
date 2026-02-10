/**
 * Role-Based Access Control Utilities
 * Uses Keycloak getRole() and RSRM role matrix (src/roleMatrix/roleMatrix.js) for permissions.
 */

import keycloak from "../auth/keycloakAuth";
import { getRole } from "../auth/keycloakAuth";
import { canView as roleMatrixCanView, canDo as roleMatrixCanDo, getRoleConfig } from "../roleMatrix/roleMatrix";

/**
 * Get user roles from Keycloak token (raw list; for legacy use).
 * Prefer getPrimaryRole() / getRole() for single-role checks.
 */
export function getUserRoles() {
  if (!keycloak?.tokenParsed) return [];
  const roles = [];
  if (keycloak.tokenParsed.realm_access?.roles) roles.push(...keycloak.tokenParsed.realm_access.roles);
  const clientId = keycloak.clientId;
  if (keycloak.tokenParsed.resource_access?.[clientId]?.roles) roles.push(...keycloak.tokenParsed.resource_access[clientId].roles);
  if (keycloak.tokenParsed.roles) roles.push(...keycloak.tokenParsed.roles);
  return [...new Set(roles)];
}

/**
 * Check if user has a specific role (matches getRole() result).
 */
export function hasRole(role) {
  return getRole() === role;
}

/**
 * Get user's primary role. Single source of truth: keycloakAuth.getRole().
 * Returns: buyer | seller | property_owner | agent | admin | superuser
 */
export function getPrimaryRole() {
  return getRole() || "buyer";
}

/**
 * Get available sessions based on user role (RSRM role matrix).
 */
export function getAvailableSessions() {
  const role = getPrimaryRole();
  const allSessions = [
    { key: "buyer", label: "Buyer", icon: "👤" },
    { key: "agent", label: "Agent", icon: "🏢" },
    { key: "lender", label: "Lender", icon: "💰" },
    { key: "property", label: "Property", icon: "🏠" },
    { key: "legal", label: "Legal", icon: "⚖️" },
  ];

  if (role === "admin" || role === "superuser") return allSessions;
  if (role === "agent") return allSessions.filter((s) => ["agent", "property", "legal"].includes(s.key));
  if (role === "seller" || role === "property_owner") return allSessions.filter((s) => ["property", "legal"].includes(s.key));
  if (role === "buyer") return allSessions.filter((s) => ["buyer", "property"].includes(s.key));

  return allSessions.filter((s) => s.key === "buyer");
}

/**
 * Check if user can access a specific session
 */
export function canAccessSession(sessionKey) {
  const availableSessions = getAvailableSessions();
  return availableSessions.some((s) => s.key === sessionKey);
}

/**
 * RSRM: Can current role view this feature? (delegates to roleMatrix)
 */
export function canView(feature) {
  return roleMatrixCanView(getRole(), feature);
}

/**
 * RSRM: Can current role do this action? (delegates to roleMatrix)
 */
export function canDo(action) {
  return roleMatrixCanDo(getRole(), action);
}

/**
 * RSRM: Get role config (purpose, canView, canDo, cannot) for current role
 */
export function getCurrentRoleConfig() {
  return getRoleConfig(getRole());
}
