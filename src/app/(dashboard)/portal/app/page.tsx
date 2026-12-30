import type { Metadata } from "next";
import { Apple, Play, Shield, Smartphone, Wifi } from "lucide-react";
import { requireClient } from "@/lib/auth";
import { getAppSettings } from "@/lib/settings";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { QrCode } from "@/components/portal/qr-code";
import { resolveAppLinks } from "@/components/portal/app-download-card";

export const metadata: Metadata = { title: "Mobile app" };

function StorePanel({
  href,
  icon: Icon,
  store,
  platform,
}: {
  href: string | null;
  icon: typeof Apple;
  store: string;
  platform: string;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[var(--radius-card)] border border-border bg-card-raised p-5 text-center">
      <span className="flex size-9 items-center justify-center rounded-full bg-primary-subtle text-primary">
        <Icon className="size-4" aria-hidden />
      </span>
      <div>
        <p className="text-[0.875rem] font-semibold">{store}</p>
        <p className="text-[0.75rem] text-muted-foreground">{platform}</p>
      </div>

      {href ? (
        <>
          <div className="rounded-md border border-border bg-white p-2">
            <QrCode value={href} size={116} label={`QR code linking to ${store}`} />
          </div>
          <Button asChild size="sm" variant="secondary" className="w-full">
            <a href={href} target="_blank" rel="noopener noreferrer">
              Open {store}
            </a>
          </Button>
          <p className="text-[0.6875rem] text-muted-foreground">
            Scan with your phone camera, or open the link on the device itself.
          </p>
        </>
      ) : (
        <>
          <div className="flex size-[132px] items-center justify-center rounded-md border border-dashed border-border-strong bg-secondary px-3 text-center">
            <p className="text-[0.6875rem] leading-relaxed text-muted-foreground">
              No {store} link has been published yet.
            </p>
          </div>
          <Button size="sm" variant="secondary" className="w-full" disabled>
            Not available yet
          </Button>
        </>
      )}
    </div>
  );
}

export default async function PortalAppPage() {
  await requireClient();
  const settings = await getAppSettings();
  const links = resolveAppLinks(settings);
  const anyLink = Boolean(links.ios || links.android);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mobile app"
        description="Install the Vardhman markets app to follow index levels and your folio valuations on the move."
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <StorePanel
          href={links.ios}
          icon={Apple}
          store="App Store"
          platform="iPhone and iPad"
        />
        <StorePanel
          href={links.android}
          icon={Play}
          store="Google Play"
          platform="Android phones and tablets"
        />
      </div>

      {!anyLink ? (
        <p className="rounded-md border border-border bg-secondary/70 px-4 py-3 text-[0.8125rem] leading-relaxed text-muted-foreground">
          The store listings have not been published yet, so the links above are
          inactive. Write to{" "}
          <a
            href={`mailto:${settings.support_email}`}
            className="num font-medium text-primary underline-offset-2 hover:underline"
          >
            {settings.support_email}
          </a>{" "}
          and we will let you know as soon as the app is available.
        </p>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>What the app covers</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          {[
            {
              icon: Wifi,
              title: "Index levels",
              body: "Nifty 50, Sensex and Bank Nifty through the trading session.",
            },
            {
              icon: Smartphone,
              title: "Your folios",
              body: "The same valuations as this portal, with the same permissions.",
            },
            {
              icon: Shield,
              title: "Same sign-in",
              body: "Your portal e-mail and password. Nothing extra to set up.",
            },
          ].map((feature) => (
            <div key={feature.title} className="flex items-start gap-2.5">
              <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-secondary text-muted-foreground">
                <feature.icon className="size-3.5" aria-hidden />
              </span>
              <div>
                <p className="text-[0.8125rem] font-medium">{feature.title}</p>
                <p className="mt-0.5 text-[0.75rem] leading-relaxed text-muted-foreground">
                  {feature.body}
                </p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
