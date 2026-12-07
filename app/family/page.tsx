import { readHousehold, managedCode, lookupCode, legacyHouseholdId } from "../../lib/households";
import Link from "next/link";
import { redirect } from "next/navigation";
import { currentMember, accessCode, memberInvite } from "../../lib/session";
import { demoMode, getConfig } from "../../lib/config";
import { Brand } from "../board";
import { ActionForm, Submit } from "../forms";
import { deleteFamily, migrateFamily, manageMembers } from "./actions";

export default async function FamilyLinks() {
  const viewer = await currentMember();
  if (!viewer) redirect("/");
  const config = getConfig();
  if (!config) redirect("/");
  const household = viewer.householdId ? await readHousehold(viewer.householdId) : null;
  const members = household?.members ?? config.members;
  const visible = viewer.manager ? members : members.filter(person => person.id === viewer.id);
  const codes = await Promise.all(visible.map(async person => {
    const legacy = (!viewer.householdId || viewer.householdId === legacyHouseholdId) && config.members.some(original => original.id === person.id) && !("codeVersion" in person && person.codeVersion);
    const code = household ? managedCode(household.id, person, config.secret) : "";
    const indexed = code ? await lookupCode(code) : null;
    return { person, code: indexed ? code : legacy ? accessCode(memberInvite(person.id, config.secret)) : null };
  }));
  return <main className="auth-page"><div className="auth-card family-card">
    <Brand/><h1>Household settings</h1>
    <p>Access codes are private. Managers can view and manage codes for their own household.</p>
    <section><h2>Members and access codes</h2>
      {codes.map(({person, code}) => <div className="item" key={person.id}>
        <div className="family-access-row">
          <strong>{person.name} · <span>{person.manager ? "Manager" : "Member"}</span></strong>
          {code && <code>{code}</code>}
        </div>
        {!code && <p>Code not initialized. Ask a manager to generate codes.</p>}
        {viewer.manager && household && <details><summary>Manage member</summary>
          <ActionForm action={manageMembers} className="entry-form">
            <input type="hidden" name="householdId" value={household.id}/><input type="hidden" name="memberId" value={person.id}/><input type="hidden" name="kind" value="rotate"/>
            <label>Type RESET to replace access code<input name="confirmation" required pattern="RESET"/></label><Submit variant="secondary">Reset code</Submit>
          </ActionForm>
          {person.id !== viewer.id && <ActionForm action={manageMembers} className="entry-form">
            <input type="hidden" name="householdId" value={household.id}/><input type="hidden" name="memberId" value={person.id}/><input type="hidden" name="kind" value="remove"/>
            <label>Type REMOVE to revoke access<input name="confirmation" required pattern="REMOVE"/></label><Submit variant="danger">Remove member</Submit>
          </ActionForm>}
        </details>}
      </div>)}
    </section>
    {viewer.manager && household && <>
      {codes.some(entry => !entry.code) && <ActionForm action={manageMembers}>
        <input type="hidden" name="householdId" value={household.id}/><input type="hidden" name="kind" value="initialize"/><Submit variant="secondary">Generate displayable codes</Submit>
      </ActionForm>}
      <section><h2>Invite member</h2><ActionForm action={manageMembers} className="entry-form" feedback>
        <input type="hidden" name="householdId" value={household.id}/><input type="hidden" name="kind" value="add"/>
        <label>Name<input name="name" maxLength={40} required/></label>
        <label>Role<select name="role"><option value="member">Member</option><option value="manager">Manager</option></select></label>
        <Submit>Add member</Submit>
      </ActionForm></section>
    </>}
    {viewer.manager && !household && !demoMode && <p>Migrate your original household to invite additional members.</p>}
    {viewer.manager && !demoMode && !viewer.householdId && process.env.HOUSEHOLD_MIGRATION_MODE === "1" && <section>
      <h2>Migrate household</h2><p>Copy the original board and members into isolated storage. The original backup is retained.</p>
      <ActionForm action={migrateFamily} className="entry-form">
        <label>Type MIGRATE to confirm<input name="confirmation" autoComplete="off" required pattern="MIGRATE" /></label>
        <Submit>Migrate household</Submit>
      </ActionForm>
    </section>}
    {viewer.manager && !demoMode && viewer.householdId && <section>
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
