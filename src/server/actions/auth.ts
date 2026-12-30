"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const credentialsSchema = z.object({
  email: z.string().trim().min(1, "Enter your e-mail address.").email("That e-mail does not look right."),
  password: z.string().min(1, "Enter your password."),
  next: z.string().optional(),
});

export interface SignInState {
  error?: string;
  fieldErrors?: { email?: string; password?: string };
}

/**
 * Password sign-in. The role redirect is decided here, on the server, from the
 * `profiles` row — never from anything the browser supplied.
 */
export async function signInAction(
  _prev: SignInState,
  formData: FormData,
): Promise<SignInState> {
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });

  if (!parsed.success) {
    const flat = parsed.error.flatten().fieldErrors;
    return {
      fieldErrors: {
        email: flat.email?.[0],
        password: flat.password?.[0],
      },
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    // Deliberately vague: do not reveal whether the address is registered.
    return { error: "Those credentials did not match an account." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", data.user.id)
    .maybeSingle();

  const home = profile?.role === "admin" ? "/admin" : "/portal";
  const requested = parsed.data.next;
  const target =
    requested && requested.startsWith(home) ? requested : home;

  revalidatePath("/", "layout");
  redirect(target);
}
