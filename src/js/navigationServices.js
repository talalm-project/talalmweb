import {
  faDashboard,
  faGears,
  faBook,
  faFileLines,
  faStethoscope,
  faUsers
} from "@fortawesome/free-solid-svg-icons";

export const navigationServices = [
  {
    id: "dashboard",
    label: "Dashboard",
    description: "Monitor accounts, revenue, alerts, and current platform activity.",
    path: "/dashboard",
    icon: faDashboard,
    section: "main",
    keywords: ["overview", "operations", "analytics", "metrics"]
  },
  {
    id: "users",
    label: "Users",
    description: "Create, review, update, and archive administrator and member accounts.",
    path: "/users",
    icon: faUsers,
    section: "admin",
    adminOnly: true,
    keywords: ["accounts", "members", "roles", "access"]
  },
  {
    id: "notebooks",
    label: "Notebooks",
    description: "Browse notebook workspaces and filter by title or status.",
    path: "/notebooks",
    icon: faBook,
    section: "main",
    keywords: ["documents", "rag", "knowledge", "search"]
  },
  {
    id: "papers",
    label: "Papers",
    description: "Browse LaTeX paper projects and open paper workspaces.",
    path: "/papers",
    icon: faFileLines,
    section: "main",
    keywords: ["latex", "writing", "papers", "tex"]
  },
  {
    id: "doctor",
    label: "Doctor",
    description: "Review sanitized backend configuration and environment wiring.",
    path: "/doctor",
    icon: faStethoscope,
    section: "admin",
    adminOnly: true,
    keywords: ["system", "configuration", "environment", "storage", "database"]
  },
  {
    id: "settings",
    label: "Settings",
    description: "Manage global generation and embedding models, and change your password.",
    path: "/settings",
    icon: faGears,
    section: "main",
    keywords: ["configuration", "preferences", "admin", "controls"]
  }
];

export const getVisibleNavigationServices = (currentUser) => {
  return navigationServices.filter((service) => {
    if (!service.adminOnly) {
      return true;
    }

    return currentUser?.role === "admin";
  });
};

export const getNavigationSections = (currentUser) => {
  const visibleServices = getVisibleNavigationServices(currentUser);

  return [
    {
      id: "main",
      label: null,
      services: visibleServices.filter((service) => {
        return service.section !== "admin";
      })
    },
    {
      id: "admin",
      label: "Admin",
      services: visibleServices.filter((service) => {
        return service.section === "admin";
      })
    }
  ].filter((section) => {
    return section.services.length > 0;
  });
};
