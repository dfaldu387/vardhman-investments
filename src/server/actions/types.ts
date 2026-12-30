export type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export const NOT_AUTHORIZED: ActionResult<never> = {
  ok: false,
  error: "You are not authorised to perform this action.",
};
