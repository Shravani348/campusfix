import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  ClipboardList,
  PlusCircle,
  Users,
  Wrench,
  CheckCircle2,
  Inbox,
  UserCog,
  Menu,
  X,
  LogOut,
  GraduationCap,
} from "lucide-react";

import { useAuth } from "../context/AuthContext.jsx";
import {
  formatPortalLabel,
  formatRoleLabel,
  normalizeRole,
} from "../utils/auth.js";

import "./DashboardLayout.css";

// Define role-specific sidebar navigation links.
const navigationByRole = {
  reporter: [
    { label: "Overview", path: "/reporter", icon: LayoutDashboard, end: true },
    { label: "My Reports", path: "/reporter/reports", icon: ClipboardList },
    { label: "Report an Issue", path: "/reporter/create", icon: PlusCircle },
    { label: "Community Issues", path: "/reporter/community", icon: Users },
  ],
  technician: [
    { label: "Overview", path: "/technician", icon: LayoutDashboard, end: true },
    { label: "Assigned Complaints", path: "/technician/assigned", icon: ClipboardList },
    { label: "In Progress", path: "/technician/in-progress", icon: Wrench },
    { label: "Resolved Complaints", path: "/technician/resolved", icon: CheckCircle2 },
  ],
  admin: [
    { label: "Overview", path: "/admin", icon: LayoutDashboard, end: true },
    { label: "All Complaints", path: "/admin/complaints", icon: ClipboardList, end: true },
    { label: "Unassigned Queue", path: "/admin/complaints/unassigned", icon: Inbox },
    { label: "Technicians", path: "/admin/technicians", icon: UserCog },
  ],
};

// Provide a shared dashboard structure for authenticated users.
function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  // Control the mobile sidebar visibility.
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const role = normalizeRole(user?.role);
  const roleLabel = formatRoleLabel(role);
  const portalLabel = formatPortalLabel(role);

  // Select navigation items strictly according to the user's account role.
  const navigation = navigationByRole[role] || [];

  // Show the actual account role, never letting a custom designation masquerade as a role.
  const hasDistinctDesignation =
    role === "reporter" &&
    user?.designation &&
    user.designation.trim().toLowerCase() !== role;

  const sidebarRoleSubtitle = hasDistinctDesignation
    ? `${roleLabel} · ${user.designation}`
    : roleLabel;

  // End the current session and return to login.
  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="dashboard-layout">
      {/* Mobile sidebar backdrop. */}
      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation"
        />
      )}

      {/* Main sidebar navigation. */}
      <aside className={`dashboard-sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <div className="brand-icon">
            <GraduationCap size={23} />
          </div>

          <div>
            <h2>CampusFix</h2>
            <span>Campus Operations</span>
          </div>

          <button
            type="button"
            className="sidebar-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X size={20} />
          </button>
        </div>

        <div className="sidebar-section">
          <span className="sidebar-label">
            {role === "technician"
              ? "FIELD OPERATIONS"
              : role === "admin"
                ? "ADMINISTRATION"
                : "WORKSPACE"}
          </span>

          <nav className="sidebar-navigation" aria-label={`${roleLabel} navigation`}>
            {navigation.map((item) => {
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={Boolean(item.end)}
                  className={({ isActive }) =>
                    `sidebar-link ${isActive ? "active" : ""}`
                  }
                  onClick={() => setSidebarOpen(false)}
                >
                  <Icon size={19} />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
        </div>

        {/* Display the signed-in user's name and true account role. */}
        <div className="sidebar-footer">
          <div className="user-avatar">
            {user?.name?.charAt(0)?.toUpperCase() || "U"}
          </div>

          <div className="sidebar-user-info">
            <strong>{user?.name || "CampusFix User"}</strong>
            <span title={sidebarRoleSubtitle}>{sidebarRoleSubtitle}</span>
          </div>

          <button
            type="button"
            className="logout-button"
            onClick={handleLogout}
            aria-label="Log out"
            title="Log out"
          >
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      {/* Main dashboard content. */}
      <div className="dashboard-main">
        <header className="dashboard-topbar">
          <button
            type="button"
            className="mobile-menu-button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation"
          >
            <Menu size={22} />
          </button>

          <div className="topbar-heading">
            <span>Workspace</span>
            <strong>{portalLabel}</strong>
          </div>

          <div className="topbar-profile">
            <div className="topbar-avatar">
              {user?.name?.charAt(0)?.toUpperCase() || "U"}
            </div>

            <div>
              <strong>{user?.name || "User"}</strong>
              <span>{roleLabel}</span>
            </div>
          </div>
        </header>

        <main className="dashboard-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;
