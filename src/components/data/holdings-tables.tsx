import { Briefcase, Landmark } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { Delta, Money, Xirr } from "@/components/data/figure";
import { computeReturns, formatDate, formatRate, formatUnits, timeToMaturity } from "@/lib/format";
import type { BondHolding, MfHolding } from "@/types/database";

/** Registrar chips. CAMS and KFintech are identities, not statuses. */
export function SourceBadge({ source }: { source: MfHolding["source"] }) {
  return (
    <Badge variant="outline" className="font-medium">
      <span
        aria-hidden
        className="size-1.5 rounded-full"
        style={{
          backgroundColor:
            source === "CAMS" ? "var(--color-series-1)" : "var(--color-series-2)",
        }}
      />
      {source}
    </Badge>
  );
}

export function MfHoldingsTable({ rows }: { rows: MfHolding[] }) {
  if (rows.length === 0) {
    return (
      <EmptyState
        icon={Briefcase}
        title="No mutual fund folios"
        description="Folios serviced by CAMS or KFintech will appear here once they are mapped to this account."
      />
    );
  }

  const invested = rows.reduce((acc, r) => acc + Number(r.invested_amount), 0);
  const current = rows.reduce((acc, r) => acc + Number(r.current_value), 0);
  const totals = computeReturns(invested, current);

  return (
    <Table>
      <TableHeader>
        <TableRow className="bg-secondary/50">
          <TableHead className="min-w-[15rem]">Scheme</TableHead>
          <TableHead className="hidden min-w-[8rem] md:table-cell">Folio</TableHead>
          <TableHead className="hidden text-right lg:table-cell">Units</TableHead>
          <TableHead className="min-w-[7rem] text-right">Invested</TableHead>
          <TableHead className="min-w-[7.5rem] text-right">Current value</TableHead>
          <TableHead className="min-w-[8rem] text-right">Return</TableHead>
          <TableHead className="min-w-[5rem] text-right">XIRR</TableHead>
        </TableRow>
      </TableHeader>

      <TableBody>
        {rows.map((row) => {
          const ret = computeReturns(Number(row.invested_amount), Number(row.current_value));
          return (
            <TableRow key={row.id} className="hover:bg-secondary/40">
              <TableCell>
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="font-medium leading-snug">{row.scheme_name}</span>
                  <span className="flex items-center gap-2">
                    <SourceBadge source={row.source} />
                    <span className="num text-[0.6875rem] text-muted-foreground md:hidden">
                      {row.folio_no}
                    </span>
                  </span>
                </div>
              </TableCell>
              <TableCell className="num hidden text-[0.8125rem] text-muted-foreground md:table-cell">
                {row.folio_no}
              </TableCell>
              <TableCell className="num hidden text-right text-[0.8125rem] text-muted-foreground lg:table-cell">
                {formatUnits(Number(row.units))}
              </TableCell>
              <TableCell className="text-right text-[0.8125rem] text-muted-foreground">
                <Money value={Number(row.invested_amount)} />
              </TableCell>
              <TableCell className="text-right font-medium">
                <Money value={Number(row.current_value)} />
              </TableCell>
              <TableCell className="text-right">
                <Delta percent={ret.percent} />
              </TableCell>
              <TableCell className="text-right">
                <Xirr value={row.xirr === null ? null : Number(row.xirr)} />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>

      <TableFooter>
        <TableRow className="hover:bg-transparent">
          <TableCell className="text-[0.8125rem] font-semibold">
            {rows.length} {rows.length === 1 ? "folio" : "folios"}
          </TableCell>
          <TableCell className="hidden md:table-cell" />
          <TableCell className="hidden lg:table-cell" />
          <TableCell className="text-right text-[0.8125rem]">
            <Money value={invested} />
          </TableCell>
          <TableCell className="text-right font-semibold">
            <Money value={current} />
          </TableCell>
          <TableCell className="text-right">
            <Delta percent={totals.percent} />
          </TableCell>
          <TableCell />
        </TableRow>
      </TableFooter>
    </Table>
  );
}

export function BondHoldingsTable({
  rows,
  actions,
}: {
  rows: BondHolding[];
  /** Optional per-row controls, rendered in a trailing column. */
  actions?: (row: BondHolding) => React.ReactNode;
}) {
  if (rows.length === 0) {
    return (
      <EmptyState
        icon={Landmark}
        title="No bonds or debentures"
        description="Fixed income positions added for this account will be listed here."
      />
    );
  }

  const invested = rows.reduce((acc, r) => acc + Number(r.invested_amount), 0);
  const current = rows.reduce((acc, r) => acc + Number(r.current_value), 0);
  const totals = computeReturns(invested, current);

  return (
    <Table>
      <TableHeader>
        <TableRow className="bg-secondary/50">
          <TableHead className="min-w-[15rem]">Issuer</TableHead>
          <TableHead className="min-w-[5.5rem] text-right">Coupon</TableHead>
          <TableHead className="hidden min-w-[9rem] sm:table-cell">Maturity</TableHead>
          <TableHead className="min-w-[7rem] text-right">Invested</TableHead>
          <TableHead className="min-w-[7.5rem] text-right">Current value</TableHead>
          <TableHead className="min-w-[7rem] text-right">Gain</TableHead>
          {actions ? <TableHead className="w-20 text-right">Actions</TableHead> : null}
        </TableRow>
      </TableHeader>

      <TableBody>
        {rows.map((row) => {
          const ret = computeReturns(Number(row.invested_amount), Number(row.current_value));
          return (
            <TableRow key={row.id} className="hover:bg-secondary/40">
              <TableCell>
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="font-medium leading-snug">{row.issuer}</span>
                  <span className="num text-[0.6875rem] text-muted-foreground sm:hidden">
                    {formatDate(row.maturity_date)} · {timeToMaturity(row.maturity_date)}
                  </span>
                </div>
              </TableCell>
              <TableCell className="num text-right font-medium">
                {formatRate(Number(row.coupon_rate))}
              </TableCell>
              <TableCell className="hidden sm:table-cell">
                <div className="flex flex-col gap-0.5">
                  <span className="num text-[0.8125rem]">{formatDate(row.maturity_date)}</span>
                  <span className="num text-[0.6875rem] text-muted-foreground">
                    {timeToMaturity(row.maturity_date)} remaining
                  </span>
                </div>
              </TableCell>
              <TableCell className="text-right text-[0.8125rem] text-muted-foreground">
                <Money value={Number(row.invested_amount)} />
              </TableCell>
              <TableCell className="text-right font-medium">
                <Money value={Number(row.current_value)} />
              </TableCell>
              <TableCell className="text-right">
                <Delta percent={ret.percent} />
              </TableCell>
              {actions ? (
                <TableCell className="text-right">{actions(row)}</TableCell>
              ) : null}
            </TableRow>
          );
        })}
      </TableBody>

      <TableFooter>
        <TableRow className="hover:bg-transparent">
          <TableCell className="text-[0.8125rem] font-semibold">
            {rows.length} {rows.length === 1 ? "position" : "positions"}
          </TableCell>
          <TableCell />
          <TableCell className="hidden sm:table-cell" />
          <TableCell className="text-right text-[0.8125rem]">
            <Money value={invested} />
          </TableCell>
          <TableCell className="text-right font-semibold">
            <Money value={current} />
          </TableCell>
          <TableCell className="text-right">
            <Delta percent={totals.percent} />
          </TableCell>
          {actions ? <TableCell /> : null}
        </TableRow>
      </TableFooter>
    </Table>
  );
}
