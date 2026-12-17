-- Payment receipt messages (issue #447, SRS FR-WS-11): the WhatsApp dialog can now open a ready receipt after a payment, and the API records
-- that as one more `message` event. Only the allowed template names grow by `paymentReceipt`; every other condition of the policy is kept.

drop policy if exists order_events_insert_message on public.order_events;

create policy order_events_insert_message on public.order_events for insert to authenticated
  with check (
    kind = 'message'
    and from_stage is null and to_stage is null
    and actor_id = (select auth.uid())
    and at <= now() and at > now() - interval '1 minute'
    and owner_id = any (((select private.workshop_owner_ids('orders'))::uuid[]))
    and (data - 'template') = '{}'::jsonb
    and data ->> 'template' in ('stageUpdate', 'paymentReminder', 'fittingAppointment', 'paymentReceipt')
  );
