import {
  BarChart3,
  LineChart,
  ClipboardCheck,
  Folder,
  Wallet,
  History,
  LayoutDashboard,
  Package,
  RefreshCw,
  PackageOpen,
  Settings,
  ShoppingCart,
  ArrowLeftRight,
  Factory,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/lib/format";

export interface NavItem {
  href: string;
  label: string;
  /** Shorter name for the phone tab bar. */
  tabLabel?: string;
  icon: LucideIcon;
  roles: Role[];
  /** Shown as a tab on phones and tablets; the rest go under "More". */
  tab?: boolean;
  /** Only for distribution businesses */
  distribution?: boolean;
}

const ALL: Role[] = ["OWNER", "MANAGER", "TECHNICIAN"];
const MANAGEMENT: Role[] = ["OWNER", "MANAGER"];

// One vocabulary for the whole app: these labels match the page titles.
export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: MANAGEMENT, tab: true },
  { href: "/dashboard/dispatch", label: "Dispatch", icon: Truck, roles: MANAGEMENT, tab: true, distribution: true },
  { href: "/dashboard/transfers", label: "Transfers", icon: ArrowLeftRight, roles: MANAGEMENT, distribution: true },
  { href: "/dashboard/production", label: "Production", icon: Factory, roles: MANAGEMENT, distribution: true },
  { href: "/dashboard/reports", label: "Reports", icon: LineChart, roles: MANAGEMENT, distribution: true },
  { href: "/dashboard/debtors", label: "Debtors", icon: Wallet, roles: MANAGEMENT, distribution: true },
  { href: "/dashboard/customers", label: "Customers", icon: Users, roles: MANAGEMENT, distribution: true },
  { href: "/dashboard/approvals", label: "Approvals", icon: ClipboardCheck, roles: MANAGEMENT, distribution: true },
  { href: "/dashboard/activity", label: "Activity", icon: History, roles: ["OWNER"], distribution: true },
  { href: "/dashboard/pos", label: "Point of sale", tabLabel: "Sell", icon: ShoppingCart, roles: ALL, tab: true },
  { href: "/dashboard/products", label: "Products", icon: Package, roles: ALL, tab: true },
  { href: "/dashboard/sales", label: "Sales", icon: BarChart3, roles: MANAGEMENT, tab: true },
  { href: "/dashboard/categories", label: "Categories", icon: Folder, roles: MANAGEMENT },
  { href: "/dashboard/stock", label: "Stock history", icon: PackageOpen, roles: MANAGEMENT },
  { href: "/dashboard/team", label: "Team", icon: Users, roles: ["OWNER"] },
  { href: "/dashboard/sync", label: "Sync", icon: RefreshCw, roles: ALL },
  { href: "/dashboard/settings", label: "Settings", icon: Settings, roles: ["OWNER"] },
];

export const navFor = (role: Role | undefined, isDistribution = false) =>
  NAV_ITEMS.filter((i) => role && i.roles.includes(role) && (!i.distribution || isDistribution));

export const isActivePath = (pathname: string, href: string) =>
  href === "/dashboard" ? pathname === "/dashboard" : pathname === href || pathname.startsWith(`${href}/`);
