"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileUp, Loader2, Paperclip, Upload, X } from "lucide-react";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { uploadReportAction } from "@/server/actions/reports";
import { financialYearOptions, formatBytes } from "@/lib/format";
import {
  ACCEPTED_REPORT_EXTENSIONS,
  MAX_REPORT_BYTES,
  REPORT_CATEGORY_HINTS,
  REPORT_CATEGORY_LABELS,
  type ReportCategoryKey,
} from "@/lib/validations";
import { cn } from "@/lib/utils";

export interface UploadClientOption {
  id: string;
  full_name: string;
  email: string;
}

interface ReportUploadDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  clients: UploadClientOption[];
  /** Locks the client field — used from a single client's workspace. */
  fixedClientId?: string;
  onUploaded?: () => void;
}

const CATEGORIES = Object.keys(REPORT_CATEGORY_LABELS) as ReportCategoryKey[];
const YEARS = financialYearOptions(6);

/** Sensible default titles so the owner rarely has to type one. */
const TITLE_SUGGESTION: Record<ReportCategoryKey, string> = {
  returns: "Income Tax Return — ITR Acknowledgement",
  statement: "Annual Portfolio Statement",
  capital_gains: "Capital Gains Statement",
  tax_proof: "ELSS Tax Proof Summary",
  other: "",
};

