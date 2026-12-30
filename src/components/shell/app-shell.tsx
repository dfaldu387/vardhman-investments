"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, LogOut, Menu, PanelLeft, ShieldCheck, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { initials } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { BrandLockup, BrandMark } from "@/components/shell/brand";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { navForRole, type NavItem } from "@/components/shell/nav-config";
import type { AppRole } from "@/types/database";

interface AppShellProps {
  profile: { full_name: string; email: string; role: AppRole };
  ticker: React.ReactNode;
  children: React.ReactNode;
}

const STORAGE_KEY = "vi.sidebar.collapsed";

function useCollapsed() {
  const [collapsed, setCollapsed] = React.useState<boolean | null>(null);

  React.useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(STORAGE_KEY) === "1");
    } catch {
      setCollapsed(false);
    }
  }, []);

  const toggle = React.useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Private browsing — the preference simply does not persist.
      }
      return next;
    });
  }, []);

  return { collapsed: collapsed ?? false, toggle };
}

function isActive(pathname: string, href: string) {
  if (href === "/admin" || href === "/portal") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLinks({
  nav,
  collapsed,
  onNavigate,
}: {
  nav: NavItem[];
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();

  return (
    <nav className="flex flex-col gap-0.5" aria-label="Main">
      {nav.map((item) => {
        const active = isActive(pathname, item.href);
        const link = (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={cn(
              "group flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[0.8125rem] font-medium transition-colors",
              collapsed && "justify-center px-0",
              active
                ? "bg-primary-subtle text-primary"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground",
            )}
          >
            <item.icon className="size-4 shrink-0" aria-hidden />
            {collapsed ? <span className="sr-only">{item.label}</span> : <span>{item.label}</span>}
          </Link>
        );

        if (!collapsed) return link;

        return (
          <Tooltip key={item.href} delayDuration={200}>
            <TooltipTrigger asChild>{link}</TooltipTrigger>
            <TooltipContent side="right">{item.label}</TooltipContent>
          </Tooltip>
        );
      })}
    </nav>
  );
}

function SidebarFooter({
  profile,
  collapsed,
}: {
  profile: AppShellProps["profile"];
  collapsed: boolean;
}) {
  return (
    <div className="border-t border-border p-3">
      <div
        className={cn(
          "flex items-center gap-2.5 rounded-md px-1.5 py-1.5",
          collapsed && "justify-center px-0",
        )}
      >
        <span
          aria-hidden
          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-secondary text-[0.6875rem] font-semibold text-primary"
        >
          {initials(profile.full_name)}
        </span>
        {collapsed ? null : (
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[0.8125rem] font-medium leading-tight">
              {profile.full_name}
            </span>
            <span className="truncate text-[0.6875rem] leading-tight text-muted-foreground">
              {profile.email}
            </span>
          </span>
        )}
      </div>

      <form action="/auth/signout" method="post" className="mt-1">
        <Button
          type="submit"
          variant="ghost"
          size="sm"
          className={cn("w-full justify-start", collapsed && "justify-center px-0")}
        >
          <LogOut className="size-4" aria-hidden />
          {collapsed ? <span className="sr-only">Sign out</span> : "Sign out"}
        </Button>
      </form>
    </div>
  );
}

export function AppShell({ profile, ticker, children }: AppShellProps) {
  const { collapsed, toggle } = useCollapsed();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const pathname = usePathname();
  const nav = navForRole(profile.role);
  const current = nav.find((item) => isActive(pathname, item.href)) ?? nav[0];

  return (
    <TooltipProvider>
      <div className="flex min-h-svh flex-col">
        {ticker}

        <div className="flex flex-1 overflow-hidden">
          {/* Desktop sidebar */}
          <aside
            className={cn(
              "hidden shrink-0 flex-col border-r border-border bg-card transition-[width] duration-200 lg:flex",
              collapsed ? "w-[68px]" : "w-60",
            )}
          >
            <div
              className={cn(
                "flex h-14 items-center border-b border-border px-3",
                collapsed ? "justify-center" : "justify-between gap-2",
              )}
            >
              {collapsed ? <BrandMark /> : <BrandLockup />}
            </div>

            <div className="flex-1 overflow-y-auto p-3">
              <NavLinks nav={nav} collapsed={collapsed} />
            </div>

            <div className="px-3 pb-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={toggle}
                aria-expanded={!collapsed}
                aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                className={cn("w-full justify-start", collapsed && "justify-center px-0")}
              >
                {collapsed ? (
                  <PanelLeft className="size-4" aria-hidden />
                ) : (
                  <ChevronLeft className="size-4" aria-hidden />
                )}
                {collapsed ? null : "Collapse"}
              </Button>
            </div>

            <SidebarFooter profile={profile} collapsed={collapsed} />
          </aside>

          {/* Main column */}
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-border bg-card/95 px-4 backdrop-blur sm:px-6">
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="lg:hidden"
                    aria-label="Open navigation"
                  >
                    <Menu className="size-4" aria-hidden />
                  </Button>
                </SheetTrigger>
                <SheetContent className="left-0 right-auto w-72 border-l-0 border-r border-border bg-card data-[state=closed]:animate-sheet-out data-[state=open]:animate-sheet-in sm:max-w-none lg:max-w-none">
                  <SheetTitle className="sr-only">Navigation</SheetTitle>
                  <div className="flex h-14 items-center border-b border-border px-4">
                    <BrandLockup />
                  </div>
                  <div className="flex-1 overflow-y-auto p-3">
                    <NavLinks
                      nav={nav}
                      collapsed={false}
                      onNavigate={() => setMobileOpen(false)}
                    />
                  </div>
                  <SidebarFooter profile={profile} collapsed={false} />
                </SheetContent>
              </Sheet>

              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                <span className="lg:hidden">
                  <BrandMark />
                </span>
                <div className="min-w-0">
                  <h1 className="truncate text-sm font-semibold tracking-tight">
                    {current?.label}
                  </h1>
                  <p className="hidden truncate text-[0.6875rem] text-muted-foreground sm:block">
                    {current?.description}
                  </p>
                </div>
              </div>

              <Badge variant={profile.role === "admin" ? "navy" : "outline"}>
                {profile.role === "admin" ? (
                  <ShieldCheck className="size-3" aria-hidden />
                ) : (
                  <User className="size-3" aria-hidden />
                )}
                {profile.role === "admin" ? "Owner" : "Investor"}
              </Badge>
            </header>

            <main className="flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
              {children}
            </main>
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
