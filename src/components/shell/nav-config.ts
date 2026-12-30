import {
  FileText,
  Landmark,
  LayoutDashboard,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { AppRole } from "@/types/database";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  description: string;
}

/**
 * Navigation lives on the client side of the tree.
 *
 * Icons are component references, which cannot be serialised across the
 * Server→Client boundary — so the server layout passes a role and the shell
 * resolves the items here rather than receiving them as props.
 */
const ADMIN_NAV: NavItem[] = [
  {
    href: "/admin",
    label: "Overview",
    icon: LayoutDashboard,
    description: "Firm-wide AUM, clients and access control",
  },
  {
    href: "/admin/bonds",
    label: "Bonds & debentures",
    icon: Landmark,
    description: "Add and maintain fixed income positions for any client",
  },
];

const CLIENT_NAV: NavItem[] = [
  {
    href: "/portal",
    label: "Portfolio",
    icon: Wallet,
    description: "Your consolidated holdings and allocation",
  },
  {
    href: "/portal/reports",
    label: "Reports",
    icon: FileText,
    description: "Statements and capital gains documents by financial year",
  },
];

export function navForRole(role: AppRole): NavItem[] {
  return role === "admin" ? ADMIN_NAV : CLIENT_NAV;
}
