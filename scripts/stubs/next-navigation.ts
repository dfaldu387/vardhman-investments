/**
 * Stub for `next/navigation`, used by the verify scripts only.
 *
 * src/lib/auth.ts imports `redirect`, which drags Next's React Server
 * Components runtime into a plain Node process. Only the control-flow matters
 * here, so redirect throws the way Next's own does: a sentinel the caller can
 * recognise rather than a silent return, so a loader that bails out is visible
 * in a test instead of looking like a pass.
 */
export class RedirectError extends Error {
  constructor(public readonly to: string) {
    super(`redirect(${to})`);
    this.name = "RedirectError";
  }
}

export function redirect(to: string): never {
  throw new RedirectError(to);
}

export function notFound(): never {
  throw new Error("notFound()");
}

export const permanentRedirect = redirect;
