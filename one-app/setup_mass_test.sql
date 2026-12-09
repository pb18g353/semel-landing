-- Mass-test setup for 20 test accounts (idempotent, no ON CONFLICT: constraints are deferrable)
-- Top-50 protection zone is active, so test users stand at positions 52-71 (sellable).
-- NOTE: a stray waiting entry at ticket 863 (owned by an external test account) sits ahead of
-- the queue and shifts positions by one. It is intentionally left untouched.
-- Layout:
--   tickets 900-949 : 50 dummy waiting entries (push test users behind position 50).
--                     Each dummy has a DISTINCT owner, because the one_shot_one_live_entry
--                     partial unique index allows only ONE live entry per user:
--                       900-919 -> the 20 beta-fixture owners (one each)
--                       920-949 -> 30 lightweight synthetic owners md5('semel-dummy-N')
--                                   (no auth.users row; one_shot_accounts has no FK to auth.users)
--   ticket  950     : frozen active entry (deadline 9999-12-31, does not count toward position),
--                     owned by lightweight dummy-31.
--   tickets 951-970 : test1-test20 (positions 52-71)

begin;

-- 1) Beta-tester rows for all 20 (test1-test10 already have rows; where-not-exists keeps it idempotent).
insert into public.one_shot_beta_testers (user_id, is_fixture, expires_at)
select v.user_id, false, '2026-12-31 22:59:59+00'::timestamptz
from (values
  ('942fef9f-86a5-412a-b0aa-82b2b96963b5'::uuid), -- test1
  ('50957fe5-2eb6-4101-9d74-7e0f0dd525a9'::uuid), -- test2
  ('6959fdad-090f-4437-93d8-25fdbe7f5cb3'::uuid), -- test3
  ('81c12898-2aac-4483-8c62-6a3e4f62f6d8'::uuid), -- test4
  ('f7b41b58-0add-42c5-bf6a-cdd36fb3ea2b'::uuid), -- test5
  ('c874a5aa-d511-4863-a03a-38482e7d3997'::uuid), -- test6
  ('599ed248-4415-4be2-9536-930c3d109513'::uuid), -- test7
  ('704fd7c3-7ffd-4f6e-ac83-ee2aeaebea25'::uuid), -- test8
  ('8289fa26-9200-4692-b4f8-11081533f1ab'::uuid), -- test9
  ('e4583573-e602-4162-9808-af188056fe5b'::uuid), -- test10
  ('56388f59-46be-42df-904f-0795ee5253c6'::uuid), -- test11
  ('946c983e-51e5-44ed-945b-18e8e363a270'::uuid), -- test12
  ('78d012b1-77de-4c60-9dca-48229f9e305e'::uuid), -- test13
  ('81e3977e-3def-47d3-b8fb-b4e0b11c7222'::uuid), -- test14
  ('f0894697-16fc-405b-8448-bea4d2706bc6'::uuid), -- test15
  ('4656d6ec-826d-406e-b4b9-ddd6c7fd27b2'::uuid), -- test16
  ('fd1a8141-f21b-41c6-b537-5108b94b203c'::uuid), -- test17
  ('1a141fe7-a00a-44bc-85f6-35262ad7575e'::uuid), -- test18
  ('77328767-0b47-4c45-a8ed-0a72228ef9c0'::uuid), -- test19
  ('513a1130-25d0-4bb1-afb4-a52a6982504a'::uuid)  -- test20
) as v(user_id)
where not exists (
  select 1 from public.one_shot_beta_testers b where b.user_id = v.user_id
);

