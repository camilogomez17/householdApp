import Link from "next/link";
import { redirect } from "next/navigation";
import { currentMember } from "../../lib/session";
import { demoMode } from "../../lib/config";
import { Brand } from "../board";
import { ActionForm, Submit } from "../forms";
import { deleteFamily, migrateFamily } from "./actions";

export default async function FamilyLinks() {
  const viewer = await currentMember();
  if (!viewer?.manager) redirect("/");
  return <main className="auth-page"><div className="auth-card family-card">
    <Brand/><h1>Household settings</h1>
    <p>Personal access codes are private. New member invitations are not yet available.</p>
    {!demoMode && !viewer.householdId && process.env.HOUSEHOLD_MIGRATION_MODE === "1" && <section>
      <h2>Migrate household</h2><p>Copy the original board and members into isolated storage. The original backup is retained.</p>
      <ActionForm action={migrateFamily} className="entry-form">
        <label>Type MIGRATE to confirm<input name="confirmation" autoComplete="off" required pattern="MIGRATE" /></label>
        <Submit>Migrate household</Submit>
      </ActionForm>
    </section>}
    {!demoMode && viewer.householdId && <section>
      <h2>Delete household</h2><p>This removes the active household board and revokes access for all members. This cannot be undone from the app.</p>
      <details><summary>Delete household</summary>
        <ActionForm action={deleteFamily} className="entry-form">
          <input type="hidden" name="householdId" value={viewer.householdId} />
          <label>Type DELETE to confirm<input name="confirmation" autoComplete="off" required pattern="DELETE" /></label>
          <Submit variant="danger">Permanently delete household</Submit>
        </ActionForm>
      </details>
    </section>}
    <Link className="button primary" href="/">Back to the board</Link>
  </div></main>;
}
