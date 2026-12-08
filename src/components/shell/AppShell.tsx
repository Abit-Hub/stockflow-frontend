"use client";

import { useBusiness } from "@/hooks/useBusiness";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { reviewApi } from "@/lib/api";
import { LogOut, MoreHorizontal, Moon, Store, Sun } from "lucide-react";
import { Button, ConfirmDialog, Sheet } from "@/components/ui";
import { useTheme } from "@/components/ThemeProvider";
import { FALLBACK_SETTINGS, useSettings } from "@/hooks/useSettings";
import { cn } from "@/lib/utils";
import { ROLE_LABELS, label as roleLabel } from "@/lib/format";
import type { User } from "@/types";
import { groupNav, isActivePath, navFor, type NavItem } from "./nav";
import { SyncBadge } from "@/components/offline/SyncBadge";
import { useOutbox } from "@/lib/offline/hooks";

interface Props {
  user: User;
  onLogout: () => void;
  children: React.ReactNode;
}

function Brand({ shopName }: { shopName?: string }) {
  return (
    <Link href="/dashboard" className="flex min-w-0 items-center gap-2.5 rounded-md">
      <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
        <Store className="size-5" />
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block font-display text-lg font-bold tracking-tight">StockFlow</span>
        {shopName && <span className="block truncate text-xs text-muted-foreground">{shopName}</span>}
      </span>
    </Link>
  );
}

function ThemeButton({ className }: { className?: string }) {
  const { resolved, setTheme } = useTheme();
  const dark = resolved === "dark";
  return (
    <Button
      variant="ghost"
      className={className}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      {dark ? <Sun /> : <Moon />}
      {dark ? "Light theme" : "Dark theme"}
    </Button>
  );
}

function Person({ user }: { user: User }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span
        aria-hidden
        className="grid size-10 shrink-0 place-items-center rounded-full bg-primary-soft font-display text-lg font-bold text-primary-soft-foreground"
      >
        {user.name.trim().charAt(0).toUpperCase()}
      </span>
      <div className="min-w-0">
        <p className="truncate font-semibold">{user.name}</p>
        <p className="truncate text-sm text-muted-foreground">{roleLabel(ROLE_LABELS, user.role)}</p>
      </div>
    </div>
  );
}