-- 2) one_shot_accounts rows for all 20 (test4/test7/test8 are missing).
insert into public.one_shot_accounts (user_id)
select v.user_id
from (values
  ('942fef9f-86a5-412a-b0aa-82b2b96963b5'::uuid), -- test1
  ('50957fe5-2eb6-4101-9d74-7e0f0dd525a9'::uuid), -- test2
  ('6959fdad-090f-4437-93d8-25fdbe7f5cb3'::uuid), -- test3
  ('81c12898-2aac-4483-8c62-6a3e4f62f6d8'::uuid), -- test4
  ('f7b41b58-0add-42c5-bf6a-cdd36fb3ea2b'::uuid), -- test5
  ('c874a5aa-d511-4863-a03a-38482e7d3997'::uuid), -- test6
  ('599ed248-4415-4be2-9536-930c3d109513'::uuid), -- test7
  ('704fd7c3-7ffd-4f6e-ac83-ee2aeaebea25'::uuid), -- test8
  ('8289fa26-9200-4692-b4f8-11081533f1ab'::uuid), -- test9
  ('e4583573-e602-4162-9808-af188056fe5b'::uuid), -- test10
  ('56388f59-46be-42df-904f-0795ee5253c6'::uuid), -- test11
  ('946c983e-51e5-44ed-945b-18e8e363a270'::uuid), -- test12
  ('78d012b1-77de-4c60-9dca-48229f9e305e'::uuid), -- test13
  ('81e3977e-3def-47d3-b8fb-b4e0b11c7222'::uuid), -- test14
  ('f0894697-16fc-405b-8448-bea4d2706bc6'::uuid), -- test15
  ('4656d6ec-826d-406e-b4b9-ddd6c7fd27b2'::uuid), -- test16
  ('fd1a8141-f21b-41c6-b537-5108b94b203c'::uuid), -- test17
  ('1a141fe7-a00a-44bc-85f6-35262ad7575e'::uuid), -- test18
  ('77328767-0b47-4c45-a8ed-0a72228ef9c0'::uuid), -- test19
  ('513a1130-25d0-4bb1-afb4-a52a6982504a'::uuid)  -- test20
) as v(user_id)
where not exists (
  select 1 from public.one_shot_accounts a where a.user_id = v.user_id
);

-- 3) Handles test1-test20 (only test9/test10 exist today).
insert into public.one_shot_handles (user_id, handle)
select v.user_id, v.handle
from (values
  ('942fef9f-86a5-412a-b0aa-82b2b96963b5'::uuid, 'test1'),
  ('50957fe5-2eb6-4101-9d74-7e0f0dd525a9'::uuid, 'test2'),
  ('6959fdad-090f-4437-93d8-25fdbe7f5cb3'::uuid, 'test3'),
  ('81c12898-2aac-4483-8c62-6a3e4f62f6d8'::uuid, 'test4'),
  ('f7b41b58-0add-42c5-bf6a-cdd36fb3ea2b'::uuid, 'test5'),
  ('c874a5aa-d511-4863-a03a-38482e7d3997'::uuid, 'test6'),
  ('599ed248-4415-4be2-9536-930c3d109513'::uuid, 'test7'),
  ('704fd7c3-7ffd-4f6e-ac83-ee2aeaebea25'::uuid, 'test8'),
  ('8289fa26-9200-4692-b4f8-11081533f1ab'::uuid, 'test9'),
  ('e4583573-e602-4162-9808-af188056fe5b'::uuid, 'test10'),
  ('56388f59-46be-42df-904f-0795ee5253c6'::uuid, 'test11'),
  ('946c983e-51e5-44ed-945b-18e8e363a270'::uuid, 'test12'),
  ('78d012b1-77de-4c60-9dca-48229f9e305e'::uuid, 'test13'),
  ('81e3977e-3def-47d3-b8fb-b4e0b11c7222'::uuid, 'test14'),
  ('f0894697-16fc-405b-8448-bea4d2706bc6'::uuid, 'test15'),
  ('4656d6ec-826d-406e-b4b9-ddd6c7fd27b2'::uuid, 'test16'),
  ('fd1a8141-f21b-41c6-b537-5108b94b203c'::uuid, 'test17'),
  ('1a141fe7-a00a-44bc-85f6-35262ad7575e'::uuid, 'test18'),
  ('77328767-0b47-4c45-a8ed-0a72228ef9c0'::uuid, 'test19'),
  ('513a1130-25d0-4bb1-afb4-a52a6982504a'::uuid, 'test20')
) as v(user_id, handle)
where not exists (
  select 1 from public.one_shot_handles h where h.user_id = v.user_id
);

-- 4) Rebuild the queue. Clean up every child table that references the queue range or its
--    listings (FK safety), then clear the whole 900-970 range so the rebuild is clean and idempotent.
--    Deletion order: trade_authorizations -> listings -> photo_scans -> photos -> prewarnings -> entries.
delete from public.one_shot_trade_authorizations
where listing_id in (
  select id from public.one_shot_listings where entry_id in (
    select id from public.one_shot_entries where ticket between 900 and 970
  )
)
or buyer_entry_id in (
  select id from public.one_shot_entries where ticket between 900 and 970
);

