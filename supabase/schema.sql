-- =====================================================================
-- Drive clone: complete Supabase schema (tables, RLS, triggers, storage)
-- Run this once in: Supabase Dashboard > SQL Editor > New query
-- =====================================================================
create extension if not exists pgcrypto;

-- ---------- Tables ----------------------------------------------------
create table if not exists public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  email         text not null,
  name          text,
  last_seq      bigint not null default 0,   -- newest notification number for this user
  last_read_seq bigint not null default 0,   -- badge = last_seq - last_read_seq
  created_at    timestamptz not null default now()
);

create table if not exists public.folders (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  parent_id   uuid references public.folders(id) on delete cascade,
  owner_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  starred     boolean not null default false,
  trashed_at  timestamptz,
  share_count int not null default 0,
  created_at  timestamptz not null default now(),
  modified_at timestamptz not null default now()
);

create table if not exists public.files (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  mime_type    text,
  size         bigint not null default 0,
  folder_id    uuid references public.folders(id) on delete cascade,
  owner_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  storage_path text not null unique,
  starred      boolean not null default false,
  trashed_at   timestamptz,
  share_count  int not null default 0,
  created_at   timestamptz not null default now(),
  modified_at  timestamptz not null default now()
);

-- Edges of the sharing graph: subject --relation--> object
create table if not exists public.permissions (
  id          uuid primary key default gen_random_uuid(),
  object_type text not null check (object_type in ('file','folder')),
  object_id   uuid not null,
  subject_id  uuid not null references auth.users(id) on delete cascade,
  relation    text not null check (relation in ('editor','commenter','viewer')),
  granted_by  uuid default auth.uid() references auth.users(id) on delete set null,
  created_at  timestamptz not null default now(),
  unique (object_type, object_id, subject_id)
);
create index if not exists permissions_subject_idx on public.permissions(subject_id);
create index if not exists permissions_object_idx  on public.permissions(object_type, object_id);

-- Per-user open history; feeds the suggestion score
create table if not exists public.activity (
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  object_type text not null check (object_type in ('file','folder')),
  object_id   uuid not null,
  open_count  int not null default 0,
  last_opened timestamptz,
  primary key (user_id, object_type, object_id)
);

create table if not exists public.notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  actor_id    uuid references auth.users(id) on delete set null,
  type        text not null default 'share',
  message     text not null,
  object_type text,
  object_id   uuid,
  seq         bigint not null default 0,
  is_read     boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists notifications_user_seq_idx on public.notifications(user_id, seq);
create index if not exists files_folder_idx   on public.files(folder_id);
create index if not exists folders_parent_idx on public.folders(parent_id);

-- ---------- Rank + access check (Algorithm 1 from the paper) ----------
create or replace function public.rank_of(r text) returns int
language sql immutable as $$
  select case r when 'owner' then 4 when 'editor' then 3 when 'commenter' then 2 when 'viewer' then 1 else 0 end
$$;

-- Direct edge first, then walk up the parent chain (at most 50 levels).
create or replace function public.has_access(p_type text, p_id uuid, p_need text)
returns boolean language plpgsql stable security definer set search_path = public as $$
declare v_owner uuid; v_folder uuid;
begin
  if p_type = 'file' then
    select owner_id, folder_id into v_owner, v_folder from files where id = p_id;
    if not found then return false; end if;
    if v_owner = auth.uid() then return true; end if;
    if exists (select 1 from permissions where object_type='file' and object_id=p_id
               and subject_id=auth.uid() and rank_of(relation) >= rank_of(p_need)) then
      return true;
    end if;
  else
    v_folder := p_id;
    select owner_id into v_owner from folders where id = p_id;
    if not found then return false; end if;
    if v_owner = auth.uid() then return true; end if;
  end if;
  if v_folder is null then return false; end if;
  return exists (
    with recursive chain(id, parent_id, depth) as (
      select id, parent_id, 0 from folders where id = v_folder
      union all
      select f.id, f.parent_id, c.depth + 1 from folders f join chain c on f.id = c.parent_id where c.depth < 50
    )
    select 1 from chain c
    join permissions p on p.object_type='folder' and p.object_id=c.id and p.subject_id=auth.uid()
                      and rank_of(p.relation) >= rank_of(p_need)
  );
end $$;

