"use client";

import * as React from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { updateClientPermissionAction } from "@/server/actions/permissions";
import { PERMISSION_LABELS, type PermissionKey } from "@/lib/validations";

interface PermissionSwitchProps {
  clientId: string;
  clientName: string;
  permissionKey: PermissionKey;
  checked: boolean;
  /** Renders the label beside the switch (used in the drawer, not the table). */
  withLabel?: boolean;
  description?: string;
  onChanged?: (key: PermissionKey, value: boolean) => void;
  className?: string;
}

export function PermissionSwitch({
  clientId,
  clientName,
  permissionKey,
  checked,
  withLabel = false,
  description,
  onChanged,
  className,
}: PermissionSwitchProps) {
  const [value, setValue] = React.useState(checked);
  const [pending, startTransition] = React.useTransition();

  // Keep in step when the server revalidates the row underneath us.
  React.useEffect(() => setValue(checked), [checked]);

  const id = `perm-${permissionKey}-${clientId}`;
  const label = PERMISSION_LABELS[permissionKey];

  function handleChange(next: boolean) {
    const previous = value;
    setValue(next); // optimistic

    startTransition(async () => {
      const result = await updateClientPermissionAction({
        clientId,
        key: permissionKey,
        value: next,
      });

      if (!result.ok) {
        setValue(previous);
        toast.error("Permission not saved", { description: result.error });
        return;
      }

      onChanged?.(permissionKey, next);
      toast.success(`${label} ${next ? "enabled" : "disabled"}`, {
        description: `${clientName}${
          next ? " can now see this section." : " no longer sees this section."
        }`,
      });
    });
  }

  const control = (
    <Switch
      id={id}
      checked={value}
      disabled={pending}
      onCheckedChange={handleChange}
      aria-label={withLabel ? undefined : `${label} for ${clientName}`}
      className={cn(pending && "opacity-70", className)}
    />
  );

  if (!withLabel) {
    // In the clients table a row click opens the drawer; the switch must not.
    return (
      <span
        onClick={(event) => event.stopPropagation()}
        onKeyDown={(event) => event.stopPropagation()}
        className="inline-flex"
      >
        {control}
      </span>
    );
  }

  return (
    <div className="flex items-start justify-between gap-4 py-2.5">
      <div className="min-w-0 space-y-0.5">
        <label htmlFor={id} className="block text-[0.8125rem] font-medium leading-tight">
          {label}
        </label>
        {description ? (
          <p className="text-[0.75rem] leading-relaxed text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {control}
    </div>
  );
}

export const PERMISSION_DESCRIPTIONS: Record<PermissionKey, string> = {
  view_mutual_funds:
    "Show CAMS and KFintech folios in the client portal and count them in portfolio totals.",
  view_bonds:
    "Show bonds and debentures in the client portal and count them in portfolio totals.",
  can_download_reports:
    "Allow statements to be downloaded. Titles stay visible either way.",
};
