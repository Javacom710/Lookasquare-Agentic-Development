-- T06 — FICTIONAL demo data for org 0 (AGENTS.md rule 8). Every person, phone and note
-- here is invented. Phones use +9100000000NN, which can't be a real Indian mobile number.
-- Idempotent: running it again changes nothing. Org 0 only; never touches org 1.

insert into public.customer_types (org_id, value)
select 0, value from public.customer_types where org_id = 1
on conflict do nothing;

insert into public.opportunity_sources (org_id, value)
select 0, value from public.opportunity_sources where org_id = 1
on conflict do nothing;

insert into public.opportunity_categories (org_id, value)
select 0, value from public.opportunity_categories where org_id = 1
on conflict do nothing;

insert into public.lost_reasons (org_id, value)
select 0, value from public.lost_reasons where org_id = 1
on conflict do nothing;

insert into public.contacts (id, org_id, phone, name, area, customer_type, notes) values
  ('0d000000-0000-4000-8000-000000000001', 0, '+910000000001', 'FICTIONAL Ravi Demo',     'FICTIONAL City Centre', 'end user',   'FICTIONAL demo contact'),
  ('0d000000-0000-4000-8000-000000000002', 0, '+910000000002', 'FICTIONAL Sanjay Demo',   'FICTIONAL Benachity',   'carpenter',  'FICTIONAL demo contact'),
  ('0d000000-0000-4000-8000-000000000003', 0, '+910000000003', 'FICTIONAL Priya Demo',    'FICTIONAL Bidhannagar', 'end user',   'FICTIONAL demo contact'),
  ('0d000000-0000-4000-8000-000000000004', 0, '+910000000004', 'FICTIONAL Amit Demo',     'FICTIONAL A-Zone',      'contractor', 'FICTIONAL demo contact'),
  ('0d000000-0000-4000-8000-000000000005', 0, '+910000000005', 'FICTIONAL Rekha Demo',    'FICTIONAL Steel Park',  'end user',   'FICTIONAL demo contact'),
  ('0d000000-0000-4000-8000-000000000006', 0, '+910000000006', 'FICTIONAL Bapi Demo',     'FICTIONAL Muchipara',   'carpenter',  'FICTIONAL demo contact'),
  ('0d000000-0000-4000-8000-000000000007', 0, '+910000000007', 'FICTIONAL Neha Demo',     'FICTIONAL City Centre', 'builder',    'FICTIONAL demo contact'),
  ('0d000000-0000-4000-8000-000000000008', 0, '+910000000008', 'FICTIONAL Joydeep Demo',  'FICTIONAL Bidhannagar', 'end user',   'FICTIONAL demo contact'),
  ('0d000000-0000-4000-8000-000000000009', 0, '+910000000009', 'FICTIONAL Sunita Demo',   'FICTIONAL Benachity',   'end user',   'FICTIONAL demo contact'),
  ('0d000000-0000-4000-8000-000000000010', 0, '+910000000010', 'FICTIONAL Kaushik Demo',  'FICTIONAL A-Zone',      'other',      'FICTIONAL demo contact')
on conflict (id) do nothing;

