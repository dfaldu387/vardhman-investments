"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { updateAppSettingsAction } from "@/server/actions/account";
import { PERMISSION_LABELS } from "@/lib/validations";
import type { AppSettings } from "@/types/database";

/** Firm-wide settings. Owner-only — the page does not render this for a client. */
export function AppSettingsForm({ settings }: { settings: AppSettings }) {
  const router = useRouter();
  const [funds, setFunds] = React.useState(settings.default_view_mutual_funds);
  const [bonds, setBonds] = React.useState(settings.default_view_bonds);
  const [downloads, setDownloads] = React.useState(settings.default_can_download_reports);
  const [ios, setIos] = React.useState(settings.ios_app_url ?? "");
  const [android, setAndroid] = React.useState(settings.android_app_url ?? "");
  const [support, setSupport] = React.useState(settings.support_email);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [saved, setSaved] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  const dirty =
    funds !== settings.default_view_mutual_funds ||
    bonds !== settings.default_view_bonds ||
    downloads !== settings.default_can_download_reports ||
    ios !== (settings.ios_app_url ?? "") ||
    android !== (settings.android_app_url ?? "") ||
    support !== settings.support_email;

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setErrors({});

    startTransition(async () => {
      const result = await updateAppSettingsAction({
        defaultViewMutualFunds: funds,
        defaultViewBonds: bonds,
        defaultCanDownloadReports: downloads,
        iosAppUrl: ios,
        androidAppUrl: android,
        supportEmail: support,
      });

      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setFormError(result.error);
        return;
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      toast.success("Settings saved");
      router.refresh();
    });
  }

  const toggles = [
    {
      key: "view_mutual_funds" as const,
      checked: funds,
      set: setFunds,
      hint: "New clients can see their CAMS and KFintech folios.",
    },
    {
      key: "view_bonds" as const,
      checked: bonds,
      set: setBonds,
      hint: "New clients can see their bonds and debentures.",
    },
    {
      key: "can_download_reports" as const,
      checked: downloads,
      set: setDownloads,
      hint: "New clients can download the documents you publish.",
    },
  ];

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      {formError ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/25 bg-loss-subtle px-3 py-2 text-[0.8125rem] text-destructive"
        >
          {formError}
        </p>
      ) : null}

      <div>
        <h3 className="text-[0.8125rem] font-semibold">Default access for new clients</h3>
        <p className="mt-0.5 text-[0.8125rem] leading-relaxed text-muted-foreground">
          Applied when an account is provisioned. Existing clients are untouched —
          change those on the client&rsquo;s own page.
        </p>
        <div className="mt-3 divide-y divide-border rounded-md border border-border">
          {toggles.map((toggle) => (
            <div
              key={toggle.key}
              className="flex items-start justify-between gap-4 px-3 py-3"
            >
              <div className="min-w-0">
                <Label htmlFor={`default-${toggle.key}`} className="text-[0.8125rem]">
                  {PERMISSION_LABELS[toggle.key]}
                </Label>
                <p className="mt-0.5 text-[0.75rem] leading-relaxed text-muted-foreground">
                  {toggle.hint}
                </p>
              </div>
              <Switch
                id={`default-${toggle.key}`}
                checked={toggle.checked}
                onCheckedChange={toggle.set}
                aria-label={`${PERMISSION_LABELS[toggle.key]} on by default`}
              />
            </div>
          ))}
        </div>
      </div>

      <Separator />

      <div>
        <h3 className="text-[0.8125rem] font-semibold">Mobile app links</h3>
        <p className="mt-0.5 text-[0.8125rem] leading-relaxed text-muted-foreground">
          Paste the store listings for the markets app. The download card and its QR
          code stay inert until at least one link is set, so clients never meet a
          dead button.
        </p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="ios-url">App Store (iOS)</Label>
            <Input
              id="ios-url"
              type="url"
              inputMode="url"
              value={ios}
              onChange={(e) => setIos(e.target.value)}
              placeholder="https://apps.apple.com/in/app/…"
              aria-invalid={Boolean(errors.iosAppUrl)}
            />
            {errors.iosAppUrl ? (
              <p className="text-xs text-destructive">{errors.iosAppUrl}</p>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="android-url">Google Play (Android)</Label>
            <Input
              id="android-url"
              type="url"
              inputMode="url"
              value={android}
              onChange={(e) => setAndroid(e.target.value)}
              placeholder="https://play.google.com/store/apps/details?id=…"
              aria-invalid={Boolean(errors.androidAppUrl)}
            />
            {errors.androidAppUrl ? (
              <p className="text-xs text-destructive">{errors.androidAppUrl}</p>
            ) : null}
          </div>
        </div>
      </div>

      <Separator />

      <div className="space-y-1.5">
        <Label htmlFor="support-email">Support e-mail</Label>
        <Input
          id="support-email"
          type="email"
          value={support}
          onChange={(e) => setSupport(e.target.value)}
          className="num sm:max-w-sm"
          aria-invalid={Boolean(errors.supportEmail)}
        />
        {errors.supportEmail ? (
          <p className="text-xs text-destructive">{errors.supportEmail}</p>
        ) : (
          <p className="text-xs text-muted-foreground">
            Shown to clients wherever the portal offers help.
          </p>
        )}
      </div>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending || !dirty}>
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Saving…
            </>
          ) : (
            "Save settings"
          )}
        </Button>
        {saved ? (
          <span className="flex items-center gap-1.5 text-[0.8125rem] text-gain">
            <Check className="size-4" aria-hidden />
            Saved
          </span>
        ) : dirty ? (
          <span className="text-[0.8125rem] text-muted-foreground">Unsaved changes</span>
        ) : null}
      </div>
    </form>
  );
}
