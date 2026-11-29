"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentMember, signOut } from "../../lib/session";
import { getConfig, demoMode } from "../../lib/config";
import { deleteManagedHousehold, migrateLegacyHousehold, changeMembers } from "../../lib/households";
import type { FormResult } from "../actions";

export async function migrateFamily(_: FormResult, form: FormData): Promise<FormResult> {
  const member = await currentMember();
  const config = getConfig();
  if (!member?.manager || member.householdId || !config || demoMode || process.env.HOUSEHOLD_MIGRATION_MODE !== "1") return { error: "Migration unavailable." };
  if (form.get("confirmation") !== "MIGRATE") return { error: "Type MIGRATE to confirm." };
  try {
    await migrateLegacyHousehold(config.members);
  } catch {
    return { error: "Migration could not be completed. Original data has been retained." };
  }
  revalidatePath("/");
  redirect("/");
}

export async function deleteFamily(_: FormResult, form: FormData): Promise<FormResult> {
  const member = await currentMember();
  if (!member?.manager || !member.householdId || demoMode) return { error: "Only managers of registered households can delete them." };
  if (form.get("confirmation") !== "DELETE" || form.get("householdId") !== member.householdId) return { error: "Type DELETE to confirm the current household." };
  try {
    await deleteManagedHousehold(member.householdId, member.id);
  } catch {
    return { error: "Deletion could not be fully verified. Contact the administrator before retrying." };
  }
  await signOut();
  revalidatePath("/");
  redirect("/");
}

export async function manageMembers(_: FormResult, form: FormData): Promise<FormResult> {
  const viewer = await currentMember();
  const config = getConfig();
  if (!viewer?.manager || !viewer.householdId || !config || demoMode || form.get("householdId") !== viewer.householdId) return { error: "Unauthorized." };
  const kind = form.get("kind");
  try {
    if (kind === "add") {
      const name = String(form.get("name") ?? "").trim();
      if (!name || name.length > 40) return { error: "Enter a name of 1–40 characters." };
      await changeMembers(viewer.householdId, viewer.id, config.secret, { kind, name, manager: form.get("role") === "manager" });
    } else if (kind === "remove" || kind === "rotate") {
      if (form.get("confirmation") !== (kind === "remove" ? "REMOVE" : "RESET")) return { error: "Enter the confirmation word." };
      await changeMembers(viewer.householdId, viewer.id, config.secret, { kind, memberId: String(form.get("memberId") ?? "") });
    } else if (kind === "initialize") {
      await changeMembers(viewer.householdId, viewer.id, config.secret, { kind });
    } else return { error: "Invalid action." };
  } catch {
    return { error: "Could not update members. Check permissions or retry." };
  }
  revalidatePath("/");
  revalidatePath("/family");
  return { saved: true };
}
