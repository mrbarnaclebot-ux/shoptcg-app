"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/session";
import { getDb } from "@/db";
import { saveProfile } from "@/lib/collector-profile";
import { destination } from "@/lib/access";

export async function updateProfile(form: FormData) {
  const account = await requireUser();
  const error = await saveProfile(getDb(), account, form);
  if (error) return { error };
  revalidatePath("/account", "layout");
  if (form.has("next")) redirect(destination(form.get("next")));
  return { error: null };
}
