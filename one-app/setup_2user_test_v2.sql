-- 2-user payment test setup (idempotent, no ON CONFLICT: constraints are deferrable)
-- Seller (User A): oneapp-test-9  -> ticket 929 (position 21)
-- Buyer  (User B): oneapp-test-10 -> ticket 930 (position 22)
-- 20 dummy waiting entries (tickets 909-928) push both behind position 20.

begin;

-- 1) Ensure one_shot_accounts rows exist for the two test users.
insert into public.one_shot_accounts (user_id)
select v.user_id
from (values
  ('8289fa26-9200-4692-b4f8-11081533f1ab'::uuid), -- oneapp-test-9 (seller)
  ('e4583573-e602-4162-9808-af188056fe5b'::uuid)  -- oneapp-test-10 (buyer)
) as v(user_id)
where not exists (
  select 1 from public.one_shot_accounts a where a.user_id = v.user_id
);

-- 2) 20 dummy waiting entries (tickets 909-928) owned by beta-fixture users
--    (all already have one_shot_accounts rows).
insert into public.one_shot_entries (user_id, ticket, status)
select v.user_id, v.ticket, 'waiting'
from (values
  ('1852fd54-f8f5-437a-bb59-dfc92eefb07f'::uuid, 909),
  ('87023b3f-37e2-4020-95c3-7b9b56883fbb'::uuid, 910),
  ('28d6edbf-a8a1-45f9-8a4b-de5b6f8f8d1f'::uuid, 911),
  ('79c6d5cd-22f4-41dd-957c-6ce119923eec'::uuid, 912),
  ('9ab428af-cdac-4599-92da-74b90d02dd7e'::uuid, 913),
  ('54d8bc68-78aa-442f-ad76-d2f7c5e01efd'::uuid, 914),
  ('169bce74-72b5-4d57-8ff2-2af5056661b1'::uuid, 915),
  ('ecc5cf58-bde3-4859-b80e-06d163a34c11'::uuid, 916),
  ('308d3b6c-1b88-4bd5-aa84-8a79dc525922'::uuid, 917),
  ('b63865ca-d0b1-4cac-b814-ce3f184d9b50'::uuid, 918),
  ('d8c3cf41-49f0-44db-a80e-f2956bf8ac8d'::uuid, 919),
  ('0b1791ff-6cfe-4fe6-85da-64f6fff6db97'::uuid, 920),
  ('1259bdd1-174e-4985-ba49-c98ae972a3ce'::uuid, 921),
  ('7a2195a1-e860-4683-8452-8e0e008823b0'::uuid, 922),
  ('271d9a35-0286-4e00-9465-691ec94a2ef2'::uuid, 923),
  ('64ff1a08-cd46-4783-b49c-0fb64130bdaa'::uuid, 924),
  ('223e9017-b8b7-43a0-8ba2-ea505b433144'::uuid, 925),
  ('b547f48d-41f8-4ef3-8bd7-f605b8b032e5'::uuid, 926),
  ('7daa787a-5a2d-4997-9b7d-dee56d6278de'::uuid, 927),
  ('36fa7775-694c-46e9-9d38-ed70e796f417'::uuid, 928)
) as v(user_id, ticket)
where not exists (
  select 1 from public.one_shot_entries e where e.ticket = v.ticket
);

-- 3) The two real test users, standing behind the 20 dummies.
insert into public.one_shot_entries (user_id, ticket, status)
select v.user_id, v.ticket, 'waiting'
from (values
  ('8289fa26-9200-4692-b4f8-11081533f1ab'::uuid, 929), -- seller, position 21
  ('e4583573-e602-4162-9808-af188056fe5b'::uuid, 930)  -- buyer,  position 22
) as v(user_id, ticket)
where not exists (
  select 1 from public.one_shot_entries e where e.ticket = v.ticket
);

commit;
