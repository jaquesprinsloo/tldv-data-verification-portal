// Delete only the departing holder's personal records, not other candidates' screening data.
export const PROFILE_PERSONAL_ROWS = [
  ['client_facing_audit_log', 'user_id'],
  ['manual_risk_access_log', 'user_id'],
  ['report_access_log', 'user_id'],
  ['client_compliance_access_log', 'actor_id'],
  ['user_badge_state', 'user_id'],
  ['user_permissions', 'user_id'],
  ['account_access', 'user_id'],
  ['client_profile_compliance', 'user_id'],
] as const;

type DeleteClient = { from: (table: string) => { delete: () => { eq: (column: string, value: string) => PromiseLike<{ error: unknown }> } } };
export async function purgeClientProfileData(client: DeleteClient, userId: string) {
  for (const [table, column] of PROFILE_PERSONAL_ROWS) {
    const { error } = await client.from(table).delete().eq(column, userId);
    if (error) throw new Error(`Unable to remove personal profile records from ${table}. Access remains disabled; retry deletion.`);
  }
  // Remove historical audit payloads referencing the holder, including deletion-trigger records.
  for (const column of ['changed_by', 'record_id', 'old_data->>user_id', 'new_data->>user_id']) {
    const { error } = await client.from('audit_log').delete().eq(column, userId);
    if (error) throw new Error('Unable to remove personal profile audit records. Access remains disabled; retry deletion.');
  }
}
