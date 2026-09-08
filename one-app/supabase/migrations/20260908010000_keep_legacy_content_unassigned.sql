begin;

update public.photos
set region = null;

update public.slots
set region = null
where status <> 'active';

update public.queue
set region = null
where status not in ('waiting', 'notified', 'active');

commit;
