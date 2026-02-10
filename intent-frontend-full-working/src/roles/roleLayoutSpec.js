/**
 * Role-by-role UI spec – same 3-column layout, content changes per role.
 * Global rule: Layout stays SAME (Left | Middle | Right), content is role-specific.
 * Keycloak roles: buyer, seller, agent, admin, superuser, lender, inspector.
 * property_owner deprecated (use seller); fallback mapping kept for old tokens.
 */

export const ROLE_IDS = [
  "buyer",
  "agent",
  "seller",
  "lender",
  "inspector",
  "company_admin",
  "super_admin",
];

/** Map Keycloak realm role → spec id for 3-column content */
export const AUTH_ROLE_TO_SPEC_ID = {
  buyer: "buyer",
  seller: "seller",
  property_owner: "seller", // deprecated; assign seller in Keycloak
  agent: "agent",
  lender: "lender",
  inspector: "inspector",
  legal: "inspector",
  admin: "company_admin",
  superuser: "super_admin",
  company_admin: "company_admin",
  super_admin: "super_admin",
};

export const ROLE_SPECS = {
  buyer: {
    id: "buyer",
    label: "Buyer",
    leftTitle: "Sessions",
    leftItems: [
      "Buyer (Active)",
      "Property",
      "History",
      "AI Concierge",
      "Intent summary",
      "Notes",
      "Hints",
      "Next suggested step",
    ],
    middleTitle: "Buyer Session",
    middleSubtitle: "Session: Buyer",
    middleItems: [
      "Selected Agent",
      "Financing option",
      "Down payment info",
      "AI Insights (Confidence %)",
      "Relevant Legal Checks",
      "Chat / Input box",
      "Send · Ask follow-up · Apply to search",
      "Start Video Call",
    ],
    rightTitle: "Your Buying Journey",
    rightSteps: [
      "Intent Identified",
      "Compliance Check",
      "AI Recommendation",
      "Final Decisions",
      "Actions",
      "Session History",
    ],
  },
  agent: {
    id: "agent",
    label: "Agent",
    leftTitle: "Agent Context",
    leftItems: [
      "Assigned Requests",
      "Pending Requests",
      "Active Buyers",
      "Completed Deals",
      "Availability Status (Online / Busy)",
      "Performance stats (optional)",
    ],
    middleTitle: "Agent Work Area",
    middleItems: [
      "Incoming request card: Buyer summary, Intent type, Budget / location",
      "Buttons: Accept · Reject (mandatory reason)",
      "If accepted: Buyer details, Property shortlist, Schedule visit",
      "Chat / call buyer",
      "Upload visit notes",
    ],
    rightTitle: "Agent Journey",
    rightSteps: [
      "Request received",
      "Accepted / Rejected",
      "Site visit scheduled",
      "Offer negotiation",
      "Closed / Dropped",
    ],
  },
  seller: {
    id: "seller",
    label: "Seller / Property Owner",
    leftTitle: "Seller Context",
    leftItems: [
      "My Properties",
      "Active Requests",
      "Offers Received",
      "Documents",
      "History",
    ],
    middleTitle: "Seller Work Area",
    middleItems: [
      "Property card",
      "Incoming offers: Price, Conditions, Agent notes",
      "Actions: Accept · Counter · Reject (with reason)",
      "Upload: Title deed, EC / RERA docs, Property photos",
    ],
    rightTitle: "Seller Journey",
    rightSteps: [
      "Property Listed",
      "Offer Received",
      "Negotiation",
      "Agreement Signed",
      "Settlement",
    ],
  },
  lender: {
    id: "lender",
    label: "Lender / Bank",
    leftTitle: "Lender Context",
    leftItems: [
      "Loan Requests",
      "Active Applications",
      "Pending Docs",
      "Approved Loans",
      "Rejected Loans",
    ],
    middleTitle: "Lender Work Area",
    middleItems: [
      "Buyer financial summary",
      "Property value info",
      "Upload requests: Income proof, ID, Bank statements",
      "Actions: Pre-approve · Request more docs · Reject",
      "Loan terms editor",
    ],
    rightTitle: "Lender Journey",
    rightSteps: [
      "Loan requested",
      "Docs received",
      "Verification",
      "Approved / Rejected",
      "Disbursed",
    ],
  },
  inspector: {
    id: "inspector",
    label: "Legal / Inspector",
    leftTitle: "Inspector Context",
    leftItems: [
      "Assigned inspections",
      "Pending verifications",
      "Completed reports",
    ],
    middleTitle: "Inspector Work Area",
    middleItems: [
      "Property details",
      "Upload: Inspection report, Legal opinion, Evidence photos",
      "Status: Pass / Fail / Conditional",
    ],
    rightTitle: "Inspector Journey",
    rightSteps: [
      "Assigned",
      "Inspected",
      "Report submitted",
      "Closed",
    ],
  },
  company_admin: {
    id: "company_admin",
    label: "Company Admin",
    leftTitle: "Admin Context",
    leftItems: [
      "Users",
      "Roles",
      "Properties",
      "Agents",
      "Reports",
    ],
    middleTitle: "Admin Work Area",
    middleItems: [
      "User creation",
      "Role assignment",
      "SLA metrics",
      "Organization settings",
    ],
    rightTitle: "Admin Journey",
    rightSteps: [
      "System health",
      "Active sessions",
      "Bottlenecks",
    ],
  },
  super_admin: {
    id: "super_admin",
    label: "Super Admin",
    leftTitle: "Platform Context",
    leftItems: [
      "Organizations",
      "Platform users",
      "Policies",
      "Audit logs",
    ],
    middleTitle: "Platform Work Area",
    middleItems: [
      "Org creation",
      "Global rules",
      "Feature flags",
      "Platform analytics",
    ],
    rightTitle: "Platform Journey",
    rightSteps: [
      "Platform-wide stats",
      "Compliance alerts",
    ],
  },
};
