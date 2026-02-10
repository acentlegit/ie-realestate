/**
 * RSRM Role Matrix – single entry for role-based visibility and permissions.
 * Source: RSRM/12_STEP_FLOW_AND_ROLE_MATRIX.md (see docs/RSRM_12_STEP_FLOW_AND_ROLE_MATRIX.md in this project).
 */
export {
  ROLES,
  FLOW_STEPS,
  ROLE_MATRIX,
  getRoleConfig,
  canView,
  canDo,
  cannot,
  canSeeNav,
  getVisibleNavKeys,
} from "./roleMatrix";