delete from public.one_shot_listings
where entry_id in (
  select id from public.one_shot_entries where ticket between 900 and 970
);

delete from public.one_shot_photo_scans
where entry_id in (
  select id from public.one_shot_entries where ticket between 900 and 970
);

delete from public.one_shot_photos
where entry_id in (
  select id from public.one_shot_entries where ticket between 900 and 970
);

delete from one_shot_private.prewarnings
where entry_id in (
  select id from public.one_shot_entries where ticket between 900 and 970
)
or predecessor_id in (
  select id from public.one_shot_entries where ticket between 900 and 970
);

delete from public.one_shot_entries where ticket between 900 and 970;

-- 4b) Reset the 20 test accounts so everyone can sell/buy again from a clean state.
update public.one_shot_accounts
set sold_at = null, bought_at = null, consumed_at = null
where user_id in (
  '942fef9f-86a5-412a-b0aa-82b2b96963b5'::uuid, '50957fe5-2eb6-4101-9d74-7e0f0dd525a9'::uuid,
  '6959fdad-090f-4437-93d8-25fdbe7f5cb3'::uuid, '81c12898-2aac-4483-8c62-6a3e4f62f6d8'::uuid,
  'f7b41b58-0add-42c5-bf6a-cdd36fb3ea2b'::uuid, 'c874a5aa-d511-4863-a03a-38482e7d3997'::uuid,
  '599ed248-4415-4be2-9536-930c3d109513'::uuid, '704fd7c3-7ffd-4f6e-ac83-ee2aeaebea25'::uuid,
  '8289fa26-9200-4692-b4f8-11081533f1ab'::uuid, 'e4583573-e602-4162-9808-af188056fe5b'::uuid,
  '56388f59-46be-42df-904f-0795ee5253c6'::uuid, '946c983e-51e5-44ed-945b-18e8e363a270'::uuid,
  '78d012b1-77de-4c60-9dca-48229f9e305e'::uuid, '81e3977e-3def-47d3-b8fb-b4e0b11c7222'::uuid,
  'f0894697-16fc-405b-8448-bea4d2706bc6'::uuid, '4656d6ec-826d-406e-b4b9-ddd6c7fd27b2'::uuid,
  'fd1a8141-f21b-41c6-b537-5108b94b203c'::uuid, '1a141fe7-a00a-44bc-85f6-35262ad7575e'::uuid,
  '77328767-0b47-4c45-a8ed-0a72228ef9c0'::uuid, '513a1130-25d0-4bb1-afb4-a52a6982504a'::uuid
);

-- 4c) Lightweight account rows for the 31 synthetic dummy owners (920-949 + active 950).
--     one_shot_accounts has no FK to auth.users, so these need no auth user.
insert into public.one_shot_accounts (user_id)
select md5('semel-dummy-' || n)::uuid
from generate_series(1, 31) as n
where not exists (
  select 1 from public.one_shot_accounts a
  where a.user_id = md5('semel-dummy-' || n)::uuid
);

-- 5) 50 dummy waiting entries (tickets 900-949), each with a DISTINCT owner
--    (one_shot_one_live_entry allows only one live entry per user).
--    900-919 -> the 20 beta-fixture owners (one each)
--    920-949 -> lightweight owners md5('semel-dummy-1') .. md5('semel-dummy-30')
do $$
declare
  v_owners uuid[] := array[
    '1852fd54-f8f5-437a-bb59-dfc92eefb07f',
    '87023b3f-37e2-4020-95c3-7b9b56883fbb',
    '28d6edbf-a8a1-45f9-8a4b-de5b6f8f8d1f',
    '79c6d5cd-22f4-41dd-957c-6ce119923eec',
    '9ab428af-cdac-4599-92da-74b90d02dd7e',
    '54d8bc68-78aa-442f-ad76-d2f7c5e01efd',
    '169bce74-72b5-4d57-8ff2-2af5056661b1',
    'ecc5cf58-bde3-4859-b80e-06d163a34c11',
    '308d3b6c-1b88-4bd5-aa84-8a79dc525922',
    'b63865ca-d0b1-4cac-b814-ce3f184d9b50',
    'd8c3cf41-49f0-44db-a80e-f2956bf8ac8d',
    '0b1791ff-6cfe-4fe6-85da-64f6fff6db97',
    '1259bdd1-174e-4985-ba49-c98ae972a3ce',
    '7a2195a1-e860-4683-8452-8e0e008823b0',
    '271d9a35-0286-4e00-9465-691ec94a2ef2',
    '64ff1a08-cd46-4783-b49c-0fb64130bdaa',
    '223e9017-b8b7-43a0-8ba2-ea505b433144',
    'b547f48d-41f8-4ef3-8bd7-f605b8b032e5',
    '7daa787a-5a2d-4997-9b7d-dee56d6278de',
    '36fa7775-694c-46e9-9d38-ed70e796f417'
  ];
  v_ticket bigint;
  v_owner uuid;
