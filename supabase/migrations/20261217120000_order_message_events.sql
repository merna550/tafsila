-- WhatsApp message events (issue #434, SRS FR-WS-11): the API records that a ready message was opened for an order.
-- Users may insert ONLY a `message` event whose data holds the template name (never the text), stamped with their own id.
-- Every other kind stays written by triggers; update and delete stay closed.

-- The whole table, because the API's insert names every column (as `default`); the policy below limits the row.
grant insert on public.order_events to authenticated;

create policy order_events_insert_message on public.order_events for insert to authenticated
  with check (
    kind = 'message'
    and from_stage is null and to_stage is null
    and actor_id = (select auth.uid())
    and at <= now() and at > now() - interval '1 minute'
    and owner_id = any (((select private.workshop_owner_ids('orders'))::uuid[]))
    and (data - 'template') = '{}'::jsonb
    and data ->> 'template' in ('stageUpdate', 'paymentReminder', 'fittingAppointment')
  );
