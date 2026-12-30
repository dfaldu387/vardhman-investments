import type { Metadata } from "next";
import { requireSession } from "@/lib/auth";
import { getAppSettings } from "@/lib/settings";
import { PageHeader } from "@/components/shell/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ThemeChoice } from "@/components/shell/theme-toggle";
import { AppSettingsForm } from "@/components/account/app-settings-form";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { profile } = await requireSession();
  const isAdmin = profile.role === "admin";
  const settings = await getAppSettings();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description={
          isAdmin
            ? "Appearance, the defaults applied to new client accounts, and the links clients use to install the app."
            : "Appearance and the ways we can reach you."
        }
      />

      <Card>
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <p className="text-[0.8125rem] leading-relaxed text-muted-foreground">
            Applies to this browser only. &ldquo;System&rdquo; follows your device,
            including its automatic day and night switch.
          </p>
        </CardHeader>
        <CardContent>
          <ThemeChoice />
        </CardContent>
      </Card>

      {isAdmin ? (
        <Card>
          <CardHeader>
            <CardTitle>Firm settings</CardTitle>
            <p className="text-[0.8125rem] text-muted-foreground">
              Last changed {formatDate(settings.updated_at)}.
            </p>
          </CardHeader>
          <CardContent>
            <AppSettingsForm settings={settings} />
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Help and support</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-[0.8125rem] leading-relaxed text-muted-foreground">
            <p>
              For anything about your holdings, statements or portal access, write to{" "}
              <a
                href={`mailto:${settings.support_email}`}
                className="num font-medium text-primary underline-offset-2 hover:underline"
              >
                {settings.support_email}
              </a>
              .
            </p>
            <p>
              What you can see in the portal is set by your adviser. Your profile page
              lists the current position.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
