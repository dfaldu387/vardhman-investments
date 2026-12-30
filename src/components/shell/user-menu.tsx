"use client";

import Link from "next/link";
import { ChevronDown, LogOut, Settings, ShieldCheck, User } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { initials } from "@/lib/format";
import type { AppRole } from "@/types/database";

export function UserMenu({
  profile,
}: {
  profile: { full_name: string; email: string; role: AppRole };
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="group flex items-center gap-2 rounded-md border border-transparent py-1 pl-1 pr-1.5 transition-colors hover:border-border hover:bg-secondary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 data-[state=open]:border-border data-[state=open]:bg-secondary"
        aria-label={`Account menu for ${profile.full_name}`}
      >
        <span
          aria-hidden
          className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-[0.6875rem] font-semibold text-primary"
        >
          {initials(profile.full_name)}
        </span>
        <span className="hidden max-w-[9rem] truncate text-[0.8125rem] font-medium md:block">
          {profile.full_name}
        </span>
        <ChevronDown
          className="size-3.5 text-muted-foreground transition-transform group-data-[state=open]:rotate-180"
          aria-hidden
        />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="w-64">
        <div className="flex items-start gap-2.5 px-2 py-2">
          <span
            aria-hidden
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-[0.75rem] font-semibold text-primary"
          >
            {initials(profile.full_name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-[0.8125rem] font-medium leading-tight">
              {profile.full_name}
            </p>
            <p className="num mt-0.5 truncate text-[0.6875rem] leading-tight text-muted-foreground">
              {profile.email}
            </p>
            <Badge
              variant={profile.role === "admin" ? "navy" : "outline"}
              className="mt-1.5"
            >
              {profile.role === "admin" ? (
                <ShieldCheck className="size-3" aria-hidden />
              ) : (
                <User className="size-3" aria-hidden />
              )}
              {profile.role === "admin" ? "Owner" : "Investor"}
            </Badge>
          </div>
        </div>

        <DropdownMenuSeparator />

        <DropdownMenuItem asChild>
          <Link href="/profile">
            <User aria-hidden />
            Profile
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/settings">
            <Settings aria-hidden />
            Settings
          </Link>
        </DropdownMenuItem>

        <DropdownMenuSeparator />

        <DropdownMenuItem asChild className="text-destructive focus:bg-loss-subtle">
          <form action="/auth/signout" method="post" className="w-full">
            <button type="submit" className="flex w-full items-center gap-2">
              <LogOut aria-hidden className="!text-destructive" />
              Sign out
            </button>
          </form>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
