"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileText, Loader2, Lock, Trash2, Upload } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  ActiveFilters,
  FilterBar,
  FilterGroup,
  FilterRow,
  FilterSelect,
  ResultCount,
  SearchField,
  type ActiveFilter,
} from "@/components/ui/filter-bar";
import {
  ReportUploadDialog,
  type UploadClientOption,
} from "@/components/admin/report-upload-dialog";
import { deleteReportAction } from "@/server/actions/reports";
import { formatBytes, formatDate } from "@/lib/format";
import {
  REPORT_CATEGORY_LABELS,
  type ReportCategoryKey,
} from "@/lib/validations";
import type { DocumentRow } from "@/lib/admin-documents";

const CATEGORY_OPTIONS = [
  { value: "all", label: "Any type" },
  ...(Object.keys(REPORT_CATEGORY_LABELS) as ReportCategoryKey[]).map((key) => ({
    value: key,
    label: REPORT_CATEGORY_LABELS[key],
  })),
];

const ACCESS_OPTIONS = [
  { value: "all", label: "Any access" },
  { value: "downloadable", label: "Downloadable" },
  { value: "locked", label: "Locked for client" },
];

export function DocumentsLibrary({
  rows,
  clients,
}: {
  rows: DocumentRow[];
  clients: UploadClientOption[];
}) {
  const router = useRouter();
  const [query, setQuery] = React.useState("");
  const [client, setClient] = React.useState("all");
  const [category, setCategory] = React.useState("all");
  const [year, setYear] = React.useState("all");
  const [access, setAccess] = React.useState("all");
  const [uploadOpen, setUploadOpen] = React.useState(false);
  const [pendingDelete, setPendingDelete] = React.useState<DocumentRow | null>(null);
  const [deleting, startDelete] = React.useTransition();

  const yearOptions = React.useMemo(
    () => [
      { value: "all", label: "Any year" },
      ...[...new Set(rows.map((r) => r.financial_year))]
        .sort((a, b) => b.localeCompare(a))
        .map((fy) => ({ value: fy, label: fy })),
    ],
    [rows],
  );

  const clientOptions = React.useMemo(
    () => [
      { value: "all", label: "All clients" },
      ...clients.map((c) => ({ value: c.id, label: c.full_name })),
    ],
    [clients],
  );

  const filtered = React.useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (
        needle &&
        ![row.title, row.client_name, row.client_email, row.note ?? ""].some((field) =>
          field.toLowerCase().includes(needle),
        )
      ) {
        return false;
      }
      if (client !== "all" && row.client_id !== client) return false;
      if (category !== "all" && row.category !== category) return false;
      if (year !== "all" && row.financial_year !== year) return false;
      if (access === "downloadable" && !row.client_can_download) return false;
      if (access === "locked" && row.client_can_download) return false;
      return true;
    });
  }, [rows, query, client, category, year, access]);

  const activeFilters: ActiveFilter[] = [];
  if (query.trim())
    activeFilters.push({ key: "q", label: `“${query.trim()}”`, onClear: () => setQuery("") });
  if (client !== "all")
    activeFilters.push({
      key: "client",
      label: clientOptions.find((o) => o.value === client)?.label ?? "Client",
      onClear: () => setClient("all"),
    });
  if (category !== "all")
    activeFilters.push({
      key: "category",
      label: CATEGORY_OPTIONS.find((o) => o.value === category)?.label ?? "Type",
      onClear: () => setCategory("all"),
    });
  if (year !== "all")
    activeFilters.push({ key: "year", label: year, onClear: () => setYear("all") });
  if (access !== "all")
    activeFilters.push({
      key: "access",
      label: ACCESS_OPTIONS.find((o) => o.value === access)?.label ?? "Access",
      onClear: () => setAccess("all"),
    });

  function clearAll() {
    setQuery("");
    setClient("all");
    setCategory("all");
    setYear("all");
    setAccess("all");
  }

  function handleDelete() {
    const doc = pendingDelete;
    if (!doc) return;

    startDelete(async () => {
      const result = await deleteReportAction({ reportId: doc.id });
      if (!result.ok) {
        toast.error("Document not removed", { description: result.error });
        return;
      }
      toast.success("Document removed", {
        description: `${doc.title} is no longer in ${doc.client_name}'s portal.`,
      });
      setPendingDelete(null);
      router.refresh();
    });
  }

  return (
    <>
      <FilterBar>
        <FilterRow>
          <FilterGroup>
            <SearchField
              value={query}
              onChange={setQuery}
              label="Search documents"
              placeholder="Title, client or note"
            />
            <FilterSelect
              id="doc-client"
              label="Filter by client"
              value={client}
              options={clientOptions}
              onChange={setClient}
            />
            <FilterSelect
              id="doc-category"
              label="Filter by document type"
              value={category}
              options={CATEGORY_OPTIONS}
              onChange={setCategory}
            />
            <FilterSelect
              id="doc-year"
              label="Filter by financial year"
              value={year}
              options={yearOptions}
              onChange={setYear}
            />
            <FilterSelect
              id="doc-access"
              label="Filter by client download access"
              value={access}
              options={ACCESS_OPTIONS}
              onChange={setAccess}
            />
          </FilterGroup>

          <div className="flex items-center gap-3">
            <ResultCount shown={filtered.length} total={rows.length} noun="document" />
            <Button size="sm" onClick={() => setUploadOpen(true)}>
              <Upload className="size-4" aria-hidden />
              Upload
            </Button>
          </div>
        </FilterRow>

        <ActiveFilters filters={activeFilters} onClearAll={clearAll} />
      </FilterBar>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={rows.length === 0 ? "No documents published yet" : "No matching documents"}
          description={
            rows.length === 0
              ? "Upload a statement or tax return file and it appears in that client's portal straight away."
              : "Widen the filters, or clear them to see every document again."
          }
          action={
            rows.length === 0 ? (
              <Button size="sm" onClick={() => setUploadOpen(true)}>
                <Upload className="size-4" aria-hidden />
                Upload a document
              </Button>
            ) : (
              <Button variant="secondary" size="sm" onClick={clearAll}>
                Clear filters
              </Button>
            )
          }
        />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-secondary/50">
                <TableHead className="min-w-[18rem]">Document</TableHead>
                <TableHead className="min-w-[11rem]">Client</TableHead>
                <TableHead className="min-w-[8rem]">Type</TableHead>
                <TableHead className="num min-w-[6.5rem]">Year</TableHead>
                <TableHead className="hidden min-w-[5.5rem] text-right md:table-cell">
                  Size
                </TableHead>
                <TableHead className="hidden min-w-[7rem] text-right lg:table-cell">
                  Published
                </TableHead>
                <TableHead className="w-12 text-right">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {filtered.map((doc) => (
                <TableRow key={doc.id} className="transition-colors hover:bg-secondary/60">
                  <TableCell>
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span
                        aria-hidden
                        className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-md bg-secondary text-muted-foreground"
                      >
                        <FileText className="size-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-[0.8125rem] font-medium">{doc.title}</p>
                        {doc.note ? (
                          <p className="truncate text-[0.6875rem] text-muted-foreground">
                            {doc.note}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </TableCell>

                  <TableCell>
                    <Link
                      href={`/admin/customers/${doc.client_id}`}
                      className="group block min-w-0"
                    >
                      <span className="block truncate text-[0.8125rem] font-medium underline-offset-2 group-hover:underline">
                        {doc.client_name}
                      </span>
                      <span className="num block truncate text-[0.6875rem] text-muted-foreground">
                        {doc.client_email}
                      </span>
                    </Link>
                  </TableCell>

                  <TableCell>
                    <Badge variant={doc.category === "returns" ? "info" : "outline"}>
                      {REPORT_CATEGORY_LABELS[doc.category]}
                    </Badge>
                  </TableCell>

                  <TableCell className="num text-[0.8125rem]">
                    <span className="flex items-center gap-1.5">
                      {doc.financial_year}
                      {!doc.client_can_download ? (
                        <Tooltip delayDuration={200}>
                          <TooltipTrigger asChild>
                            <Lock className="size-3 text-warning" aria-hidden />
                          </TooltipTrigger>
                          <TooltipContent>
                            {doc.client_name} can see this title but cannot download it —
                            their Report downloads permission is off.
                          </TooltipContent>
                        </Tooltip>
                      ) : null}
                    </span>
                  </TableCell>

                  <TableCell className="num hidden text-right text-[0.8125rem] text-muted-foreground md:table-cell">
                    {formatBytes(doc.file_size)}
                  </TableCell>

                  <TableCell className="num hidden text-right text-[0.8125rem] text-muted-foreground lg:table-cell">
                    {formatDate(doc.created_at)}
                  </TableCell>

                  <TableCell className="text-right">
                    <Tooltip delayDuration={200}>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setPendingDelete(doc)}
                          aria-label={`Remove ${doc.title}`}
                          className="hover:bg-loss-subtle hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" aria-hidden />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>Remove document</TooltipContent>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <ReportUploadDialog
        open={uploadOpen}
        onOpenChange={setUploadOpen}
        clients={clients}
        fixedClientId={client !== "all" ? client : undefined}
      />

      <Dialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => !open && !deleting && setPendingDelete(null)}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Remove this document?</DialogTitle>
            <DialogDescription>
              {pendingDelete ? (
                <>
                  <span className="font-medium text-foreground">{pendingDelete.title}</span>{" "}
                  will be deleted from storage and will disappear from{" "}
                  {pendingDelete.client_name}&rsquo;s portal. This cannot be undone.
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="secondary"
              onClick={() => setPendingDelete(null)}
              disabled={deleting}
            >
              Keep it
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={deleting}>
              {deleting ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Removing…
                </>
              ) : (
                <>
                  <Trash2 className="size-4" aria-hidden />
                  Remove document
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
