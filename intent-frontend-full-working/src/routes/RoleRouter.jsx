import { getRole } from "../auth/keycloakAuth";
import RoleLayoutView from "../roles/RoleLayoutView";

/**
 * Dashboard = same 3-column layout for every role.
 * Layout stays SAME (Left | Middle | Right), content changes per role.
 * Role comes from Keycloak (buyer, seller, agent, admin, superuser, lender, inspector). Property owner = use seller.
 */
export default function RoleRouter() {
  const authRole = getRole();
  return <RoleLayoutView authRole={authRole} showRoleSwitcher={false} />;
}
