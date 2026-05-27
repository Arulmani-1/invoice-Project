// temp.tsx (or ../json/temp.tsx)
import type { NavItem } from "../layout/Sidebar";

export const SidebarDataTest: NavItem[] = [
  {
    name: "Dashboard",
    icon: "Home",
    path: "/dashboard",
  },
  {
    group: "Quote Management",
    name: "Clients",
    icon: "Building",
    path: "/clients",
  },
  {
    group: "Quote Management",
    name: "Products",
    icon: "Box",
    path: "/products",
  },
  {
    group: "Quote Management",
    name: "Quotes",
    icon: "FileText",
    path: "/quotes",
  },
  {
    group: "Vendor Management",
    name: "Vendor",
    icon: "Users",
    path: "/vendor-list",
    children: [
      {
        name: "Vendor Master",
        icon: "Users",
        path: "/vendor",
      },
      {
        name: "Vendor Items",
        icon: "BaggageClaim",
        path: "/vendoritems",
      },
    ],
  },
  {
    group: "Vendor Management",
    name: "Purchases",
    icon: "ShoppingCart",
    path: "/purchases",
  },
  {
    group: "Administration",
    name: "Users & Roles",
    icon: "Users",
    path: "/users-roles",
    children: [
      {
        name: "User",
        path: "/user",
        icon: "User",
      },
      // { name: "User Report", path: "/reports/users", icon: "Users" },
      // {
      //   name: "Invoice Report",
      //   path: "/reports/invoices",
      //   icon: "FileText"
      // }
    ],
  },
];
