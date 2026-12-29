-- Arte en Línea · 0.8. Ejecutar en el SQL Editor del proyecto existente.
-- Repetible. No cambia habilitaciones, obras, permisos editoriales ni archivos.
begin;
alter table public.gallery_memberships add column if not exists requested_at timestamptz;
create or replace function public.gallery_request_artist(p_owner uuid)
returns public.gallery_memberships language plpgsql security definer set search_path = '' as $$
declare result public.gallery_memberships;
begin
  if auth.uid() is null or p_owner is distinct from auth.uid() then
    raise exception 'Revisá tu sesión.' using errcode='42501';
  end if;
  update public.gallery_memberships set requested_at=now()
    where artist_id=p_owner and status='pendiente' and requested_at is null returning * into result;
  if not found then
    select * into result from public.gallery_memberships where artist_id=p_owner;
    if not found or result.status <> 'pendiente' then raise exception 'Actualizá los datos de tu participación.'; end if;
  end if;
  return result;
end;
$$;
revoke all on function public.gallery_request_artist(uuid) from public,anon,authenticated;
grant execute on function public.gallery_request_artist(uuid) to authenticated;

create or replace function public.gallery_clear_request()
returns trigger language plpgsql set search_path='' as $$
begin
  if new.status is distinct from old.status then new.requested_at := null; end if;
  return new;
end;
$$;
revoke all on function public.gallery_clear_request() from public,anon,authenticated;
drop trigger if exists gallery_clear_request on public.gallery_memberships;
create trigger gallery_clear_request before update of status on public.gallery_memberships
for each row execute function public.gallery_clear_request();

-- Sin acceso directo de los clientes; la función sólo opera sobre la sesión actual.
create table if not exists public.gallery_collections (
  owner_id uuid not null references public.gallery_profiles(id) on delete cascade,
  kind text not null check(kind in ('favorites','cart','following')),
  target_id uuid not null,
  work_id uuid generated always as (case when kind <> 'following' then target_id end) stored
    references public.gallery_works(id) on delete cascade,
  profile_id uuid generated always as (case when kind = 'following' then target_id end) stored
    references public.gallery_profiles(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key(owner_id,kind,target_id)
);
alter table public.gallery_collections enable row level security;
revoke all on public.gallery_collections from public,anon,authenticated;
create index if not exists gallery_favorite_totals on public.gallery_collections(work_id) where kind='favorites';
create index if not exists gallery_followed_profiles on public.gallery_collections(profile_id);
create index if not exists gallery_saved_works on public.gallery_collections(work_id);

create or replace function public.gallery_collection(p_owner uuid, p_changes jsonb default '[]', p_restore boolean default false)
returns jsonb language plpgsql security definer set search_path='' as $$
declare item jsonb; k text; target uuid; allowed boolean; result jsonb; totals jsonb;
begin
  if auth.uid() is null or p_owner is distinct from auth.uid() then
    raise exception 'Revisá tu sesión.' using errcode='42501';
  end if;
  if jsonb_typeof(p_changes) is distinct from 'array' or jsonb_array_length(p_changes)>600 then
    raise exception 'Selección inválida.';
  end if;
  if jsonb_array_length(p_changes)>0 then
    perform 1 from public.gallery_profiles where id=p_owner for update;
  end if;
  for item in select value from jsonb_array_elements(p_changes) loop
    k:=item->>'kind'; target:=(item->>'id')::uuid;
    if k is null or k not in ('favorites','cart','following') or target is null
       or jsonb_typeof(item->'keep') is distinct from 'boolean' then raise exception 'Selección inválida.'; end if;
    if not (item->>'keep')::boolean then
      delete from public.gallery_collections where owner_id=p_owner and kind=k and target_id=target;
      continue;
    end if;
    if k='following' then
      select exists(select 1 from public.gallery_public_profiles p where p.id=target and p.id<>p_owner) into allowed;
    else
      select exists(select 1 from public.gallery_public_works w where w.id=target
        and (k<>'cart' or (w.availability='disponible' and w.artist_id<>p_owner))) into allowed;
    end if;
    if not allowed then
      if p_restore then continue; end if;
      raise exception 'La obra o el perfil ya no están disponibles.';
    end if;
    insert into public.gallery_collections(owner_id,kind,target_id) values(p_owner,k,target) on conflict do nothing;
  end loop;
  if exists(select 1 from public.gallery_collections where owner_id=p_owner group by kind having count(*)>200) then
    raise exception 'Tu lista admite hasta 200 elementos.';
  end if;
  select coalesce(jsonb_object_agg(kind,ids),'{}') into result from (
    select kind,jsonb_agg(target_id order by added_at desc,target_id) ids
    from public.gallery_collections where owner_id=p_owner group by kind
  ) grouped;
  -- El autor recibe únicamente el total por obra propia. No se cuenta a sí mismo.
  select coalesce(jsonb_object_agg(work_id,n),'{}') into totals from (
    select c.work_id,count(*) n from public.gallery_collections c
    join public.gallery_works w on w.id=c.work_id
    where c.kind='favorites' and w.artist_id=p_owner and c.owner_id<>p_owner group by c.work_id
  ) stats;
  return result || jsonb_build_object('totals',totals,'owner',p_owner);
end;
$$;
revoke all on function public.gallery_collection(uuid,jsonb,boolean) from public,anon,authenticated;
grant execute on function public.gallery_collection(uuid,jsonb,boolean) to authenticated;
notify pgrst, 'reload schema';
commit;
