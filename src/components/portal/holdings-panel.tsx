"use client";

import * as React from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BondHoldingsTable, MfHoldingsTable } from "@/components/data/holdings-tables";
import type { BondHolding, MfHolding } from "@/types/database";

interface HoldingsPanelProps {
  mf: MfHolding[];
  bonds: BondHolding[];
  showMf: boolean;
  showBonds: boolean;
}

/**
 * Tabs appear only for the asset classes the client is permitted to see. With a
 * single permitted class the tab strip would be noise, so the table is titled
 * directly instead.
 */
export function HoldingsPanel({ mf, bonds, showMf, showBonds }: HoldingsPanelProps) {
  if (!showMf && !showBonds) return null;

  if (showMf && showBonds) {
    return (
      <Card className="overflow-hidden">
        <CardHeader className="border-b border-border pb-4">
          <Tabs defaultValue="mf">
            <div className="flex flex-col gap-2">
              <CardTitle>Holdings</CardTitle>
              <TabsList className="self-start">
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

            <TabsContent value="mf" className="-mx-5 mt-4 -mb-4">
              <MfHoldingsTable rows={mf} />
            </TabsContent>
            <TabsContent value="bonds" className="-mx-5 mt-4 -mb-4">
              <BondHoldingsTable rows={bonds} />
            </TabsContent>
          </Tabs>
        </CardHeader>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="border-b border-border">
        <CardTitle>{showMf ? "Mutual fund holdings" : "Bonds & debentures"}</CardTitle>
        <p className="text-[0.8125rem] text-muted-foreground">
          {showMf
            ? `${mf.length} ${mf.length === 1 ? "folio" : "folios"} across CAMS and KFintech.`
            : `${bonds.length} fixed income ${bonds.length === 1 ? "position" : "positions"}.`}
        </p>
      </CardHeader>
      <CardContent className="p-0">
        {showMf ? <MfHoldingsTable rows={mf} /> : <BondHoldingsTable rows={bonds} />}
      </CardContent>
    </Card>
  );
}