create or replace function public.is_owner(p_type text, p_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case when p_type = 'file'
    then exists (select 1 from files   where id = p_id and owner_id = auth.uid())
    else exists (select 1 from folders where id = p_id and owner_id = auth.uid()) end
$$;

-- ---------- Triggers --------------------------------------------------
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'name', split_part(new.email,'@',1)))
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Folder cycle guard (a folder can't be moved into its own subtree)
create or replace function public.prevent_folder_cycle() returns trigger
language plpgsql security definer set search_path = public as $$
declare cur uuid := new.parent_id; depth int := 0;
begin
  while cur is not null loop
    if cur = new.id then raise exception 'A folder cannot be moved into itself or its own subfolder'; end if;
    select parent_id into cur from folders where id = cur;
    depth := depth + 1;
    if depth > 100 then raise exception 'Folder nesting is too deep'; end if;
  end loop;
  return new;
end $$;
drop trigger if exists folders_no_cycle on public.folders;
create trigger folders_no_cycle before insert or update of parent_id on public.folders
  for each row execute function public.prevent_folder_cycle();

create or replace function public.touch_modified() returns trigger language plpgsql as $$
begin
  if new.name is distinct from old.name then new.modified_at := now(); end if;
  return new;
end $$;
drop trigger if exists files_touch on public.files;
create trigger files_touch before update on public.files for each row execute function public.touch_modified();
drop trigger if exists folders_touch on public.folders;
create trigger folders_touch before update on public.folders for each row execute function public.touch_modified();

-- Sharing: keep share_count current and notify the new collaborator
create or replace function public.on_permission_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_type text; v_id uuid; v_name text; v_actor text; v_count int;
begin
  v_type := coalesce(new.object_type, old.object_type);
  v_id   := coalesce(new.object_id, old.object_id);
  select count(*) into v_count from permissions where object_type = v_type and object_id = v_id;
  if v_type = 'file' then
    update files set share_count = v_count where id = v_id;
    select name into v_name from files where id = v_id;
  else
    update folders set share_count = v_count where id = v_id;
    select name into v_name from folders where id = v_id;
  end if;
  if tg_op = 'INSERT' then
    select coalesce(name, email) into v_actor from profiles where id = new.granted_by;
    insert into notifications (user_id, actor_id, type, message, object_type, object_id)
    values (new.subject_id, new.granted_by, 'share',
            coalesce(v_actor,'Someone') || ' shared "' || coalesce(v_name,'an item') || '" with you', v_type, v_id);
  end if;
  return null;
end $$;
drop trigger if exists permissions_change on public.permissions;
create trigger permissions_change after insert or delete on public.permissions
  for each row execute function public.on_permission_change();

-- Remove dangling permission edges when an item is deleted
create or replace function public.cleanup_permissions() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from permissions where object_type = tg_argv[0] and object_id = old.id;
  return old;
end $$;
drop trigger if exists files_cleanup on public.files;
create trigger files_cleanup after delete on public.files for each row execute function public.cleanup_permissions('file');
drop trigger if exists folders_cleanup on public.folders;
create trigger folders_cleanup after delete on public.folders for each row execute function public.cleanup_permissions('folder');

-- Notification sequence numbers: unread badge = last_seq - last_read_seq
create or replace function public.assign_notification_seq() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update profiles set last_seq = last_seq + 1 where id = new.user_id returning last_seq into new.seq;
  return new;
end $$;
drop trigger if exists notifications_seq on public.notifications;
create trigger notifications_seq before insert on public.notifications
  for each row execute function public.assign_notification_seq();

-- ---------- RPCs ------------------------------------------------------
create or replace function public.find_user_by_email(p_email text)
returns table (id uuid, email text, name text)
language sql stable security definer set search_path = public as $$
  select p.id, p.email, p.name from profiles p
  where lower(p.email) = lower(trim(p_email)) and p.id <> auth.uid() limit 1
$$;

create or replace function public.touch_object(p_type text, p_id uuid) returns void
language sql as $$
  insert into activity (user_id, object_type, object_id, open_count, last_opened)
  values (auth.uid(), p_type, p_id, 1, now())
  on conflict (user_id, object_type, object_id)
  do update set open_count = activity.open_count + 1, last_opened = now()
$$;

create or replace function public.mark_all_read() returns void
language plpgsql security definer set search_path = public as $$
begin
  update profiles set last_read_seq = last_seq where id = auth.uid();
  update notifications set is_read = true where user_id = auth.uid() and not is_read;
end $$;

-- ---------- Row Level Security ----------------------------------------
alter table public.profiles      enable row level security;
alter table public.folders       enable row level security;
alter table public.files         enable row level security;
alter table public.permissions   enable row level security;
alter table public.activity      enable row level security;
alter table public.notifications enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (
  id = auth.uid()
  or exists (select 1 from public.files   f where f.owner_id = profiles.id)
  or exists (select 1 from public.folders d where d.owner_id = profiles.id)
  or exists (select 1 from public.permissions p where p.subject_id = profiles.id or p.granted_by = profiles.id)
);

-- folders
drop policy if exists folders_select on public.folders;
drop policy if exists folders_insert on public.folders;
drop policy if exists folders_update on public.folders;
drop policy if exists folders_delete on public.folders;
create policy folders_select on public.folders for select to authenticated
  using (owner_id = auth.uid() or public.has_access('folder', id, 'viewer'));
create policy folders_insert on public.folders for insert to authenticated
  with check (owner_id = auth.uid() and (parent_id is null or public.has_access('folder', parent_id, 'editor')));
create policy folders_update on public.folders for update to authenticated
  using (owner_id = auth.uid() or public.has_access('folder', id, 'editor'))
  with check (parent_id is null or public.has_access('folder', parent_id, 'editor'));
create policy folders_delete on public.folders for delete to authenticated using (owner_id = auth.uid());

-- files
drop policy if exists files_select on public.files;
drop policy if exists files_insert on public.files;
drop policy if exists files_update on public.files;
drop policy if exists files_delete on public.files;
create policy files_select on public.files for select to authenticated
  using (owner_id = auth.uid() or public.has_access('file', id, 'viewer'));
create policy files_insert on public.files for insert to authenticated
  with check (owner_id = auth.uid() and (folder_id is null or public.has_access('folder', folder_id, 'editor')));
create policy files_update on public.files for update to authenticated
  using (owner_id = auth.uid() or public.has_access('file', id, 'editor'))
  with check (folder_id is null or public.has_access('folder', folder_id, 'editor'));
create policy files_delete on public.files for delete to authenticated using (owner_id = auth.uid());

-- permissions (only the owner of an item can change who it is shared with)
drop policy if exists perms_select on public.permissions;
drop policy if exists perms_insert on public.permissions;
drop policy if exists perms_update on public.permissions;
drop policy if exists perms_delete on public.permissions;
create policy perms_select on public.permissions for select to authenticated
  using (subject_id = auth.uid() or public.has_access(object_type, object_id, 'viewer'));
create policy perms_insert on public.permissions for insert to authenticated
  with check (public.is_owner(object_type, object_id) and granted_by = auth.uid());
create policy perms_update on public.permissions for update to authenticated
  using (public.is_owner(object_type, object_id)) with check (public.is_owner(object_type, object_id));
create policy perms_delete on public.permissions for delete to authenticated
  using (public.is_owner(object_type, object_id) or subject_id = auth.uid());

-- activity + notifications (each user sees only their own)
drop policy if exists activity_all on public.activity;
create policy activity_all on public.activity for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists notif_select on public.notifications;
drop policy if exists notif_update on public.notifications;
drop policy if exists notif_delete on public.notifications;
create policy notif_select on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notif_update on public.notifications for update to authenticated using (user_id = auth.uid());
create policy notif_delete on public.notifications for delete to authenticated using (user_id = auth.uid());

-- ---------- Storage ---------------------------------------------------
-- Objects are stored at  <owner-uuid>/<file-uuid>
insert into storage.buckets (id, name, public, file_size_limit)
values ('drive', 'drive', false, 52428800)          -- 50 MB per file (free-plan limit)
on conflict (id) do nothing;

drop policy if exists drive_insert on storage.objects;
drop policy if exists drive_select on storage.objects;
drop policy if exists drive_update on storage.objects;
drop policy if exists drive_delete on storage.objects;
create policy drive_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'drive' and (storage.foldername(name))[1] = auth.uid()::text);
create policy drive_update on storage.objects for update to authenticated
  using (bucket_id = 'drive' and (storage.foldername(name))[1] = auth.uid()::text);
create policy drive_delete on storage.objects for delete to authenticated
  using (bucket_id = 'drive' and (storage.foldername(name))[1] = auth.uid()::text);
create policy drive_select on storage.objects for select to authenticated using (
  bucket_id = 'drive' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.files f where f.storage_path = name and public.has_access('file', f.id, 'viewer'))
  )
);

-- ---------- Realtime --------------------------------------------------
do $$ begin
  alter publication supabase_realtime add table public.notifications;
exception when others then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.permissions;
exception when others then null; end $$;
