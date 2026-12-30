"use client";

import * as React from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

/**
 * Filter toolbar primitives.
 *
 * One row above the data, filters left, result count right, and every active
 * filter echoed as a removable chip — so a surprising result set always has a
 * visible cause.
 */

export function FilterBar({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 border-b border-border px-4 py-3.5 sm:px-5",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function FilterRow({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
      {children}
    </div>
  );
}

export function FilterGroup({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2">{children}</div>;
}

export function SearchField({
  value,
  onChange,
  placeholder,
  label,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
  className?: string;
}) {
  return (
    <div className={cn("relative w-full sm:w-72", className)}>
      <Search
        className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <Input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="pl-8 pr-8"
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        >
          <X className="size-3.5" aria-hidden />
        </button>
      ) : null}
    </div>
  );
}

export interface FilterOption {
  value: string;
  label: string;
}

export function FilterSelect({
  id,
  label,
  value,
  options,
  onChange,
  className,
}: {
  id: string;
  label: string;
  value: string;
  options: FilterOption[];
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <Label htmlFor={id} className="sr-only">
        {label}
      </Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger
          id={id}
          aria-label={label}
          className={cn("h-9 w-auto min-w-[9.5rem] gap-2 text-[0.8125rem]", className)}
        >
          <SlidersHorizontal className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function ResultCount({
  shown,
  total,
  noun,
}: {
  shown: number;
  total: number;
  noun: string;
}) {
  return (
    <p className="num shrink-0 text-[0.75rem] text-muted-foreground" aria-live="polite">
      {shown === total ? (
        <>
          {total} {noun}
          {total === 1 ? "" : "s"}
        </>
      ) : (
        <>
          {shown} of {total} {noun}
          {total === 1 ? "" : "s"}
        </>
      )}
    </p>
  );
}

export interface ActiveFilter {
  key: string;
  label: string;
  onClear: () => void;
}

export function ActiveFilters({
  filters,
  onClearAll,
}: {
  filters: ActiveFilter[];
  onClearAll: () => void;
}) {
  if (filters.length === 0) return null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[0.6875rem] font-medium uppercase tracking-[0.06em] text-muted-foreground">
        Filtered by
      </span>
      {filters.map((filter) => (
        <button
          key={filter.key}
          type="button"
          onClick={filter.onClear}
          className="group inline-flex items-center gap-1 rounded-full border border-border bg-secondary px-2 py-0.5 text-[0.6875rem] font-medium transition-colors hover:border-destructive/40 hover:bg-loss-subtle hover:text-destructive"
        >
          {filter.label}
          <X className="size-3 opacity-60 transition-opacity group-hover:opacity-100" aria-hidden />
        </button>
      ))}
      {filters.length > 1 ? (
        <Button variant="ghost" size="sm" onClick={onClearAll} className="h-6 px-2 text-[0.6875rem]">
          Clear all
        </Button>
      ) : null}
    </div>
  );
}