begin
  for v_ticket in 900..949 loop
    if v_ticket <= 919 then
      v_owner := v_owners[v_ticket - 900 + 1];
    else
      v_owner := md5('semel-dummy-' || (v_ticket - 919))::uuid;
    end if;
    insert into public.one_shot_entries (user_id, ticket, status)
    select v_owner, v_ticket, 'waiting'
    where not exists (select 1 from public.one_shot_entries e where e.ticket = v_ticket);
  end loop;
end;
$$;

-- 6) Frozen active entry (ticket 950) - keeps a stable "current" holder; does not count toward position.
--    Owned by lightweight dummy-31 (no auth user, no handle - never shown in market).
insert into public.one_shot_entries (user_id, ticket, status, deadline)
select md5('semel-dummy-31')::uuid, 950, 'active', '9999-12-31 00:00:00+00'::timestamptz
where not exists (
  select 1 from public.one_shot_entries e where e.ticket = 950
);

-- 7) The 20 real test users at positions 52-71 (tickets 951-970).
--    (50 dummies + 1 stray waiting entry at ticket 863 ahead of them.)
insert into public.one_shot_entries (user_id, ticket, status)
select v.user_id, v.ticket, 'waiting'
from (values
  ('942fef9f-86a5-412a-b0aa-82b2b96963b5'::uuid, 951), -- test1  -> position 52
  ('50957fe5-2eb6-4101-9d74-7e0f0dd525a9'::uuid, 952), -- test2  -> position 53
  ('6959fdad-090f-4437-93d8-25fdbe7f5cb3'::uuid, 953), -- test3  -> position 54
  ('81c12898-2aac-4483-8c62-6a3e4f62f6d8'::uuid, 954), -- test4  -> position 55
  ('f7b41b58-0add-42c5-bf6a-cdd36fb3ea2b'::uuid, 955), -- test5  -> position 56
  ('c874a5aa-d511-4863-a03a-38482e7d3997'::uuid, 956), -- test6  -> position 57
  ('599ed248-4415-4be2-9536-930c3d109513'::uuid, 957), -- test7  -> position 58
  ('704fd7c3-7ffd-4f6e-ac83-ee2aeaebea25'::uuid, 958), -- test8  -> position 59
  ('8289fa26-9200-4692-b4f8-11081533f1ab'::uuid, 959), -- test9  -> position 60
  ('e4583573-e602-4162-9808-af188056fe5b'::uuid, 960), -- test10 -> position 61
  ('56388f59-46be-42df-904f-0795ee5253c6'::uuid, 961), -- test11 -> position 62
  ('946c983e-51e5-44ed-945b-18e8e363a270'::uuid, 962), -- test12 -> position 63
  ('78d012b1-77de-4c60-9dca-48229f9e305e'::uuid, 963), -- test13 -> position 64
  ('81e3977e-3def-47d3-b8fb-b4e0b11c7222'::uuid, 964), -- test14 -> position 65
  ('f0894697-16fc-405b-8448-bea4d2706bc6'::uuid, 965), -- test15 -> position 66
  ('4656d6ec-826d-406e-b4b9-ddd6c7fd27b2'::uuid, 966), -- test16 -> position 67
  ('fd1a8141-f21b-41c6-b537-5108b94b203c'::uuid, 967), -- test17 -> position 68
  ('1a141fe7-a00a-44bc-85f6-35262ad7575e'::uuid, 968), -- test18 -> position 69
  ('77328767-0b47-4c45-a8ed-0a72228ef9c0'::uuid, 969), -- test19 -> position 70
  ('513a1130-25d0-4bb1-afb4-a52a6982504a'::uuid, 970)  -- test20 -> position 71
) as v(user_id, ticket)
where not exists (
  select 1 from public.one_shot_entries e where e.ticket = v.ticket
);

commit;
