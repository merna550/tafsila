-- Seed data for local / preview / staging (never production).
-- Accounts and records are documented in docs/backend/seed-data.md.
-- Password for every seed account: Test1234!

-- Seed accounts. The sign-up trigger creates each profile row.
insert into auth.users (
  id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
select
  v.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', v.email,
  crypt('Test1234!', gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('name', v.name),
  now(), now(), '', '', '', ''
from (values
  ('00000000-0000-4000-8000-000000000001'::uuid, 'trial@tafsila.test', 'Trial User'),
  ('00000000-0000-4000-8000-000000000002'::uuid, 'pro@tafsila.test', 'Pro Workshop'),
  ('00000000-0000-4000-8000-000000000003'::uuid, 'empty@tafsila.test', 'Empty User'),
  ('00000000-0000-4000-8000-000000000004'::uuid, 'admin@tafsila.test', 'Admin User'),
  ('00000000-0000-4000-8000-000000000005'::uuid, 'week@tafsila.test', 'Week Workshop')
) as v (id, email, name);

insert into auth.identities (
  id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
)
select
  gen_random_uuid(), u.id, u.id::text,
  jsonb_build_object('sub', u.id::text, 'email', u.email, 'email_verified', true),
  'email', now(), now(), now()
from auth.users u
where u.email like '%@tafsila.test';

-- Phone and role are not editable by users, so the seed sets them directly.
update public.profiles set phone = '+201000000001', phone_verified_at = now()
  where id = '00000000-0000-4000-8000-000000000001';
update public.profiles set phone = '+201000000002', phone_verified_at = now()
  where id = '00000000-0000-4000-8000-000000000002';
update public.profiles set phone = '+201000000004', phone_verified_at = now(), role = 'admin'
  where id = '00000000-0000-4000-8000-000000000004';
update public.profiles set phone = '+201000000040', phone_verified_at = now()
  where id = '00000000-0000-4000-8000-000000000005';

-- Trial phones for the seeded verified accounts: HMAC-SHA256 with the local PHONE_HASH_SECRET from .env.example,
-- the same bytes the API's hasher produces. Staging has no seed, so its secret never appears here.
insert into public.trial_phones (phone_hash, user_id)
select extensions.hmac(v.phone, 'local-dev-phone-hash-secret-0123456789abcdef', 'sha256'), v.id
from (values
  ('+201000000001', '00000000-0000-4000-8000-000000000001'::uuid),
  ('+201000000002', '00000000-0000-4000-8000-000000000002'::uuid),
  ('+201000000004', '00000000-0000-4000-8000-000000000004'::uuid)
) as v (phone, id);

-- The default size chart comes from the migration 20261013120000_default_size_chart.sql (same on local, CI and staging).

-- Clients and measurement sets (data follows measurementsSchema, size M demo body).
insert into public.clients (id, owner_id, name, notes) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-000000000001', 'Client M', 'Seed client'),
  ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-000000000002', 'Client 1', null),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-000000000002', 'Client 2', null),
  ('00000000-0000-4000-8000-0000000000b3', '00000000-0000-4000-8000-000000000002', 'Client 3', null),
  ('00000000-0000-4000-8000-0000000000b4', '00000000-0000-4000-8000-000000000002', 'Client 4', null),
  ('00000000-0000-4000-8000-0000000000b5', '00000000-0000-4000-8000-000000000002', 'Client 5', null);

insert into public.measurement_sets (owner_id, client_id, label, size_label, data)
select
  c.owner_id, c.id, c.name || ' measurements', 'M',
  '{"unit":"mm","height":1650,"bust":920,"highBust":860,"underBust":780,"waist":740,"hip":1000,"hipDepth":200,"neck":360,"shoulderWidth":380,"backLength":400,"frontLength":430,"bustPointDistance":190,"bustHeight":250,"armLength":590,"upperArm":290,"wrist":160,"waistToKnee":580,"waistToFloor":1050}'::jsonb
from public.clients c;

-- Workshop fields (issue #425): phones (test numbers only), areas and tags for the pro user's clients;
-- Client 5's only set is 200 days old, so the old_measurements filter has a client to find.
update public.clients set phone = '+201000000011', area = 'Nasr City', tags = array['VIP'] where id = '00000000-0000-4000-8000-0000000000b1';
update public.clients set phone = '+201000000012', area = 'Maadi', tags = array['bride', 'urgent'] where id = '00000000-0000-4000-8000-0000000000b2';
update public.clients set phone = '+201000000013', area = 'Heliopolis' where id = '00000000-0000-4000-8000-0000000000b3';
update public.clients set phone = '+442079460958', area = 'London', tags = array['abroad'] where id = '00000000-0000-4000-8000-0000000000b4';
update public.clients set phone = '+201000000015' where id = '00000000-0000-4000-8000-0000000000b5';
update public.measurement_sets set created_at = now() - interval '200 days' where client_id = '00000000-0000-4000-8000-0000000000b5';

-- Workshop size chart (issue #428): the pro user's "factory abayas" chart, numbers 50-58 with base 54, graded from the
-- standard size M by 40 mm (bust, high bust, hip) and 30 mm (waist) per size.
insert into public.size_charts (name, sizes, labelling, size_order, base_size, owner_id)
select 'عبايات المصنع',
  (select jsonb_object_agg(l.label, m.sizes -> 'M' || jsonb_build_object(
      'bust', (m.sizes -> 'M' ->> 'bust')::int + (l.pos - 3) * 40,
      'highBust', (m.sizes -> 'M' ->> 'highBust')::int + (l.pos - 3) * 40,
      'waist', (m.sizes -> 'M' ->> 'waist')::int + (l.pos - 3) * 30,
      'hip', (m.sizes -> 'M' ->> 'hip')::int + (l.pos - 3) * 40))
   from unnest(array['50', '52', '54', '56', '58']) with ordinality as l(label, pos)),
  'numbers', array['50', '52', '54', '56', '58'], '54', '00000000-0000-4000-8000-000000000002'
from public.size_charts m where m.is_default and m.owner_id is null;

-- Orders (issue #417): the pro user has one order at every stage; money is in piastres (1 EGP = 100).
insert into public.orders (id, owner_id, client_id, title, stage, price_piastres, due_date, notes) values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000b1', 'Evening dress', 'waiting_deposit', 250000, '2027-01-20', null),
  ('00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000b2', 'Wedding abaya', 'measuring', 180000, '2027-01-10', 'Wants wide sleeves'),
  ('00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000b3', 'Linen suit', 'sewing', 320000, '2026-12-01', 'Late: due date has passed'),
  ('00000000-0000-4000-8000-0000000000c4', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000b4', 'Silk blouse', 'fitting', 90000, '2026-12-30', null),
  ('00000000-0000-4000-8000-0000000000c5', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000b5', 'Circle skirt', 'ready', 60000, '2026-12-20', null),
  ('00000000-0000-4000-8000-0000000000c6', '00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000b1', 'Kaftan', 'delivered', 150000, '2026-11-15', null);

-- Order payments (issue #430): the paid amounts of the orders above are payments (the order total is their sum, kept by
-- a trigger). The Kaftan is delivered with 50000 still owed (a late payment by ADR-410 point 5, issue #438) and its
-- deposit is from October, so the reports span Oct-Dec. The abaya has a deposit and a second payment that was voided as a mistake (so paid stays 60000).
insert into public.order_payments (id, order_id, owner_id, amount_piastres, method, paid_on, received_by, note) values
  ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-000000000002', 60000, 'cash', '2026-12-01', 'Pro workshop', 'deposit'),
  ('00000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-000000000002', 100000, 'instapay', '2026-11-20', 'Pro workshop', 'deposit'),
  ('00000000-0000-4000-8000-0000000000e3', '00000000-0000-4000-8000-0000000000c3', '00000000-0000-4000-8000-000000000002', 60000, 'wallet', '2026-12-05', 'Pro workshop', null),
  ('00000000-0000-4000-8000-0000000000e4', '00000000-0000-4000-8000-0000000000c4', '00000000-0000-4000-8000-000000000002', 45000, 'cash', '2026-12-02', 'Pro workshop', 'deposit'),
  ('00000000-0000-4000-8000-0000000000e5', '00000000-0000-4000-8000-0000000000c5', '00000000-0000-4000-8000-000000000002', 60000, 'bank', '2026-12-10', 'Pro workshop', 'paid in full'),
  ('00000000-0000-4000-8000-0000000000e6', '00000000-0000-4000-8000-0000000000c6', '00000000-0000-4000-8000-000000000002', 100000, 'cash', '2026-10-30', 'Pro workshop', 'deposit');
insert into public.order_payments (id, order_id, owner_id, amount_piastres, method, paid_on, received_by, note) values
  ('00000000-0000-4000-8000-0000000000e7', '00000000-0000-4000-8000-0000000000c2', '00000000-0000-4000-8000-000000000002', 20000, 'cash', '2026-12-03', 'Pro workshop', 'entered twice');
update public.order_payments set void_reason = 'Entered twice by mistake'
  where id = '00000000-0000-4000-8000-0000000000e7';

-- Order details (issue #427): numbers come from the trigger (1001-1006 in insert order); the history has one `created`
-- event per order. Garment, notes and the next appointment (tomorrow 10:00 and 15:30 Cairo time) on two pro orders.
update public.orders set garment_type = 'Evening dress', fabric_note = 'Black satin, 3 m', lining_note = 'Silk lining',
  next_appointment_at = (date_trunc('day', now() at time zone 'Africa/Cairo') + interval '1 day 10 hours') at time zone 'Africa/Cairo',
  next_appointment_kind = 'fitting'
  where id = '00000000-0000-4000-8000-0000000000c2';
update public.orders set garment_type = 'Linen suit', fabric_note = 'Linen from the client',
  next_appointment_at = (date_trunc('day', now() at time zone 'Africa/Cairo') + interval '1 day 15 hours 30 minutes') at time zone 'Africa/Cairo',
  next_appointment_kind = 'delivery'
  where id = '00000000-0000-4000-8000-0000000000c3';

-- Workshop profile (issue #431): the pro user's workshop with the request link on. The Kaftan (delivered, due
-- 2026-11-15) was delivered the day before, so the stats are 1 delivered piece, 100% on time and 5 clients.
insert into public.workshop_profiles (
  owner_id, slug, display_name, phone, area, address, bio, specialties, price_min_piastres, price_max_piastres,
  lead_days_min, lead_days_max, years_experience, accepts_bulk, request_link_enabled, hourly_rate_piastres, overhead_percent
) values (
  '00000000-0000-4000-8000-000000000002', 'pro-workshop', 'ورشة الأناقة', '+201000000002', 'Nasr City',
  '12 Makram Ebeid, Nasr City', 'عبايات وفساتين سهرة بالمقاس', array['عبايات', 'فساتين سهرة'], 50000, 400000,
  7, 21, 8, true, true, 15000, 10
);
update public.order_events set at = '2026-11-14T10:00:00+02'
  where order_id = '00000000-0000-4000-8000-0000000000c6' and kind = 'created';

-- Incoming request (issue #441): one new request from the public link, sent two hours ago (no photos, so no storage object is needed).
insert into public.incoming_requests (id, owner_id, client_name, client_phone, piece, note, needed_by, measurements, created_at, expires_at) values
  ('00000000-0000-4000-8000-0000000000f1', '00000000-0000-4000-8000-000000000002', 'Mona Adel', '+201012345678', 'Black abaya',
   'Same embroidery as the photo, a little wider', '2027-02-01', '{"bust": 900, "waist": 700}', now() - interval '2 hours', now() + interval '30 days' - interval '2 hours'),
  -- Issue #450: two more for the review drawer, one with sizes and a short note, one with nothing but a name and a piece.
  ('00000000-0000-4000-8000-0000000000f2', '00000000-0000-4000-8000-000000000002', 'Salma Hassan', '+201112345678', 'Engagement dress',
   'Navy blue, long sleeves', '2027-01-10', '{"bust": 880, "waist": 690, "hip": 960, "length": 1450}', now() - interval '1 day', now() + interval '29 days'),
  ('00000000-0000-4000-8000-0000000000f3', '00000000-0000-4000-8000-000000000002', 'Dina Samir', '+201212345678', 'Wide linen trousers',
   null, null, null, now() - interval '3 days', now() + interval '27 days');

-- Client approval (issue #444): a live link for the pro workshop's "Evening dress" order, token `SeedApprovalTokenDev01`
-- (only its SHA-256 is stored; the page is /a/SeedApprovalTokenDev01). Dev only: it expires in ten years.
insert into public.order_approvals (order_id, owner_id, token_hash, snapshot, expires_at) values
  ('00000000-0000-4000-8000-0000000000c1', '00000000-0000-4000-8000-000000000002',
   encode(sha256('SeedApprovalTokenDev01'::bytea), 'hex'),
   '{"title": "Evening dress", "garmentType": null, "fabricNote": null, "liningNote": null, "measurementsOn": null,
     "pricePiastres": 250000, "depositPiastres": 0, "dueDate": "2027-01-20", "photoPath": null}',
   now() + interval '3650 days');

-- Fabric stock (issue #432): the pro workshop holds black crepe (cm, per-metre cost), a satin lining that is running
-- low and zips by the piece. Quantities come only from movements (a trigger keeps the item in step): crepe 2200 bought,
-- 400 used on the linen suit = 1800 cm; lining 300 cm (low at 500); zips 40 pieces. Stock value 239500 piastres.
insert into public.stock_items (id, owner_id, kind, name, colour, width_cm, unit, cost_piastres, location, low_at) values
  ('00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-000000000002', 'fabric', 'Black crepe', 'Black', 150, 'cm', 12000, 'Shelf 2', 500),
  ('00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-000000000002', 'lining', 'Satin lining', 'Ivory', 140, 'cm', 4500, 'Shelf 3', 500),
  ('00000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-000000000002', 'accessory', 'Invisible zips 50 cm', 'Black', null, 'piece', 250, 'Drawer 1', 10);
insert into public.stock_movements (id, item_id, owner_id, kind, quantity, order_id, cost_piastres, note) values
  ('00000000-0000-4000-8000-0000000000a4', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-000000000002', 'purchase', 2200, null, 12000, null),
  ('00000000-0000-4000-8000-0000000000a5', '00000000-0000-4000-8000-0000000000a1', '00000000-0000-4000-8000-000000000002', 'use', -400, '00000000-0000-4000-8000-0000000000c3', null, null),
  ('00000000-0000-4000-8000-0000000000a6', '00000000-0000-4000-8000-0000000000a2', '00000000-0000-4000-8000-000000000002', 'purchase', 300, null, 4500, null),
  ('00000000-0000-4000-8000-0000000000a7', '00000000-0000-4000-8000-0000000000a3', '00000000-0000-4000-8000-000000000002', 'purchase', 40, null, 250, null);
-- Pick from stock (issue #518): the linen suit's fabric and lining were picked from the items above (the texts are what the
-- client sees; the links only help pricing and the order form). Picking deducts nothing: the 400 cm use above is the movement.
update public.orders set
  fabric_note = 'Black crepe · Black', fabric_item_id = '00000000-0000-4000-8000-0000000000a1',
  lining_note = 'Satin lining · Ivory', lining_item_id = '00000000-0000-4000-8000-0000000000a2'
  where id = '00000000-0000-4000-8000-0000000000c3';

-- Pricing (issue #446): the delivered Kaftan has a saved quote that cost more than it sold for, so it is on the loss
-- list. Lines: 3 m crepe at 250 EGP, 2 m lining at 45 EGP, 3 h labour at 150 EGP, overhead 10% (12900) = cost 141900;
-- a 6% markup suggests 150414 and the workshop sold at 150000 (markup 6%, under 15%). One price template for abayas.
insert into public.order_quotes (order_id, owner_id, lines, overhead_percent, cost_piastres, margin_percent, suggested_piastres, final_piastres) values
  ('00000000-0000-4000-8000-0000000000c6', '00000000-0000-4000-8000-000000000002',
   '[{"kind":"main_fabric","label":"Black crepe","quantityMilli":3000,"unitPiastres":25000,"totalPiastres":75000},
     {"kind":"lining","label":null,"quantityMilli":2000,"unitPiastres":4500,"totalPiastres":9000},
     {"kind":"labour","label":null,"quantityMilli":3000,"unitPiastres":15000,"totalPiastres":45000},
     {"kind":"overhead","label":null,"quantityMilli":1000,"unitPiastres":12900,"totalPiastres":12900}]'::jsonb,
   10, 141900, 6, 150414, 150000);
insert into public.price_templates (id, owner_id, name, garment_type, lines, margin_percent) values
  ('00000000-0000-4000-8000-0000000000e9', '00000000-0000-4000-8000-000000000002', 'Abaya, standard', 'Abaya',
   '[{"kind":"main_fabric","label":"Black crepe","quantityMilli":3500,"unitPiastres":12000},
     {"kind":"accessories","label":"Zip","quantityMilli":1000,"unitPiastres":250},
     {"kind":"labour","label":null,"quantityMilli":8000,"unitPiastres":null}]'::jsonb,
   60);

-- Designs (issue #237): one dress for the trial user with two versions (v2 has long sleeves; v2 is current).
-- spec = seedDress from @tafsila/test-fixtures; input_hash computed as described in docs/backend/seed-data.md.
insert into public.designs (id, owner_id, category, title) values
  ('00000000-0000-4000-8000-0000000000d1', '00000000-0000-4000-8000-000000000001', 'dress', 'Seed dress');

insert into public.pattern_versions (
  id, design_id, owner_id, version_no, spec, measurement_set_id, measurements, size_label,
  ease_profile, options, engine_version, validation_status, input_hash
)
select
  v.id, '00000000-0000-4000-8000-0000000000d1', m.owner_id, v.version_no, v.spec::jsonb, m.id, m.data, 'M',
  'regular', '{"fabricWidthMm":1400}'::jsonb, '0.16.0', 'pass', v.input_hash
from public.measurement_sets m,
  (values
    ('00000000-0000-4000-8000-0000000000f1'::uuid, 1, '{"schemaVersion":1,"category":"dress","fabricType":"woven","bodice":{"fit":"fitted","shaping":"darts","waistSeam":true},"neckline":{"front":"round","back":"round","collar":"none"},"sleeve":{"type":"set-in","length":"short","cuff":"none"},"skirt":{"type":"straight","length":"knee"},"waistband":"none","closure":{"type":"zip","position":"center-back"},"pockets":[],"lining":false,"belt":"none"}', 'fnv1a64:1208b8d84c283787'),
    ('00000000-0000-4000-8000-0000000000f2'::uuid, 2, '{"schemaVersion":1,"category":"dress","fabricType":"woven","bodice":{"fit":"fitted","shaping":"darts","waistSeam":true},"neckline":{"front":"round","back":"round","collar":"none"},"sleeve":{"type":"set-in","length":"long","cuff":"none"},"skirt":{"type":"straight","length":"knee"},"waistband":"none","closure":{"type":"zip","position":"center-back"},"pockets":[],"lining":false,"belt":"none"}', 'fnv1a64:31a4c82202f88eb1')
  ) as v (id, version_no, spec, input_hash)
where m.client_id = '00000000-0000-4000-8000-0000000000a1';

update public.designs set current_version_id = '00000000-0000-4000-8000-0000000000f2'
  where id = '00000000-0000-4000-8000-0000000000d1';

-- Order linked to the seed dress (issue #427): the design, its second version and the client's measurement set belong
-- to the trial user, so the order is hers (an order can only link rows of its own workshop).
insert into public.orders (id, owner_id, client_id, title, garment_type, price_piastres) values
  ('00000000-0000-4000-8000-0000000000c7', '00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000a1', 'Seed dress order', 'Dress', 120000);
update public.orders set design_id = '00000000-0000-4000-8000-0000000000d1',
  pattern_version_id = '00000000-0000-4000-8000-0000000000f2',
  measurement_set_id = (select id from public.measurement_sets where client_id = '00000000-0000-4000-8000-0000000000a1' limit 1)
  where id = '00000000-0000-4000-8000-0000000000c7';

-- Billing (issue #367): the trial user has the 3-credit trial grant, a 5-credit pack that expires in 90 days and one
-- debit for the seed dress (drawn from the pack, which expires first). Balance = 7.
select private.grant_credits('00000000-0000-4000-8000-000000000001', 3, 'trial', null, null);
select private.grant_credits('00000000-0000-4000-8000-000000000001', 5, 'purchase', 'seed-payment-1', now() + interval '90 days');
select private.consume_credit('00000000-0000-4000-8000-000000000001', '00000000-0000-4000-8000-0000000000d1');

-- Trial and plan (issue #370): every phone-verified seed account got its trial through the same function the API uses
-- (the trial user already holds its grant above, so only the flag is set); the Pro workshop has an active Pro plan that
-- ends in 5 days, so the credits screen shows "renews soon".
update public.trial_phones set trial_granted_at = now() where user_id = '00000000-0000-4000-8000-000000000001';
select private.grant_trial('00000000-0000-4000-8000-000000000002', 3);
select private.grant_trial('00000000-0000-4000-8000-000000000004', 3);
insert into public.subscriptions (user_id, product_code, status, current_period_end)
values ('00000000-0000-4000-8000-000000000002', 'pro', 'active', now() + interval '5 days');

-- Design sharing (issue #369): the Pro workshop agrees to share; it has one design (the seed dress spec, no photos).
-- The other seed users keep the default (not sharing).
update public.profiles set share_designs = true where id = '00000000-0000-4000-8000-000000000002';
insert into public.designs (id, owner_id, category, title) values
  ('00000000-0000-4000-8000-0000000000d2', '00000000-0000-4000-8000-000000000002', 'dress', 'Pro shared dress');
insert into public.pattern_versions (
  id, design_id, owner_id, version_no, spec, measurements, ease_profile, options, engine_version, validation_status, input_hash
)
select '00000000-0000-4000-8000-0000000000f3', '00000000-0000-4000-8000-0000000000d2',
  '00000000-0000-4000-8000-000000000002', 1, spec, '{}'::jsonb, 'regular', '{}'::jsonb, '0.16.0', 'pass', 'fnv1a64:1208b8d84c283787'
from public.pattern_versions where id = '00000000-0000-4000-8000-0000000000f1';
update public.designs set current_version_id = '00000000-0000-4000-8000-0000000000f3'
  where id = '00000000-0000-4000-8000-0000000000d2';

-- Fit corrections (issue #445): the delivered Kaftan was fitted; two corrections are noted (waist 2 cm smaller, sleeve 1.5 cm longer).
insert into public.fit_corrections (order_id, owner_id, position, measurement_key, delta_mm, note) values
  ('00000000-0000-4000-8000-0000000000c6', '00000000-0000-4000-8000-000000000002', 1, 'waist', -20, 'Tight at the side'),
  ('00000000-0000-4000-8000-0000000000c6', '00000000-0000-4000-8000-000000000002', 2, 'armLength', 15, 'Short at the wrist');

-- Reports (issue #449): the pro workshop has issued one client statement for Client 1; its counter is at 1, so the next report is 2026/002.
insert into public.workshop_reports (id, owner_id, year, seq, kind, client_id, from_day, to_day, include, created_by) values
  ('00000000-0000-4000-8000-0000000000f4', '00000000-0000-4000-8000-000000000002', 2026, 1, 'client_statement',
   '00000000-0000-4000-8000-0000000000b1', '2026-12-01', '2026-12-31',
   '{"orders": true, "payments": true, "totals": true, "notes": true}', '00000000-0000-4000-8000-000000000002');
insert into public.workshop_report_counters (owner_id, year, last_no) values
  ('00000000-0000-4000-8000-000000000002', 2026, 1);

-- Workshop week (issue #456): its own account, so the M10 exit journey never moves the hand-computed numbers of the
-- pro workshop above. The request link is on and no request is waiting (the journey sends one). The ids end in 71-78.
insert into public.subscriptions (user_id, product_code, status, current_period_end)
values ('00000000-0000-4000-8000-000000000005', 'pro', 'active', now() + interval '30 days');
insert into public.workshop_profiles (owner_id, slug, display_name, phone, area, bio, request_link_enabled) values
  ('00000000-0000-4000-8000-000000000005', 'week-workshop', 'ورشة الأسبوع', '+201000000040', 'Maadi',
   'Seeded workshop for the M10 exit check', true);
insert into public.clients (id, owner_id, name, phone, area) values
  ('00000000-0000-4000-8000-000000000071', '00000000-0000-4000-8000-000000000005', 'Nour Samir', '+201000000021', 'Maadi'),
  ('00000000-0000-4000-8000-000000000072', '00000000-0000-4000-8000-000000000005', 'Hala Fathy', '+201000000022', 'Zamalek');
insert into public.measurement_sets (owner_id, client_id, label, size_label, data)
select
  c.owner_id, c.id, c.name || ' measurements', 'M',
  '{"unit":"mm","height":1650,"bust":920,"highBust":860,"underBust":780,"waist":740,"hip":1000,"hipDepth":200,"neck":360,"shoulderWidth":380,"backLength":400,"frontLength":430,"bustPointDistance":190,"bustHeight":250,"armLength":590,"upperArm":290,"wrist":160,"waistToKnee":580,"waistToFloor":1050}'::jsonb
from public.clients c where c.owner_id = '00000000-0000-4000-8000-000000000005';
-- One design with one version (the seed dress spec, built on Nour's measurements) for the fitting step.
insert into public.designs (id, owner_id, category, title) values
  ('00000000-0000-4000-8000-000000000073', '00000000-0000-4000-8000-000000000005', 'dress', 'Week abaya');
insert into public.pattern_versions (
  id, design_id, owner_id, version_no, spec, measurement_set_id, measurements, size_label,
  ease_profile, options, engine_version, validation_status, input_hash
)
select '00000000-0000-4000-8000-000000000074', '00000000-0000-4000-8000-000000000073', m.owner_id, 1, p.spec, m.id, m.data, 'M',
  'regular', '{"fabricWidthMm":1400}'::jsonb, '0.16.0', 'pass', 'fnv1a64:1208b8d84c283787'
from public.measurement_sets m, public.pattern_versions p
where m.client_id = '00000000-0000-4000-8000-000000000071' and p.id = '00000000-0000-4000-8000-0000000000f1';
update public.designs set current_version_id = '00000000-0000-4000-8000-000000000074'
  where id = '00000000-0000-4000-8000-000000000073';
-- "Week abaya" is at the fitting stage with its pattern linked: 3000 EGP, 1000 deposit by InstaPay, so 2000 is owed.
-- The second order was delivered and paid in full earlier in the month, so the month cards have a base.
insert into public.orders (id, owner_id, client_id, title, garment_type, stage, price_piastres, due_date) values
  ('00000000-0000-4000-8000-000000000075', '00000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000071', 'Week abaya', 'Abaya', 'fitting', 300000, current_date + 30),
  ('00000000-0000-4000-8000-000000000076', '00000000-0000-4000-8000-000000000005', '00000000-0000-4000-8000-000000000072', 'Linen jacket', 'Jacket', 'delivered', 150000, date_trunc('month', current_date)::date);
update public.orders set design_id = '00000000-0000-4000-8000-000000000073',
  pattern_version_id = '00000000-0000-4000-8000-000000000074',
  measurement_set_id = (select id from public.measurement_sets where client_id = '00000000-0000-4000-8000-000000000071' limit 1)
  where id = '00000000-0000-4000-8000-000000000075';
insert into public.order_payments (id, order_id, owner_id, amount_piastres, method, paid_on, received_by, note) values
  ('00000000-0000-4000-8000-000000000077', '00000000-0000-4000-8000-000000000075', '00000000-0000-4000-8000-000000000005', 100000, 'instapay', current_date, 'Week workshop', 'deposit'),
  ('00000000-0000-4000-8000-000000000078', '00000000-0000-4000-8000-000000000076', '00000000-0000-4000-8000-000000000005', 150000, 'cash', date_trunc('month', current_date)::date, 'Week workshop', 'paid in full');

-- Pattern editor (issue #549): the trial user has one drawing with two versions, a 20 x 30 cm square (start) and the same
-- square 5 cm longer, kept by hand, which is also the working copy. Written in the order the API writes, for the guards.
insert into public.pattern_documents (id, owner_id, title, origin_kind, document) values
  ('00000000-0000-4000-8000-0000000000e1', '00000000-0000-4000-8000-000000000001', 'Seed square', 'blank',
   '{"format": "tafsila.pattern-document", "schemaVersion": 1, "unit": "mm", "title": "Seed square", "sizeLabel": "M", "origin": {"kind": "blank"}, "settings": {"seamAllowanceMm": {"side": 15, "neckline": 10, "armhole": 10, "hem": 30, "other": 15}}, "variables": [], "layers": [{"id": "pieces", "name": "Pieces", "visible": true, "locked": false, "kind": "pieces"}], "references": [], "pieces": [{"id": "square", "layerId": "pieces", "name": {"ar": "مربع", "en": "Square"}, "cut": {"quantity": 1, "onFold": false, "mirror": false, "fabric": "main"}, "placement": {"x": 0, "y": 0, "rotationDeg": 0}, "nodes": [{"id": "a", "at": {"x": 0, "y": 0}, "type": "corner"}, {"id": "b", "at": {"x": 200, "y": 0}, "type": "corner"}, {"id": "c", "at": {"x": 200, "y": 300}, "type": "corner"}, {"id": "d", "at": {"x": 0, "y": 300}, "type": "corner"}], "edges": [{"id": "top", "fromNode": "a", "toNode": "b", "kind": "other"}, {"id": "right", "fromNode": "b", "toNode": "c", "kind": "side"}, {"id": "hem", "fromNode": "c", "toNode": "d", "kind": "hem"}, {"id": "left", "fromNode": "d", "toNode": "a", "kind": "side"}], "notches": [], "grainLine": [{"x": 60, "y": 60}, {"x": 60, "y": 240}], "darts": [], "marks": [], "labels": [], "bodyLines": []}]}');
insert into public.pattern_document_versions (id, document_id, owner_id, version_no, kind, document)
select '00000000-0000-4000-8000-0000000000e2'::uuid, d.id, d.owner_id, 1, 'start', d.document
from public.pattern_documents d where d.id = '00000000-0000-4000-8000-0000000000e1';
update public.pattern_documents set title = 'Seed square, longer', revision = 2, last_version_no = 2, document =
   '{"format": "tafsila.pattern-document", "schemaVersion": 1, "unit": "mm", "title": "Seed square, longer", "sizeLabel": "M", "origin": {"kind": "blank"}, "settings": {"seamAllowanceMm": {"side": 15, "neckline": 10, "armhole": 10, "hem": 30, "other": 15}}, "variables": [], "layers": [{"id": "pieces", "name": "Pieces", "visible": true, "locked": false, "kind": "pieces"}], "references": [], "pieces": [{"id": "square", "layerId": "pieces", "name": {"ar": "مربع", "en": "Square"}, "cut": {"quantity": 1, "onFold": false, "mirror": false, "fabric": "main"}, "placement": {"x": 0, "y": 0, "rotationDeg": 0}, "nodes": [{"id": "a", "at": {"x": 0, "y": 0}, "type": "corner"}, {"id": "b", "at": {"x": 200, "y": 0}, "type": "corner"}, {"id": "c", "at": {"x": 200, "y": 350}, "type": "corner"}, {"id": "d", "at": {"x": 0, "y": 350}, "type": "corner"}], "edges": [{"id": "top", "fromNode": "a", "toNode": "b", "kind": "other"}, {"id": "right", "fromNode": "b", "toNode": "c", "kind": "side"}, {"id": "hem", "fromNode": "c", "toNode": "d", "kind": "hem"}, {"id": "left", "fromNode": "d", "toNode": "a", "kind": "side"}], "notches": [], "grainLine": [{"x": 60, "y": 60}, {"x": 60, "y": 240}], "darts": [], "marks": [], "labels": [], "bodyLines": []}]}'
where id = '00000000-0000-4000-8000-0000000000e1';
insert into public.pattern_document_versions (id, document_id, owner_id, version_no, kind, document)
select '00000000-0000-4000-8000-0000000000e3'::uuid, d.id, d.owner_id, 2, 'manual', d.document
from public.pattern_documents d where d.id = '00000000-0000-4000-8000-0000000000e1';
