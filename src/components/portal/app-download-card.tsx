import { Apple, Play, Smartphone } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { QrCode } from "@/components/portal/qr-code";
import { cn } from "@/lib/utils";

/**
 * Companion market app.
 *
 * Store links come from firm settings (Settings → Mobile app links), falling
 * back to build-time env vars. Nothing here pretends to work: with no link
 * configured the buttons render inert and the QR panel says so, because a
 * scannable-looking square that resolves nowhere is worse than an honest blank.
 */
export interface AppLinks {
  ios: string | null;
  android: string | null;
}

export function resolveAppLinks(settings: {
  ios_app_url: string | null;
  android_app_url: string | null;
}): AppLinks {
  return {
    ios: settings.ios_app_url ?? process.env.NEXT_PUBLIC_APP_STORE_URL ?? null,
    android: settings.android_app_url ?? process.env.NEXT_PUBLIC_PLAY_STORE_URL ?? null,
  };
}

function StoreLink({
  href,
  icon: Icon,
  label,
  sublabel,
}: {
  href: string | null;
  icon: typeof Apple;
  label: string;
  sublabel: string;
}) {
  const content = (
    <>
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="flex min-w-0 flex-col text-left leading-tight">
        <span className="text-[0.625rem] text-current/70">{sublabel}</span>
        <span className="truncate text-[0.8125rem] font-medium">{label}</span>
      </span>
    </>
  );

  const base =
    "flex flex-1 items-center gap-2 rounded-md border px-2.5 py-2 transition-all duration-150";

  if (!href) {
    return (
      <span
        className={cn(base, "cursor-default border-white/15 text-white/45")}
        title="Store link not configured yet"
        aria-disabled="true"
      >
        {content}
      </span>
    );
  }

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        base,
        "border-white/20 text-white hover:-translate-y-px hover:border-white/40 hover:bg-white/10",
      )}
    >
      {content}
    </a>
  );
}

export async function AppDownloadCard({
  links,
  className,
}: {
  links: AppLinks;
  className?: string;
}) {
  // One QR when a single store is configured; the Android link wins when both
  // are, because Play handles iOS visitors gracefully and a single square keeps
  // the compact card readable. The full page shows both.
  const qrTarget = links.android ?? links.ios;

  return (
    <Card className={cn("overflow-hidden border-transparent bg-chrome", className)}>
      <CardContent className="flex flex-col gap-4 pt-5 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1 space-y-2.5">
          <span className="inline-flex items-center gap-1.5 rounded border border-white/20 px-1.5 py-0.5 text-[0.625rem] font-medium uppercase tracking-[0.06em] text-white/70">
            <Smartphone className="size-3" aria-hidden />
            Companion app
          </span>
          <h3 className="text-[0.9375rem] font-semibold leading-snug text-white">
            Track the markets on your phone
          </h3>
          <p className="text-[0.75rem] leading-relaxed text-white/60">
            Live index levels, watchlists and folio valuations from the same
            Vardhman Investment account.
          </p>

          <div className="flex flex-col gap-2 pt-1 sm:flex-row">
            <StoreLink
              href={links.ios}
              icon={Apple}
              sublabel="Download on the"
              label="App Store"
            />
            <StoreLink
              href={links.android}
              icon={Play}
              sublabel="Get it on"
              label="Google Play"
            />
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-center gap-1.5">
          {qrTarget ? (
            <>
              <div className="rounded-md bg-white p-2">
                <QrCode
                  value={qrTarget}
                  size={88}
                  label={`QR code linking to ${qrTarget}`}
                />
              </div>
              <p className="text-[0.625rem] text-white/45">Scan to install</p>
            </>
          ) : (
            <>
              <div
                className="flex size-24 items-center justify-center rounded-md border border-dashed border-white/25 bg-white/5 text-center"
                role="img"
                aria-label="No QR code: no store link has been configured yet."
              >
                <span className="px-2 text-[0.625rem] leading-tight text-white/50">
                  Store link
                  <br />
                  not set
                </span>
              </div>
              <p className="text-[0.625rem] text-white/40">Ask your adviser</p>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
