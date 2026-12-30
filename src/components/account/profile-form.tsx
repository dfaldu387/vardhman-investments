"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { updateProfileAction } from "@/server/actions/account";

export function ProfileForm({
  fullName,
  phone,
}: {
  fullName: string;
  phone: string | null;
}) {
  const router = useRouter();
  const [name, setName] = React.useState(fullName);
  const [tel, setTel] = React.useState(phone ?? "");
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [saved, setSaved] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  const dirty = name !== fullName || tel !== (phone ?? "");

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setErrors({});

    startTransition(async () => {
      const result = await updateProfileAction({ fullName: name, phone: tel });

      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setFormError(result.error);
        return;
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
      toast.success("Details saved");
      router.refresh();
    });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {formError ? (
        <p
          role="alert"
          className="rounded-md border border-destructive/25 bg-loss-subtle px-3 py-2 text-[0.8125rem] text-destructive"
        >
          {formError}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="profile-name">Full name</Label>
          <Input
            id="profile-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoComplete="name"
            required
            aria-invalid={Boolean(errors.fullName)}
          />
          {errors.fullName ? (
            <p className="text-xs text-destructive">{errors.fullName}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="profile-phone">Phone</Label>
          <Input
            id="profile-phone"
            type="tel"
            value={tel}
            onChange={(e) => setTel(e.target.value)}
            placeholder="+91 98250 00000"
            autoComplete="tel"
            className="num"
            aria-invalid={Boolean(errors.phone)}
          />
          {errors.phone ? (
            <p className="text-xs text-destructive">{errors.phone}</p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Used only for account contact. Never shown to other clients.
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending || !dirty}>
          {pending ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden />
              Saving…
            </>
          ) : (
            "Save changes"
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
