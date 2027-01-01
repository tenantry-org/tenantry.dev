-- An operator's grant has a note saying why it was made, written for the operator. A signed-in customer could read it in
-- their own row, through the API. They read every other column. There is no down migration.

revoke select on public.vested_entitlements from authenticated;
grant select (
  id, customer_id, kind, started_at, vested_through, status, confirmed_at, transaction_id, withdrawn_reason,
  created_at, updated_at
) on public.vested_entitlements to authenticated;
