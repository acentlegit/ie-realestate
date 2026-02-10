/**
 * Real Estate Intent AI Platform – Role Matrix (RSRM)
 *
 * Single source of truth for role-based visibility and permissions.
 * Aligned with: RSRM/12_STEP_FLOW_AND_ROLE_MATRIX.md
 *
 * Keycloak realm roles: buyer, seller, property_owner, agent, admin, superuser
 */

/** Normalized role keys used in app (matches getRole() from keycloakAuth) */
export const ROLES = {
  BUYER: "buyer",
  SELLER: "seller",
  PROPERTY_OWNER: "property_owner",
  AGENT: "agent",
  LENDER: "lender",
  ADMIN: "admin",
  SUPERUSER: "superuser",
};

/** 12-step flow (Long & Foster style) – for UI labels / progress */
export const FLOW_STEPS = [
  { phase: "PREPARE", step: 1, name: "Agent Consult", key: "agent_consult" },
  { phase: "PREPARE", step: 2, name: "Mortgage Consult", key: "mortgage_consult" },
  { phase: "SEARCH & NEGOTIATE", step: 3, name: "Property Search", key: "property_search" },
  { phase: "SEARCH & NEGOTIATE", step: 4, name: "Offer", key: "offer" },
  { phase: "SEARCH & NEGOTIATE", step: 5, name: "Finalize Agreement", key: "finalize_agreement" },
  { phase: "DUE DILIGENCE", step: 6, name: "Mortgage Processing", key: "mortgage_processing" },
  { phase: "DUE DILIGENCE", step: 7, name: "Inspection", key: "inspection" },
  { phase: "DUE DILIGENCE", step: 8, name: "Homeowners Insurance", key: "insurance" },
  { phase: "DUE DILIGENCE", step: 9, name: "Get Appraisal", key: "appraisal" },
  { phase: "DUE DILIGENCE", step: 10, name: "Title", key: "title" },
  { phase: "SETTLE", step: 11, name: "Settlement", key: "settlement" },
  { phase: "MOVE", step: 12, name: "Move", key: "move" },
];

/**
 * Role matrix: canView (UI visibility), canDo (actions), cannot (restrictions).
 * Keys are lowercase feature/action identifiers for programmatic use.
 */
export const ROLE_MATRIX = {
  [ROLES.BUYER]: {
    purpose: "Purchase property",
    canView: [
      "own_intents",
      "recommendations",
      "compliance_status",
      "agent_lender_assigned",
      "action_timeline",
      "uploaded_docs_own",
      "my_history",
      "my_evidence",
    ],
    canDo: [
      "start_intent",
      "schedule_visit",
      "chat_with_agent",
      "upload_documents",
      "accept_reject_recommendations",
    ],
    cannot: ["seller_buyer_financial_details", "other_buyers_data", "admin_controls"],
  },
  [ROLES.SELLER]: {
    purpose: "Sell or list property",
    canView: [
      "own_listed_properties",
      "buyer_requests_for_property",
      "agent_handling_listing",
      "offer_details",
      "compliance_status_property",
      "uploaded_property_documents",
      "inspection_appraisal_updates",
      "my_properties",
      "history",
      "evidence",
    ],
    canDo: [
      "list_update_property",
      "upload_legal_docs",
      "accept_reject_offers",
      "chat_with_agent_buyer",
      "approve_inspection_visit_schedules",
      "close_deal_after_settlement",
    ],
    cannot: ["buyer_financial_details", "bank_loan_info", "platform_workflows", "other_sellers_properties"],
  },
  [ROLES.PROPERTY_OWNER]: {
    purpose: "Sell or list property",
    canView: [
      "own_listed_properties",
      "buyer_requests_for_property",
      "agent_handling_listing",
      "offer_details",
      "compliance_status_property",
      "uploaded_property_documents",
      "inspection_appraisal_updates",
      "my_properties",
      "history",
      "evidence",
    ],
    canDo: [
      "list_update_property",
      "upload_legal_docs",
      "accept_reject_offers",
      "chat_with_agent_buyer",
      "approve_inspection_visit_schedules",
      "close_deal_after_settlement",
    ],
    cannot: ["buyer_financial_details", "bank_loan_info", "platform_workflows", "other_sellers_properties"],
  },
  [ROLES.AGENT]: {
    purpose: "Facilitate buyer–seller interaction",
    canView: [
      "assigned_buyer_requests",
      "buyer_intent_details",
      "property_details",
      "uploaded_documents_limited",
      "compliance_risk_summaries",
      "action_timeline",
      "assigned_intents",
      "actions",
      "history",
      "evidence",
    ],
    canDo: [
      "accept_reject_buyer_requests",
      "chat_with_buyer_seller",
      "propose_schedules",
      "update_action_status",
      "add_notes_summaries",
      "close_requests_with_resolution",
    ],
    cannot: ["accept_same_request_as_another_agent", "modify_compliance_risk_engines", "platform_analytics", "admin_controls"],
  },
  [ROLES.LENDER]: {
    purpose: "Loan & financial approval",
    canView: [
      "assigned_buyer_loan_requests",
      "property_buyer_summary",
      "uploaded_financial_docs",
      "inspection_appraisal_status",
    ],
    canDo: [
      "accept_reject_loan_request",
      "pre_approval",
      "request_additional_documents",
      "update_loan_status",
      "upload_appraisal_report",
      "confirm_loan_approval_rejection",
    ],
    cannot: ["seller_private_chats", "modify_property_details", "admin_dashboards"],
  },
  [ROLES.ADMIN]: {
    purpose: "Manage a company (Brokerage / Bank / Builder)",
    canView: [
      "all_users_under_org",
      "all_intents_sessions_org",
      "agent_performance",
      "action_timelines",
      "evidence_logs",
      "all_intents",
      "compliance",
      "policies",
      "evidence",
      "system",
    ],
    canDo: [
      "create_users",
      "assign_roles",
      "monitor_sla",
      "view_rejection_reasons",
      "suspend_users",
      "export_reports",
    ],
    cannot: ["modify_system_rules", "access_other_organizations"],
  },
  [ROLES.SUPERUSER]: {
    purpose: "Full system control",
    canView: [
      "all_organizations",
      "all_users",
      "all_intents_actions_evidence",
      "system_health_logs",
      "compliance_audit_trails",
      "all_intents",
      "compliance",
      "policies",
      "evidence",
      "system",
    ],
    canDo: [
      "create_manage_organizations",
      "assign_admin_roles",
      "configure_engines",
      "define_workflows",
      "override_decisions",
      "full_audit_compliance_access",
    ],
    cannot: [],
  },
};