export function ReportUploadDialog({
  open,
  onOpenChange,
  clients,
  fixedClientId,
  onUploaded,
}: ReportUploadDialogProps) {
  const router = useRouter();
  const inputRef = React.useRef<HTMLInputElement>(null);

  const [clientId, setClientId] = React.useState(fixedClientId ?? "");
  const [financialYear, setFinancialYear] = React.useState(YEARS[0]);
  const [category, setCategory] = React.useState<ReportCategoryKey>("returns");
  const [title, setTitle] = React.useState(TITLE_SUGGESTION.returns);
  const [titleTouched, setTitleTouched] = React.useState(false);
  const [note, setNote] = React.useState("");
  const [file, setFile] = React.useState<File | null>(null);
  const [dragging, setDragging] = React.useState(false);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [pending, startTransition] = React.useTransition();

  React.useEffect(() => {
    if (!open) return;
    setClientId(fixedClientId ?? "");
    setFinancialYear(YEARS[0]);
    setCategory("returns");
    setTitle(TITLE_SUGGESTION.returns);
    setTitleTouched(false);
    setNote("");
    setFile(null);
    setErrors({});
    setFormError(null);
  }, [open, fixedClientId]);

  function pickCategory(next: ReportCategoryKey) {
    setCategory(next);
    if (!titleTouched) setTitle(TITLE_SUGGESTION[next]);
  }

  function acceptFile(next: File | null) {
    setFile(next);
    setErrors((prev) => {
      if (!prev.file) return prev;
      const copy = { ...prev };
      delete copy.file;
      return copy;
    });
  }

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    if (!clientId) {
      setErrors({ clientId: "Choose which client this belongs to." });
      return;
    }
    if (!file) {
      setErrors({ file: "Choose a file to upload." });
      return;
    }

    const payload = new FormData();
    payload.set("clientId", clientId);
    payload.set("financialYear", financialYear);
    payload.set("title", title);
    payload.set("category", category);
    if (note.trim()) payload.set("note", note.trim());
    payload.set("file", file);

    startTransition(async () => {
      const result = await uploadReportAction(payload);

      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setFormError(result.error);
        return;
      }

      const name = clients.find((c) => c.id === clientId)?.full_name ?? "the client";
      toast.success("Document published", {
        description: `${title} · ${financialYear} — now visible to ${name}.`,
      });
      onOpenChange(false);
      onUploaded?.();
      router.refresh();
    });
  }

  const client = clients.find((c) => c.id === clientId);

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Publish a document</DialogTitle>
          <DialogDescription>
            The file lands in the client&rsquo;s portal immediately. They can only
            download it while their <span className="font-medium text-foreground">Report downloads</span>{" "}
            permission is on — the title stays visible either way.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={submit} noValidate className="contents">
          <DialogBody className="space-y-4">
            {formError ? (
              <p
                role="alert"
                className="rounded-md border border-destructive/25 bg-loss-subtle px-3 py-2 text-[0.8125rem] text-destructive"
              >
                {formError}
              </p>
            ) : null}

            {!fixedClientId ? (
              <div className="space-y-1.5">
                <Label htmlFor="upload-client">Client</Label>
                <Select value={clientId} onValueChange={setClientId}>
                  <SelectTrigger id="upload-client" aria-invalid={Boolean(errors.clientId)}>
                    <SelectValue placeholder="Select a client" />
                  </SelectTrigger>
                  <SelectContent>
                    {clients.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.full_name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.clientId ? (
                  <p className="text-xs text-destructive">{errors.clientId}</p>
                ) : client ? (
                  <p className="num text-xs text-muted-foreground">{client.email}</p>
                ) : null}
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="upload-category">Document type</Label>
                <Select
                  value={category}
                  onValueChange={(v) => pickCategory(v as ReportCategoryKey)}
                >
                  <SelectTrigger id="upload-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((key) => (
                      <SelectItem key={key} value={key}>
                        {REPORT_CATEGORY_LABELS[key]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {REPORT_CATEGORY_HINTS[category]}
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="upload-fy">Financial year</Label>
                <Select value={financialYear} onValueChange={setFinancialYear}>
                  <SelectTrigger id="upload-fy" className="num">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {YEARS.map((fy) => (
                      <SelectItem key={fy} value={fy}>
                        {fy}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {errors.financialYear ? (
                  <p className="text-xs text-destructive">{errors.financialYear}</p>
                ) : null}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="upload-title">Title</Label>
              <Input
                id="upload-title"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setTitleTouched(true);
                }}
                placeholder="Income Tax Return — ITR-2 Acknowledgement"
                required
                aria-invalid={Boolean(errors.title)}
              />
              {errors.title ? (
                <p className="text-xs text-destructive">{errors.title}</p>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Shown to the client exactly as written.
                </p>
              )}
            </div>

            {/* Drop zone */}
            <div className="space-y-1.5">
              <Label htmlFor="upload-file">File</Label>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  const dropped = e.dataTransfer.files?.[0];
                  if (dropped) acceptFile(dropped);
                }}
                className={cn(
                  "rounded-md border border-dashed px-4 py-5 text-center transition-colors",
                  dragging
                    ? "border-primary bg-primary-subtle"
                    : errors.file
                      ? "border-destructive/50 bg-loss-subtle"
                      : "border-border-strong bg-secondary/50 hover:border-primary/50",
                )}
              >
                {file ? (
                  <div className="flex items-center gap-3 text-left">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-card text-muted-foreground">
                      <Paperclip className="size-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[0.8125rem] font-medium">
                        {file.name}
                      </span>
                      <span className="num block text-xs text-muted-foreground">
                        {formatBytes(file.size)}
                      </span>
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => {
                        acceptFile(null);
                        if (inputRef.current) inputRef.current.value = "";
                      }}
                      aria-label="Remove the selected file"
                    >
                      <X className="size-4" aria-hidden />
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <FileUp className="mx-auto size-5 text-muted-foreground" aria-hidden />
                    <p className="text-[0.8125rem] text-muted-foreground">
                      Drag a file here, or{" "}
                      <button
                        type="button"
                        onClick={() => inputRef.current?.click()}
                        className="font-medium text-primary underline-offset-2 hover:underline"
                      >
                        browse
                      </button>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      PDF, image, spreadsheet or CSV · up to{" "}
                      {Math.round(MAX_REPORT_BYTES / 1024 / 1024)} MB
                    </p>
                  </div>
                )}

                <input
                  ref={inputRef}
                  id="upload-file"
                  type="file"
                  className="sr-only"
                  accept={ACCEPTED_REPORT_EXTENSIONS}
                  onChange={(e) => acceptFile(e.target.files?.[0] ?? null)}
                />
              </div>
              {errors.file ? <p className="text-xs text-destructive">{errors.file}</p> : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="upload-note">Note for the client (optional)</Label>
              <Input
                id="upload-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Filed on 18 Jul. Refund expected within 4 weeks."
                maxLength={500}
              />
              {errors.note ? <p className="text-xs text-destructive">{errors.note}</p> : null}
            </div>
          </DialogBody>

          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={pending || !file}>
              {pending ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Publishing…
                </>
              ) : (
                <>
                  <Upload className="size-4" aria-hidden />
                  Publish document
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