insert into public.opportunities
  (id, org_id, contact_id, need, category, qty, unit, install_needed, source, stage,
   value_estimate_inr, won_amount_inr, campaign_tag, next_action, next_action_due,
   lost_reason, lost_reason_note, parked_until) values
  ('0e000000-0000-4000-8000-000000000001', 0, '0d000000-0000-4000-8000-000000000001', 'FICTIONAL LVT for 2BHK living room', 'LVT/flooring', 300, 'sq ft', true,  'walk-in',          'New',          45000, null,  'C1-LVT', 'call',          '2026-12-21 10:00+05:30', null, null, null),
  ('0e000000-0000-4000-8000-000000000002', 0, '0d000000-0000-4000-8000-000000000002', 'FICTIONAL 18mm ply, 10 sheets',      'plywood',      10,  'sheet', false, 'brought by carpenter/contractor', 'Contacted', 28000, null, null, 'send price',     '2026-12-20 12:00+05:30', null, null, null),
  ('0e000000-0000-4000-8000-000000000003', 0, '0d000000-0000-4000-8000-000000000003', 'FICTIONAL laminate for bedroom',     'laminate',     180, 'sq ft', true,  'Instagram',        'Price given',  21000, null,  null,     'follow up',     '2026-12-19 18:00+05:30', null, null, null),
  ('0e000000-0000-4000-8000-000000000004', 0, '0d000000-0000-4000-8000-000000000004', 'FICTIONAL site check for office LVT','LVT/flooring', 900, 'sq ft', true,  'phone call',       'Sample/visit', 130000, null, 'C1-LVT', 'site visit',    '2026-12-22 11:00+05:30', null, null, null),
  ('0e000000-0000-4000-8000-000000000005', 0, '0d000000-0000-4000-8000-000000000005', 'FICTIONAL LVT kitchen and hall',     'LVT/flooring', 250, 'sq ft', true,  'WhatsApp direct',  'Won',          38000, 42000, 'C1-LVT', null,            null,                     null, null, null),
  ('0e000000-0000-4000-8000-000000000006', 0, '0d000000-0000-4000-8000-000000000006', 'FICTIONAL cabinet hinges, 40 pcs',   'hardware',     40,  'pcs',   false, 'walk-in',          'Won',          3200,  3200,  null,     null,            null,                     null, null, null),
  ('0e000000-0000-4000-8000-000000000007', 0, '0d000000-0000-4000-8000-000000000007', 'FICTIONAL wall panels for lobby',    'panels',       60,  'pcs',   true,  'referral',         'Lost',         54000, null,  null,     null,            null,                     'price', 'FICTIONAL went with a cheaper quote', null),
  ('0e000000-0000-4000-8000-000000000008', 0, '0d000000-0000-4000-8000-000000000008', 'FICTIONAL LVT for one room',         'LVT/flooring', 120, 'sq ft', true,  'Google Business (call/WhatsApp)', 'Parked', 18000, null, 'C1-LVT', 'call after Puja', '2027-01-10 10:00+05:30', null, null, '2027-01-10 00:00+05:30'),
  ('0e000000-0000-4000-8000-000000000009', 0, '0d000000-0000-4000-8000-000000000009', 'FICTIONAL fitting only, own planks', 'installation only', 200, 'sq ft', true, 'phone call',  'New',          8000,  null,  null,     'call back',     '2026-12-18 17:00+05:30', null, null, null),
  ('0e000000-0000-4000-8000-000000000010', 0, '0d000000-0000-4000-8000-000000000010', 'FICTIONAL plywood for wardrobe',     'plywood',      6,   'sheet', false, 'Facebook/Marketplace', 'Contacted', 15000, null, null,  'send photos',   '2026-12-20 16:00+05:30', null, null, null),
  ('0e000000-0000-4000-8000-000000000011', 0, '0d000000-0000-4000-8000-000000000001', 'FICTIONAL skirting for the LVT job', 'other',        60,  'running ft', true, 'repeat customer', 'Price given', 4500, null,  'C1-LVT', 'confirm order', '2026-12-21 12:00+05:30', null, null, null),
  ('0e000000-0000-4000-8000-000000000012', 0, '0d000000-0000-4000-8000-000000000002', 'FICTIONAL laminate offcuts',         'laminate',     40,  'sq ft', false, 'walk-in',          'Lost',         3000,  null,  null,     null,            null,                     'item/size not available', null, null),
  ('0e000000-0000-4000-8000-000000000013', 0, '0d000000-0000-4000-8000-000000000004', 'FICTIONAL ply for site, 30 sheets',  'plywood',      30,  'sheet', false, 'brought by carpenter/contractor', 'Sample/visit', 84000, null, null, 'show samples',  '2026-12-20 11:00+05:30', null, null, null),
  ('0e000000-0000-4000-8000-000000000014', 0, '0d000000-0000-4000-8000-000000000007', 'FICTIONAL LVT for 3 flats',          'LVT/flooring', 2400, 'sq ft', true, 'other',           'New',          340000, null, 'C1-LVT', 'call',          '2026-12-19 15:00+05:30', null, null, null),
  ('0e000000-0000-4000-8000-000000000015', 0, '0d000000-0000-4000-8000-000000000008', 'FICTIONAL door handles',             'hardware',     8,   'pcs',   false, 'walk-in',          'Lost',         2400,  null,  null,     null,            null,                     'no response', null, null)
on conflict (id) do nothing;
