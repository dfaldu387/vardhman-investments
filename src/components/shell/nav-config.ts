import {
  FileText,
  Landmark,
  LayoutDashboard,
  Smartphone,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { AppRole } from "@/types/database";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Shown in the top bar under the page title, and in the collapsed tooltip. */
  description: string;
}

export interface NavSection {
  heading: string;
  items: NavItem[];
}

/**
 * Navigation lives on the client side of the tree.
 *
 * Icons are component references, which cannot be serialised across the
 * Server→Client boundary — so the server layout passes a role and the shell
 * resolves the items here rather than receiving them as props.
 */
const ADMIN_NAV: NavSection[] = [
  {
    heading: "Practice",
    items: [
      {
        href: "/admin",
        label: "Overview",
        icon: LayoutDashboard,
        description: "Firm-wide AUM, asset mix and the client book at a glance",
      },
      {
        href: "/admin/customers",
        label: "Customers",
        icon: Users,
        description: "Every client, their portfolio and what they can see",
      },
    ],
  },
  {
    heading: "Holdings",
    items: [
      {
        href: "/admin/bonds",
        label: "Bonds & debentures",
        icon: Landmark,
        description: "Add and maintain fixed income positions for any client",
      },
    ],
  },
  {
    heading: "Documents",
    items: [
      {
        href: "/admin/reports",
        label: "Reports & returns",
        icon: FileText,
        description: "Publish statements and tax return files to a client's portal",
      },
    ],
  },
];

const CLIENT_NAV: NavSection[] = [
  {
    heading: "Portfolio",
    items: [
      {
        href: "/portal",
        label: "Overview",
        icon: Wallet,
        description: "Your consolidated holdings, allocation and returns",
      },
      {
        href: "/portal/holdings",
        label: "Holdings",
        icon: Landmark,
        description: "Every folio and fixed income position you hold",
      },
    ],
  },
  {
    heading: "Documents",
    items: [
      {
        href: "/portal/reports",
        label: "Reports & returns",
        icon: FileText,
        description: "Statements and tax return files by financial year",
      },
    ],
  },
  {
    heading: "More",
    items: [
      {
        href: "/portal/app",
        label: "Mobile app",
        icon: Smartphone,
        description: "Install the Vardhman markets app on your phone",
      },
    ],
  },
];

export function navForRole(role: AppRole): NavSection[] {
  return role === "admin" ? ADMIN_NAV : CLIENT_NAV;
}

export function flatNav(role: AppRole): NavItem[] {
  return navForRole(role).flatMap((section) => section.items);
}

/** The deepest nav item matching the current path. */
export function activeNavItem(role: AppRole, pathname: string): NavItem | undefined {
  const items = flatNav(role);
  const exact = items.find((item) => item.href === pathname);
  if (exact) return exact;

  return items
    .filter((item) => pathname.startsWith(`${item.href}/`))
    .sort((a, b) => b.href.length - a.href.length)[0];
}
