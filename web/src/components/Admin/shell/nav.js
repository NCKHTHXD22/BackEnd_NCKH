// Danh mục quản trị. id trùng khóa i18n admin.nav.<id> và admin.pages.<id>; badge là khóa trong useWaitingCounts.
export const NAV = [
  {
    id: "overview",
    items: [
      { id: "dashboard", path: "/admin/dashboard", icon: "M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z" },
      { id: "operation", path: "/admin/operation", icon: "M3 7c2 0 2 1.5 4.5 1.5S10 7 12 7s2 1.5 4.5 1.5S19 7 21 7M3 13c2 0 2 1.5 4.5 1.5S10 13 12 13s2 1.5 4.5 1.5S19 13 21 13M3 19c2 0 2 1.5 4.5 1.5S10 19 12 19s2 1.5 4.5 1.5S19 19 21 19" },
    ],
  },
  {
    id: "model",
    items: [
      { id: "hecReview", path: "/admin/hec/review", badge: "hec", icon: "M4 4h11l5 5v11H4zM8.5 14l2.5 2.5 4.5-5" },
      { id: "hecLibrary", path: "/admin/hec/library", icon: "M4 6c0-3 16-3 16 0v12c0 3-16 3-16 0zM4 6c0 3 16 3 16 0M4 12c0 3 16 3 16 0" },
      { id: "hecDevices", path: "/admin/hec/devices", icon: "M3 5h18v11H3zM9 20h6M12 16v4" },
    ],
  },
  {
    id: "observation",
    items: [
      { id: "stations", path: "/admin/stations", icon: "M12 21s7-6.3 7-11a7 7 0 0 0-14 0c0 4.7 7 11 7 11zM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" },
      { id: "lakes", path: "/admin/lakes", icon: "M4 4v16h16M4 9l9 0 5 11" },
      { id: "sources", path: "/admin/sources", icon: "M20 11a8 8 0 0 0-14.5-4L3 9M3 4v5h5M4 13a8 8 0 0 0 14.5 4L21 15M21 20v-5h-5" },
    ],
  },
  {
    id: "community",
    items: [
      { id: "reports", path: "/admin/reports", badge: "posts", icon: "M12 3l10 17H2zM12 10v4M12 17v.5" },
      { id: "relief", path: "/admin/relief", badge: "help", icon: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 8v8M8 12h8" },
    ],
  },
  {
    id: "system",
    items: [
      { id: "users", path: "/admin/users", icon: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-7 7-7s7 3 7 7M16 3.5a4 4 0 0 1 0 7M18 14.5c2.5 1 4 3.5 4 6.5" },
      { id: "admins", path: "/admin/admins", badge: "admins", icon: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" },
      { id: "audit", path: "/admin/audit", icon: "M6 3h12v18H6zM9 8h6M9 12h6M9 16h4" },
    ],
  },
];

export const findNav = (pathname) => {
  for (const group of NAV) {
    const item = group.items.find((i) => pathname === i.path || pathname.startsWith(`${i.path}/`));
    if (item) return { group: group.id, item: item.id };
  }
  return null;
};