export function AppShell({ user, onLogout: doLogout, children }: Props) {
  const pathname = usePathname();
  const { waiting, attention } = useOutbox();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const unsent = waiting.length + attention.length;
  // Signing out wipes this phone's saved copies; unsent work must not be forgotten silently
  const onLogout = () => (unsent > 0 ? setConfirmLogout(true) : doLogout());
  const [moreOpen, setMoreOpen] = useState(false);
  const { settings } = useSettings();
  const shopName = settings !== FALLBACK_SETTINGS ? settings.businessName : undefined;

  const { isDistribution } = useBusiness();
  const items = navFor(user.role, isDistribution);
  const { data: pending } = useQuery({ queryKey: ["pending-count"], queryFn: reviewApi.pendingCount, enabled: isDistribution && user.role !== "TECHNICIAN", refetchInterval: 60_000 });
  const countFor = (href: string) => (href === "/dashboard/approvals" && pending ? pending : 0);
  // Four tabs fit a phone; anything beyond goes under More. A cashier has few pages, so the first four are his tabs.
  const tabs = user.role === "TECHNICIAN" && isDistribution ? items.slice(0, 4) : items.filter((i) => i.tab).slice(0, 4);
  const more = items.filter((i) => !tabs.includes(i));

  const linkClass = (active: boolean) =>
    cn(
      "flex min-h-11 items-center gap-3 rounded-md px-3 text-base font-semibold transition-colors [&_svg]:size-5",
      active
        ? "bg-primary-soft text-primary-soft-foreground"
        : "text-foreground/80 hover:bg-surface-2 hover:text-foreground",
    );

  // A distribution business's menu sits under headings; a shop's stays one list
  const sections = (list: NavItem[]) => (isDistribution ? groupNav(list) : [{ group: null, items: list }]);
  const NavLink = ({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) => {
    const active = isActivePath(pathname, item.href);
    return (
      <Link href={item.href} aria-current={active ? "page" : undefined} onClick={onNavigate} className={linkClass(active)}>
        <item.icon aria-hidden />
        {item.label}
        {countFor(item.href) > 0 && <span className="ml-auto rounded-full bg-warning px-2 text-sm text-warning-foreground" aria-label={`${countFor(item.href)} waiting`}>{countFor(item.href)}</span>}
      </Link>
    );
  };

  return (
    <div className="min-h-dvh bg-background">
      {/* Laptops and desktops: fixed sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 print:!hidden flex-col border-r border-border bg-surface lg:flex">
        <div className="space-y-2 border-b border-border px-5 py-4">
          <Brand shopName={shopName} />
          <SyncBadge />
        </div>
        <nav aria-label="Main" className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
          {sections(items).map((sec) => (
            <div key={sec.group ?? "all"} className="space-y-1">
              {sec.group && <p className="px-3 pb-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">{sec.group}</p>}
              {sec.items.map((item) => <NavLink key={item.href} item={item} />)}
            </div>
          ))}
        </nav>
        <div className="space-y-1 border-t border-border p-3">
          <div className="px-2 py-2">
            <Person user={user} />
          </div>
          <ThemeButton className="w-full justify-start" />
          <Button variant="ghost" className="w-full justify-start text-danger-soft-foreground" onClick={onLogout}>
            <LogOut /> Log out
          </Button>
        </div>
      </aside>

      {/* Phones and tablets: slim top bar */}
      <header className="sticky top-0 z-30 flex h-14 print:hidden items-center border-b border-border bg-surface px-4 lg:hidden">
        <Brand shopName={shopName} />
        <SyncBadge className="ml-auto" />
      </header>

      <div className="lg:pl-64 print:!pl-0">
        {/* Room for the tab bar on small screens */}
        <main className="p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] sm:p-6 lg:p-8 lg:pb-8">{children}</main>
      </div>

      {/* Phones and tablets: bottom tab bar */}
      <nav
        aria-label="Main"
        className="print:hidden fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="mx-auto flex max-w-xl">
          {tabs.map((item) => {
            const active = isActivePath(pathname, item.href);
            return (
              <li key={item.href} className="flex-1">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-16 flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors [&_svg]:size-6",
                    active ? "text-primary" : "text-muted-foreground",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn("grid h-8 w-14 place-items-center rounded-full transition-colors", active && "bg-primary-soft")}
                  >
                    <item.icon />
                  </span>
                  {item.tabLabel ?? item.label}
                </Link>
              </li>
            );
          })}
          <li className="flex-1">
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className="flex h-16 w-full flex-col items-center justify-center gap-1 text-xs font-semibold text-muted-foreground [&_svg]:size-6"
            >
              <span aria-hidden className="grid h-8 w-14 place-items-center">
                <MoreHorizontal />
              </span>
              More
            </button>
          </li>
        </ul>
      </nav>

      <ConfirmDialog
        open={confirmLogout}
        title="Log out with unsent work?"
        message={`${unsent} item${unsent === 1 ? " is" : "s are"} still waiting to be sent from this phone. Log out only after they are sent, or they may be lost.`}
        confirmLabel="Log out anyway"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={() => {
          setConfirmLogout(false);
          doLogout();
        }}
      />

      <Sheet open={moreOpen} onOpenChange={setMoreOpen} title="More">
        <div className="space-y-4">
          <Person user={user} />
          {more.length > 0 && (
            <nav aria-label="More pages" className="space-y-4">
              {sections(more).map((sec) => (
                <div key={sec.group ?? "all"} className="space-y-1">
                  {sec.group && <p className="px-3 pb-1 text-xs font-bold uppercase tracking-wide text-muted-foreground">{sec.group}</p>}
                  {sec.items.map((item) => <NavLink key={item.href} item={item} onNavigate={() => setMoreOpen(false)} />)}
                </div>
              ))}
            </nav>
          )}
          <div className="space-y-1 border-t border-border pt-3">
            <ThemeButton className="w-full justify-start" />
            <Button variant="ghost" className="w-full justify-start text-danger-soft-foreground" onClick={onLogout}>
              <LogOut /> Log out
            </Button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
