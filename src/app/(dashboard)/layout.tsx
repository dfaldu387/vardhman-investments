import { requireSession } from "@/lib/auth";
import { fetchIndexQuotes } from "@/lib/market";
import { AppShell } from "@/components/shell/app-shell";
import { MarketTicker } from "@/components/shell/market-ticker";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { profile } = await requireSession();
  const snapshot = await fetchIndexQuotes();

  return (
    <AppShell
      profile={{
        full_name: profile.full_name,
        email: profile.email,
        role: profile.role,
      }}
      ticker={<MarketTicker initial={snapshot} />}
    >
      {children}
    </AppShell>
  );
}
