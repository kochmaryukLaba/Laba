-- ЛР7: явное закрепление FK (ON UPDATE CASCADE, ON DELETE RESTRICT) и индексов под фильтры

alter table public.tasks
  drop constraint if exists tasks_tag_id_fkey;

alter table public.tasks
  add constraint tasks_tag_id_fkey
  foreign key (tag_id) references public.tags(id)
  on update cascade on delete restrict;

create index if not exists tasks_owner_status_idx
  on public.tasks(owner_id, status);

create index if not exists tasks_tag_id_idx
  on public.tasks(tag_id);