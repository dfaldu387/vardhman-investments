import type { Metadata } from "next";
import { BadgeIndianRupee, LineChart, Lock } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";
import { ThemeToggle } from "@/components/shell/theme-toggle";
import { BrandLockup } from "@/components/shell/brand";

export const metadata: Metadata = {
  title: "Sign in",
};

/**
 * `/` is the authentication screen — there is no public marketing surface.
 * Middleware sends signed-in users straight to their portal, so this page only
 * ever renders for anonymous visitors.
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const isDemo = process.env.NODE_ENV !== "production";

  return (
    <div className="grid min-h-svh lg:grid-cols-[1.05fr_1fr]">
      {/* Context panel — brand and scope, not marketing copy. */}
      <aside className="relative hidden flex-col justify-between bg-chrome px-10 py-12 text-chrome-foreground lg:flex">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden
            className="flex size-8 items-center justify-center rounded-md bg-white/10 text-[0.8125rem] font-semibold"
          >
            VI
          </span>
          <span className="flex flex-col">
            <span className="text-[0.9375rem] font-semibold leading-tight tracking-tight">
              Vardhman Investment
            </span>
            <span className="text-[0.6875rem] leading-tight text-white/55">
              Wealth &amp; mutual funds
            </span>
          </span>
        </div>

        <div className="max-w-md space-y-8">
          <h2 className="text-[1.75rem] font-semibold leading-snug tracking-tight">
            Your consolidated portfolio — mutual funds and fixed income, in one
            statement.
          </h2>

          <ul className="space-y-4 text-[0.875rem] text-white/70">
            <li className="flex items-start gap-3">
              <BadgeIndianRupee className="mt-0.5 size-4 shrink-0 text-white/50" aria-hidden />
              <span>
                CAMS and KFintech folios reconciled alongside bonds and
                debentures.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <LineChart className="mt-0.5 size-4 shrink-0 text-white/50" aria-hidden />
              <span>
                Valuation, absolute return and XIRR on every folio you hold.
              </span>
            </li>
            <li className="flex items-start gap-3">
              <Lock className="mt-0.5 size-4 shrink-0 text-white/50" aria-hidden />
              <span>
                Access is scoped per client and enforced in the database, not
                just the interface.
              </span>
            </li>
          </ul>
        </div>

        <p className="text-[0.6875rem] leading-relaxed text-white/40">
          AMFI-registered mutual fund distributor. Mutual fund investments are
          subject to market risk; read all scheme-related documents carefully.
        </p>
      </aside>

      {/* Credentials */}
      <main className="flex items-center justify-center bg-canvas px-4 py-10 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center justify-between gap-3">
            <span className="lg:invisible">
              <BrandLockup />
            </span>
            <ThemeToggle />
          </div>

          <div className="mb-6 space-y-1">
            <h1 className="text-xl font-semibold tracking-tight">Sign in</h1>
            <p className="text-[0.8125rem] text-muted-foreground">
              Use the credentials issued by your relationship manager.
            </p>
          </div>

          <LoginForm next={next} />

          {isDemo ? (
            <div className="mt-6 rounded-[var(--radius-card)] border border-dashed border-border-strong bg-card p-3.5">
              <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                Demo accounts
              </p>
              <dl className="mt-2 space-y-1.5 text-[0.75rem]">
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted-foreground">Owner</dt>
                  <dd className="num truncate font-medium">admin@vardhmaninvestment.in</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted-foreground">Investor</dt>
                  <dd className="num truncate font-medium">arjun.mehta@example.in</dd>
                </div>
                <div className="flex items-baseline justify-between gap-3">
                  <dt className="text-muted-foreground">Password</dt>
                  <dd className="num font-medium">Vardhman@2026</dd>
                </div>
              </dl>
              <p className="mt-2 text-[0.6875rem] leading-relaxed text-muted-foreground">
                Shown in development only. Seed them with{" "}
                <code className="rounded bg-secondary px-1 py-px">npm run db:seed</code>.
              </p>
            </div>
          ) : null}

          <p className="mt-8 text-[0.6875rem] leading-relaxed text-muted-foreground">
            Having trouble signing in? Contact Vardhman Investment on{" "}
            <a
              href="mailto:support@vardhmaninvestment.in"
              className="font-medium text-primary underline-offset-2 hover:underline"
            >
              support@vardhmaninvestment.in
            </a>
            .
          </p>
        </div>
      </main>
    </div>
  );
}
