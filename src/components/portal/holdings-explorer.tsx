"use client";

import * as React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ActiveFilters,
  FilterBar,
  FilterGroup,
  FilterRow,
  FilterSelect,
  ResultCount,
  SearchField,
  type ActiveFilter,
} from "@/components/ui/filter-bar";
import { BondHoldingsTable, MfHoldingsTable } from "@/components/data/holdings-tables";
import { computeReturns } from "@/lib/format";
import type { BondHolding, MfHolding } from "@/types/database";

const ALL = "__all__";

const SOURCE_OPTIONS = [
  { value: ALL, label: "Both registrars" },
  { value: "CAMS", label: "CAMS" },
  { value: "KFintech", label: "KFintech" },
];

const MF_SORT = [
  { value: "value", label: "Largest value" },
  { value: "return", label: "Best return" },
  { value: "xirr", label: "Best XIRR" },
  { value: "name", label: "Scheme A–Z" },
];

/** Maturity buckets a fixed income investor actually thinks in. */
const MATURITY_OPTIONS = [
  { value: ALL, label: "Any maturity" },
  { value: "1y", label: "Within 1 year" },
  { value: "1to3", label: "1 – 3 years" },
  { value: "3plus", label: "Over 3 years" },
  { value: "matured", label: "Matured" },
];

const BOND_SORT = [
  { value: "maturity", label: "Maturing soonest" },
  { value: "value", label: "Largest value" },
  { value: "coupon", label: "Highest coupon" },
  { value: "issuer", label: "Issuer A–Z" },
];

function yearsToMaturity(maturity: string) {
  const ms = new Date(maturity).getTime() - Date.now();
  return ms / (365.25 * 24 * 60 * 60 * 1000);
}

/* ------------------------------------------------------------ mutual funds */

