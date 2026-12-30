import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-md rounded-[var(--radius-card)] border border-border bg-card p-6 text-center shadow-card">
        <span className="mx-auto mb-3 flex size-10 items-center justify-center rounded-full bg-secondary text-muted-foreground">
          <FileQuestion className="size-5" aria-hidden />
        </span>
        <h1 className="text-base font-semibold tracking-tight">Page not found</h1>
        <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-muted-foreground">
          The page you asked for does not exist, or you no longer have access to
          it.
        </p>
        <Button asChild className="mt-5 w-full">
          <Link href="/">Back to sign in</Link>
        </Button>
      </div>
    </div>
  );
}
