import type { Metadata } from "next";
import Link from "next/link";
import {
  CalendarDays,
  CreditCard,
  Mail,
  Phone,
  ShieldCheck,
  User,
} from "lucide-react";
import { getClientPermissions, requireSession } from "@/lib/auth";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ProfileForm } from "@/components/account/profile-form";
import { formatDate, initials } from "@/lib/format";
import { PERMISSION_LABELS, type PermissionKey } from "@/lib/validations";
import { getAppSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Profile" };

const PERMISSION_KEYS: PermissionKey[] = [
  "view_mutual_funds",
  "view_bonds",
  "can_download_reports",
];

function Field({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: typeof Mail;
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="flex items-start gap-2.5">
      <Icon className="mt-[3px] size-4 shrink-0 text-muted-foreground" aria-hidden />
      <div className="min-w-0">
        <p className="text-[0.6875rem] font-medium uppercase tracking-[0.06em] text-muted-foreground">
          {label}
        </p>
        <p className="num mt-0.5 break-words text-[0.875rem]">{value}</p>
        {hint ? <p className="mt-0.5 text-[0.75rem] text-muted-foreground">{hint}</p> : null}
      </div>
    </div>
  );
}

export default async function ProfilePage() {
  const { profile } = await requireSession();
  const isAdmin = profile.role === "admin";
  const [permissions, settings] = await Promise.all([
    isAdmin
      ? Promise.resolve(null)
      : getClientPermissions(profile.id),
    getAppSettings(),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile"
        description="Your account details with Vardhman Investment."
      />

      <Card>
        <CardContent className="flex flex-wrap items-center gap-4 p-5">
          <span
            aria-hidden
            className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-base font-semibold text-primary"
          >
            {initials(profile.full_name)}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-semibold tracking-tight">
              {profile.full_name}
            </h2>
            <p className="num truncate text-[0.8125rem] text-muted-foreground">
              {profile.email}
            </p>
          </div>
          <Badge variant={isAdmin ? "navy" : "outline"} className="shrink-0">
            {isAdmin ? (
              <ShieldCheck className="size-3" aria-hidden />
            ) : (
              <User className="size-3" aria-hidden />
            )}
            {isAdmin ? "Owner" : "Investor"}
          </Badge>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Your details</CardTitle>
            <p className="text-[0.8125rem] text-muted-foreground">
              Keep your name and phone number current so we can reach you about your
              account.
            </p>
          </CardHeader>
          <CardContent>
            <ProfileForm fullName={profile.full_name} phone={profile.phone} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>On record</CardTitle>
            <p className="text-[0.8125rem] text-muted-foreground">
              Held as part of your KYC. Contact us to have any of these corrected.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <Field
              icon={Mail}
              label="E-mail"
              value={profile.email}
              hint="Your sign-in address. Contact us to change it."
            />
            <Field icon={Phone} label="Phone" value={profile.phone ?? "Not provided"} />
            <Field
              icon={CreditCard}
              label="PAN"
              value={profile.pan_masked ?? "Not on file"}
              hint="Stored masked — the full number is never held in this portal."
            />
            <Field
              icon={CalendarDays}
              label={isAdmin ? "Account opened" : "Client since"}
              value={formatDate(profile.created_at)}
            />
          </CardContent>
        </Card>
      </div>

      {!isAdmin && permissions ? (
        <Card>
          <CardHeader>
            <CardTitle>What you can see</CardTitle>
            <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">
              Your adviser sets these. If something you expect is missing, write to{" "}
              <a
                href={`mailto:${settings.support_email}`}
                className="num font-medium text-primary underline-offset-2 hover:underline"
              >
                {settings.support_email}
              </a>
              .
            </p>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-border rounded-md border border-border">
              {PERMISSION_KEYS.map((key) => (
                <li
                  key={key}
                  className="flex items-center justify-between gap-4 px-3 py-2.5 text-[0.8125rem]"
                >
                  <span>{PERMISSION_LABELS[key]}</span>
                  <Badge variant={permissions[key] ? "gain" : "warning"}>
                    {permissions[key] ? "Enabled" : "Not enabled"}
                  </Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div className="min-w-0">
            <p className="text-[0.875rem] font-medium">Appearance and preferences</p>
            <p className="text-[0.8125rem] text-muted-foreground">
              Theme{isAdmin ? ", default client access and app links" : ""} live in
              settings.
            </p>
          </div>
          <Button asChild variant="secondary" size="sm">
            <Link href="/settings">Open settings</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