function MfPanel({ rows }: { rows: MfHolding[] }) {
  const [query, setQuery] = React.useState("");
  const [source, setSource] = React.useState(ALL);
  const [sort, setSort] = React.useState("value");

  const filtered = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matched = rows.filter((row) => {
      if (
        needle &&
        ![row.scheme_name, row.folio_no].some((f) => f.toLowerCase().includes(needle))
      ) {
        return false;
      }
      if (source !== ALL && row.source !== source) return false;
      return true;
    });

    return [...matched].sort((a, b) => {
      switch (sort) {
        case "return": {
          const pct = (r: MfHolding) =>
            computeReturns(Number(r.invested_amount), Number(r.current_value)).percent ??
            -Infinity;
          return pct(b) - pct(a);
        }
        case "xirr":
          // Folios without a published XIRR sort last, not worst.
          return (
            (b.xirr === null ? -Infinity : Number(b.xirr)) -
            (a.xirr === null ? -Infinity : Number(a.xirr))
          );
        case "name":
          return a.scheme_name.localeCompare(b.scheme_name, "en-IN");
        default:
          return Number(b.current_value) - Number(a.current_value);
      }
    });
  }, [rows, query, source, sort]);

  const activeFilters: ActiveFilter[] = [];
  if (query.trim())
    activeFilters.push({ key: "q", label: `“${query.trim()}”`, onClear: () => setQuery("") });
  if (source !== ALL)
    activeFilters.push({ key: "s", label: source, onClear: () => setSource(ALL) });

  return (
    <>
      <FilterBar className="border-t">
        <FilterRow>
          <FilterGroup>
            <SearchField
              value={query}
              onChange={setQuery}
              label="Search your folios"
              placeholder="Scheme or folio number"
            />
            <FilterSelect
              id="mf-source"
              label="Filter by registrar"
              value={source}
              options={SOURCE_OPTIONS}
              onChange={setSource}
            />
          </FilterGroup>
          <div className="flex items-center gap-3">
            <ResultCount shown={filtered.length} total={rows.length} noun="folio" />
            <FilterSelect
              id="mf-sort"
              label="Sort folios"
              value={sort}
              options={MF_SORT}
              onChange={setSort}
            />
          </div>
        </FilterRow>
        <ActiveFilters
          filters={activeFilters}
          onClearAll={() => {
            setQuery("");
            setSource(ALL);
          }}
        />
      </FilterBar>

      {filtered.length === 0 && rows.length > 0 ? (
        <div className="px-5 py-10 text-center">
          <p className="text-[0.8125rem] text-muted-foreground">
            No folios match these filters.
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-3"
            onClick={() => {
              setQuery("");
              setSource(ALL);
            }}
          >
            Clear filters
          </Button>
        </div>
      ) : (
        <MfHoldingsTable rows={filtered} />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ bonds */

function BondPanel({ rows }: { rows: BondHolding[] }) {
  const [query, setQuery] = React.useState("");
  const [window, setWindow] = React.useState(ALL);
  const [sort, setSort] = React.useState("maturity");

  const filtered = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    const matched = rows.filter((row) => {
      if (needle && !row.issuer.toLowerCase().includes(needle)) return false;

      if (window !== ALL) {
        const years = yearsToMaturity(row.maturity_date);
        if (window === "matured" && years >= 0) return false;
        if (window === "1y" && (years < 0 || years > 1)) return false;
        if (window === "1to3" && (years <= 1 || years > 3)) return false;
        if (window === "3plus" && years <= 3) return false;
      }
      return true;
    });

    return [...matched].sort((a, b) => {
      switch (sort) {
        case "value":
          return Number(b.current_value) - Number(a.current_value);
        case "coupon":
          return Number(b.coupon_rate) - Number(a.coupon_rate);
        case "issuer":
          return a.issuer.localeCompare(b.issuer, "en-IN");
        default:
          return a.maturity_date.localeCompare(b.maturity_date);
      }
    });
  }, [rows, query, window, sort]);

  const activeFilters: ActiveFilter[] = [];
  if (query.trim())
    activeFilters.push({ key: "q", label: `“${query.trim()}”`, onClear: () => setQuery("") });
  if (window !== ALL)
    activeFilters.push({
      key: "w",
      label: MATURITY_OPTIONS.find((o) => o.value === window)?.label ?? "Maturity",
      onClear: () => setWindow(ALL),
    });

  return (
    <>
      <FilterBar className="border-t">
        <FilterRow>
          <FilterGroup>
            <SearchField
              value={query}
              onChange={setQuery}
              label="Search your bonds"
              placeholder="Issuer name"
            />
            <FilterSelect
              id="bond-window"
              label="Filter by time to maturity"
              value={window}
              options={MATURITY_OPTIONS}
              onChange={setWindow}
            />
          </FilterGroup>
          <div className="flex items-center gap-3">
            <ResultCount shown={filtered.length} total={rows.length} noun="position" />
            <FilterSelect
              id="bond-sort"
              label="Sort positions"
              value={sort}
              options={BOND_SORT}
              onChange={setSort}
            />
          </div>
        </FilterRow>
        <ActiveFilters
          filters={activeFilters}
          onClearAll={() => {
            setQuery("");
            setWindow(ALL);
          }}
        />
      </FilterBar>

      {filtered.length === 0 && rows.length > 0 ? (
        <div className="px-5 py-10 text-center">
          <p className="text-[0.8125rem] text-muted-foreground">
            No positions match these filters.
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-3"
            onClick={() => {
              setQuery("");
              setWindow(ALL);
            }}
          >
            Clear filters
          </Button>
        </div>
      ) : (
        <BondHoldingsTable rows={filtered} />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ shell */

/**
 * Filterable holdings for the client portal.
 *
 * A tab strip appears only when the client may see both asset classes; with one
 * class permitted the strip would be a one-item control, so the panel is titled
 * directly instead.
 */
export function HoldingsExplorer({
  mf,
  bonds,
  showMf,
  showBonds,
}: {
  mf: MfHolding[];
  bonds: BondHolding[];
  showMf: boolean;
  showBonds: boolean;
}) {
  if (!showMf && !showBonds) return null;

  if (showMf && showBonds) {
    return (
      <Card className="overflow-hidden">
        <CardHeader className="pb-4">
          <CardTitle>Holdings</CardTitle>
          <p className="text-[0.8125rem] text-muted-foreground">
            Every folio and fixed income position on your account.
          </p>
        </CardHeader>
        <CardContent className="p-0">
          <Tabs defaultValue="mf">
            <div className="px-5 pb-1">
              <TabsList>
                <TabsTrigger value="mf">
                  Mutual funds
                  <Badge variant="default" className="ml-1">
                    {mf.length}
                  </Badge>
                </TabsTrigger>
                <TabsTrigger value="bonds">
                  Bonds &amp; debentures
                  <Badge variant="default" className="ml-1">
                    {bonds.length}
                  </Badge>
                </TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value="mf">
              <MfPanel rows={mf} />
            </TabsContent>
            <TabsContent value="bonds">
              <BondPanel rows={bonds} />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-4">
        <CardTitle>{showMf ? "Mutual fund folios" : "Bonds & debentures"}</CardTitle>
        <p className="text-[0.8125rem] text-muted-foreground">
          {showMf
            ? "Folios serviced by CAMS and KFintech."
            : "Fixed income positions held on your account."}
        </p>
      </CardHeader>
      <CardContent className="p-0">
        {showMf ? <MfPanel rows={mf} /> : <BondPanel rows={bonds} />}
      </CardContent>
    </Card>
  );
}
