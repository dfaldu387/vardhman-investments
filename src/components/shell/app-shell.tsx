"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { BrandLockup, BrandMark } from "@/components/shell/brand";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { UserMenu } from "@/components/shell/user-menu";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  activeNavItem,
  navForRole,
  type NavItem,
  type NavSection,
} from "@/components/shell/nav-config";
import type { AppRole } from "@/types/database";

interface AppShellProps {
  profile: { full_name: string; email: string; role: AppRole };
  ticker: React.ReactNode;
  children: React.ReactNode;
}

const STORAGE_KEY = "vi.sidebar.collapsed";

function useCollapsed() {
  const [collapsed, setCollapsed] = React.useState(false);

  React.useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(STORAGE_KEY) === "1");
    } catch {
      /* private browsing — the preference simply does not persist */
    }
  }, []);

  const toggle = React.useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  return { collapsed, toggle };
}

/** Only the deepest matching item lights up, so /admin never stays lit on /admin/bonds. */
function useActiveHref(role: AppRole) {
  const pathname = usePathname();
  return React.useMemo(() => activeNavItem(role, pathname)?.href, [role, pathname]);
}

function NavLink({
  item,
  active,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const link = (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group relative flex items-center gap-2.5 rounded-md py-2 text-[0.8125rem] font-medium",
        "transition-[background-color,color,padding] duration-150",
        collapsed ? "justify-center px-0" : "px-2.5",
        active
          ? "bg-primary-subtle text-primary"
          : "text-muted-foreground hover:bg-secondary hover:text-foreground",
      )}
    >
      {/* Active rail — a second, non-colour cue for the current page. */}
      <span
        aria-hidden
        className={cn(
          "absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-r-full bg-primary transition-opacity duration-150",
          active ? "opacity-100" : "opacity-0",
        )}
      />
      <item.icon
        className={cn(
          "size-4 shrink-0 transition-transform duration-150",
          !active && "group-hover:scale-110",
        )}
        aria-hidden
      />
      {collapsed ? <span className="sr-only">{item.label}</span> : <span>{item.label}</span>}
    </Link>
  );

  if (!collapsed) return link;

  return (
    <Tooltip delayDuration={150}>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right" className="max-w-[16rem]">
        <span className="font-medium">{item.label}</span>
        <span className="mt-0.5 block text-background/70">{item.description}</span>
      </TooltipContent>
    </Tooltip>
  );
}

function SidebarNav({
  sections,
  activeHref,
  collapsed,
  onNavigate,
}: {
  sections: NavSection[];
  activeHref?: string;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <nav className="flex flex-col gap-5" aria-label="Main">
      {sections.map((section) => (
        <div key={section.heading} className="flex flex-col gap-1">
          {collapsed ? (
            <span
              aria-hidden
              className="mx-auto mb-1 h-px w-5 bg-border first:hidden"
            />
          ) : (
            <p className="px-2.5 pb-0.5 text-[0.625rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground/75">
              {section.heading}
            </p>
          )}
          {section.items.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              active={activeHref === item.href}
              collapsed={collapsed}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      ))}
    </nav>
  );
}

export function AppShell({ profile, ticker, children }: AppShellProps) {
  const { collapsed, toggle } = useCollapsed();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const pathname = usePathname();
  const sections = navForRole(profile.role);
  const activeHref = useActiveHref(profile.role);
  const current = activeNavItem(profile.role, pathname);

  const accountPage =
    pathname === "/profile"
      ? { label: "Profile", description: "Your contact details and account information" }
      : pathname === "/settings"
        ? { label: "Settings", description: "Appearance and portal preferences" }
        : null;

  const heading = accountPage ?? current;

  return (
    <TooltipProvider delayDuration={200}>
      {/* h-svh + overflow-hidden: only the main column scrolls, so the sidebar
          never slides over the content on a long page. */}
      <div className="flex h-svh flex-col overflow-hidden">
        {ticker}

        <div className="flex min-h-0 flex-1">
          {/* Desktop sidebar */}
          <aside
            className={cn(
              "hidden shrink-0 flex-col border-r border-border bg-card transition-[width] duration-200 ease-out lg:flex",
              collapsed ? "w-[68px]" : "w-60",
            )}
          >
            <div
              className={cn(
                "flex h-14 shrink-0 items-center gap-2 border-b border-border",
                collapsed ? "justify-center px-2" : "justify-between pl-3 pr-2",
              )}
            >
              {collapsed ? null : <BrandLockup />}
              <Tooltip delayDuration={150}>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={toggle}
                    aria-expanded={!collapsed}
                    aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                    className="shrink-0 transition-transform active:scale-95"
                  >
                    {collapsed ? (
                      <PanelLeftOpen className="size-4" aria-hidden />
                    ) : (
                      <PanelLeftClose className="size-4" aria-hidden />
                    )}
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">
                  {collapsed ? "Expand sidebar" : "Collapse sidebar"}
                </TooltipContent>
              </Tooltip>
            </div>

            <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-3">
              <SidebarNav
                sections={sections}
                activeHref={activeHref}
                collapsed={collapsed}
              />
            </div>
          </aside>

          {/* Main column */}
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-card px-4 sm:px-6">
              <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                <SheetContent side="left" className="w-72 bg-card sm:max-w-none">
                  <SheetTitle className="sr-only">Navigation</SheetTitle>
                  <div className="flex h-14 shrink-0 items-center border-b border-border px-4">
                    <BrandLockup />
                  </div>
                  <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-3">
                    <SidebarNav
                      sections={sections}
                      activeHref={activeHref}
                      collapsed={false}
                      onNavigate={() => setMobileOpen(false)}
                    />
                  </div>
                </SheetContent>
              </Sheet>

              <Button
                variant="ghost"
                size="icon-sm"
                className="lg:hidden"
                aria-label="Open navigation"
                onClick={() => setMobileOpen(true)}
              >
                <Menu className="size-4" aria-hidden />
              </Button>

              <span className="lg:hidden">
                <BrandMark />
              </span>

              <div className="min-w-0 flex-1">
                <h1 className="truncate text-sm font-semibold tracking-tight">
                  {heading?.label ?? "Vardhman Investment"}
                </h1>
                <p className="hidden truncate text-[0.6875rem] text-muted-foreground sm:block">
                  {heading?.description}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                <ThemeToggle />
                <UserMenu profile={profile} />
              </div>
            </header>

            <main className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 sm:py-6">
              {children}
            </main>
          </div>
        </div>
      </div>
    </TooltipProvider>
  );
}