/** Nav items keyed by feature – which roles can see this nav item */
const NAV_VISIBILITY = {
  dashboard: [ROLES.BUYER, ROLES.SELLER, ROLES.PROPERTY_OWNER, ROLES.AGENT, ROLES.ADMIN, ROLES.SUPERUSER],
  intent: [ROLES.BUYER, ROLES.SELLER, ROLES.PROPERTY_OWNER, ROLES.AGENT, ROLES.ADMIN, ROLES.SUPERUSER],
  my_history: [ROLES.BUYER],
  my_evidence: [ROLES.BUYER],
  my_properties: [ROLES.SELLER, ROLES.PROPERTY_OWNER],
  history: [ROLES.SELLER, ROLES.PROPERTY_OWNER, ROLES.AGENT],
  evidence: [ROLES.SELLER, ROLES.PROPERTY_OWNER, ROLES.AGENT, ROLES.ADMIN, ROLES.SUPERUSER],
  assigned_intents: [ROLES.AGENT],
  actions: [ROLES.AGENT],
  all_intents: [ROLES.ADMIN, ROLES.SUPERUSER],
  compliance: [ROLES.ADMIN, ROLES.SUPERUSER],
  policies: [ROLES.ADMIN, ROLES.SUPERUSER],
  system: [ROLES.ADMIN, ROLES.SUPERUSER],
};

/**
 * Get role config for a role (purpose, canView, canDo, cannot).
 * Treats property_owner like seller.
 */
export function getRoleConfig(role) {
  const normalized = normalizeRole(role);
  return ROLE_MATRIX[normalized] || null;
}

function normalizeRole(role) {
  if (!role) return null;
  const r = role.toLowerCase();
  if (r === "property_owner" || r === "propertyowner") return ROLES.PROPERTY_OWNER;
  if (ROLE_MATRIX[r]) return r;
  return null;
}

/**
 * Check if role can view a feature (UI visibility).
 * @param {string} role - Current role from getRole()
 * @param {string} feature - e.g. 'own_listed_properties', 'my_history', 'evidence'
 */
export function canView(role, feature) {
  const config = getRoleConfig(role);
  if (!config) return false;
  return config.canView.includes(feature);
}

/**
 * Check if role can do an action.
 * @param {string} role - Current role from getRole()
 * @param {string} action - e.g. 'list_update_property', 'accept_reject_offers'
 */
export function canDo(role, action) {
  const config = getRoleConfig(role);
  if (!config) return false;
  return config.canDo.includes(action);
}

/**
 * Check if role is restricted from a feature (cannot).
 */
export function cannot(role, feature) {
  const config = getRoleConfig(role);
  if (!config) return true;
  return config.cannot.includes(feature);
}

/**
 * Check if role can see a nav item by key (dashboard, intent, my_history, etc.).
 */
export function canSeeNav(role, navKey) {
  const normalized = normalizeRole(role);
  if (!normalized) return false;
  const allowed = NAV_VISIBILITY[navKey];
  return Array.isArray(allowed) && allowed.includes(normalized);
}

/**
 * Get all nav keys the role can see (for building nav list from matrix).
 */
export function getVisibleNavKeys(role) {
  const normalized = normalizeRole(role);
  if (!normalized) return [];
  return Object.keys(NAV_VISIBILITY).filter((key) => NAV_VISIBILITY[key].includes(normalized));
}

export default {
  ROLES,
  FLOW_STEPS,
  ROLE_MATRIX,
  getRoleConfig,
  canView,
  canDo,
  cannot,
  canSeeNav,
  getVisibleNavKeys,
};
