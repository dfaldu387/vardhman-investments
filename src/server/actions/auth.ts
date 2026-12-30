"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { queryOne } from "@/lib/db";
import { getSession } from "@/lib/session";
import type { AppRole } from "@/types/database";

const credentialsSchema = z.object({
  email: z.string().trim().min(1, "Enter your e-mail address.").email("That e-mail does not look right."),
  password: z.string().min(1, "Enter your password."),
  next: z.string().optional(),
});

export interface SignInState {
  error?: string;
  fieldErrors?: { email?: string; password?: string };
}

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

  const user = await queryOne<{ id: string; password_hash: string; role: AppRole }>(
    `SELECT u.id, u.password_hash, p.role
     FROM users u JOIN profiles p ON p.id = u.id
     WHERE u.email = $1`,
    [parsed.data.email.toLowerCase()],
  );

  if (!user || !(await bcrypt.compare(parsed.data.password, user.password_hash))) {
    return { error: "Those credentials did not match an account." };
  }

  const session = await getSession();
  session.userId = user.id;
  session.role = user.role;
  await session.save();

  const home = user.role === "admin" ? "/admin" : "/portal";
  const requested = parsed.data.next;
  const target = requested && requested.startsWith(home) ? requested : home;

  revalidatePath("/", "layout");
  redirect(target);
}
