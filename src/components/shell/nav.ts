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
  Camera,
  ClipboardList,
  Landmark,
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
  /** Hidden for distribution businesses (counter selling is not their day) */
  retailOnly?: boolean;
  /** What a distribution business calls it, and whether it is a phone tab there */
  dist?: { label?: string; tabLabel?: string; tab?: boolean; order?: number };
  /** The heading it sits under in a distribution business's menu */
  group?: NavGroup;
}

export type NavGroup = "Today" | "Money" | "Stock" | "Manage";
export const NAV_GROUPS: NavGroup[] = ["Today", "Money", "Stock", "Manage"];

const ALL: Role[] = ["OWNER", "MANAGER", "TECHNICIAN"];
const MANAGEMENT: Role[] = ["OWNER", "MANAGER"];

// One vocabulary for the whole app: these labels match the page titles.
export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: MANAGEMENT, tab: true, group: "Today", dist: { label: "Today", order: 0 } },
  { href: "/dashboard/dispatch", label: "Day sheet", icon: Truck, roles: MANAGEMENT, tab: true, distribution: true, group: "Today", dist: { order: 1 } },
  // Owners and managers reach this from Dispatch; a cashier has no Dispatch, so it gets its own entry
  { href: "/dashboard/dispatch/ledger", label: "Ledger photo", icon: Camera, roles: ["TECHNICIAN"], tab: true, distribution: true, group: "Today", dist: { order: 1 } },
  { href: "/dashboard/transfers", label: "Stock transfers", icon: ArrowLeftRight, roles: MANAGEMENT, distribution: true, group: "Stock" },
  { href: "/dashboard/stock-counts", label: "Stock counts", icon: ClipboardList, roles: MANAGEMENT, distribution: true, group: "Stock" },
  { href: "/dashboard/production", label: "Production", icon: Factory, roles: MANAGEMENT, distribution: true, group: "Stock", dist: { tab: true, order: 4 } },
  { href: "/dashboard/reports", label: "Reports", icon: LineChart, roles: MANAGEMENT, distribution: true, group: "Manage" },
  // A cashier who takes payments on the POS ticks them here; the statement matching on the page is for owners and managers
  { href: "/dashboard/bank", label: "Bank", icon: Landmark, roles: [...MANAGEMENT, "TECHNICIAN"], distribution: true, group: "Money", dist: { order: 2 } },
  { href: "/dashboard/debtors", label: "Debtors", icon: Wallet, roles: MANAGEMENT, distribution: true, group: "Money" },
  { href: "/dashboard/customers", label: "Customers", icon: Users, roles: MANAGEMENT, distribution: true, group: "Money" },
  { href: "/dashboard/approvals", label: "Approvals", icon: ClipboardCheck, roles: MANAGEMENT, distribution: true, group: "Money" },
  { href: "/dashboard/activity", label: "Activity", icon: History, roles: ["OWNER"], distribution: true, group: "Manage" },
  { href: "/dashboard/pos", label: "Point of sale", tabLabel: "Sell", icon: ShoppingCart, roles: ALL, tab: true, retailOnly: true },
  { href: "/dashboard/products", label: "Products", icon: Package, roles: ALL, tab: true, group: "Stock", dist: { label: "Stock", order: 3 } },
  { href: "/dashboard/sales", label: "Sales", icon: BarChart3, roles: MANAGEMENT, tab: true, group: "Money", dist: { label: "Sales log", tab: false } },
  { href: "/dashboard/categories", label: "Categories", icon: Folder, roles: MANAGEMENT, group: "Manage" },
  { href: "/dashboard/stock", label: "Stock history", icon: PackageOpen, roles: MANAGEMENT, group: "Stock", dist: { label: "Stock movements" } },
  { href: "/dashboard/team", label: "Team", icon: Users, roles: ["OWNER"], group: "Manage" },
  { href: "/dashboard/sync", label: "Sync", icon: RefreshCw, roles: ALL, group: "Manage" },
  { href: "/dashboard/settings", label: "Settings", icon: Settings, roles: ["OWNER"], group: "Manage" },
];

export const navFor = (role: Role | undefined, isDistribution = false): NavItem[] => {
  const items = NAV_ITEMS.filter((i) => role && i.roles.includes(role) && (!i.distribution || isDistribution) && !(isDistribution && i.retailOnly));
  if (!isDistribution) return items;
  // A distribution business follows its day: today, the day sheet, money, stock, then the rest
  return items
    .map((i, idx) => ({ i: i.dist ? { ...i, label: i.dist.label ?? i.label, tabLabel: i.dist.tabLabel ?? i.tabLabel, tab: i.dist.tab ?? i.tab } : i, rank: i.dist?.order ?? 100 + idx }))
    .sort((x, y) => x.rank - y.rank)
    .map((x) => x.i);
};

export const isActivePath = (pathname: string, href: string) =>
  href === "/dashboard" ? pathname === "/dashboard" : pathname === href || pathname.startsWith(`${href}/`);

/** The menu in headed groups, in order. Items with no group go last. */
export const groupNav = (items: NavItem[]): { group: NavGroup | null; items: NavItem[] }[] => {
  const out = NAV_GROUPS.map((g) => ({ group: g as NavGroup | null, items: items.filter((i) => i.group === g) }));
  out.push({ group: null, items: items.filter((i) => !i.group) });
  return out.filter((g) => g.items.length > 0);
};
