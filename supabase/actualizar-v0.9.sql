-- Arte en Línea 0.9 · Ejecutar completo después de actualizar-v0.8.sql.
-- Sólo simulación: no se cobra, reserva, publica ni cambia el stock.
begin;
do $$ begin
  if to_regclass('public.gallery_collections') is null then
    raise exception 'Primero ejecutá actualizar-v0.8.sql.';
  end if;
end $$;

create table if not exists public.gallery_trial_orders (
  id uuid primary key default gen_random_uuid(),
  buyer uuid not null references public.gallery_profiles(id) on delete cascade,
  seller uuid not null references public.gallery_profiles(id) on delete cascade,
  batch uuid not null,
  artist_name text not null,
  items jsonb not null check(jsonb_typeof(items)='array' and jsonb_array_length(items)>0),
  cents bigint not null check(cents>0),
  status text not null default 'pendiente' check(status in ('pendiente','preparando','entregado','completado','cancelado')),
  created_at timestamptz not null default now(),
  history jsonb not null default '[]',
  check(buyer<>seller),
  unique(buyer,batch,seller)
);
alter table public.gallery_trial_orders enable row level security;
revoke all on public.gallery_trial_orders from public,anon,authenticated;
create index if not exists trial_buyer_time on public.gallery_trial_orders(buyer,created_at desc);
create index if not exists trial_seller_time on public.gallery_trial_orders(seller,created_at desc);

-- La cuenta, el precio y la disponibilidad se comprueban en la base.
-- La misma llave de intento no vuelve a consumir el carrito si se perdió la respuesta.
create or replace function public.gallery_trial_checkout(p_owner uuid,p_batch uuid,p_expected jsonb)
returns integer language plpgsql security definer set search_path='' as $$
declare
  n integer;
  actual jsonb;
  snapshot jsonb;
begin
  if auth.uid() is null or auth.uid() is distinct from p_owner or p_batch is null then
    raise exception 'Sesión inválida.' using errcode='42501';
  end if;
  -- Comparte el bloqueo por usuario con gallery_collection de la 0.8.
  perform 1 from public.gallery_profiles where id=p_owner for update;
  if not found then raise exception 'Falta el perfil.'; end if;
  select count(*) into n from public.gallery_trial_orders where buyer=p_owner and batch=p_batch;
  if n>0 then return n; end if;
  if jsonb_typeof(p_expected) is distinct from 'array' or jsonb_array_length(p_expected) not between 1 and 200 then
    raise exception 'Carrito inválido.' using errcode='PT400';
  end if;
  if (select count(distinct batch) from public.gallery_trial_orders where buyer=p_owner and created_at>now()-interval '1 hour')>=10 then
    raise exception 'Límite de pruebas por hora.' using errcode='PT429';
  end if;
  -- Una única lectura reúne todas las filas visibles, sin confiar en importes del cliente.
  -- Un artículo retirado, privado o vendido invalida la operación entera.
  select count(*),
    jsonb_agg(jsonb_build_object('id',w.id,'version',w.version,'cents',(w.price*100)::bigint) order by w.id),
    jsonb_agg(jsonb_build_object('artist',w.artist_id,'name',p.name,'item',
      jsonb_build_object('title',w.title,'type',w.type,'cents',(w.price*100)::bigint,
        'delivery',w.delivery,'format',w.file_format,'id',w.id)) order by w.id)
    into n,actual,snapshot
  from public.gallery_collections c
  left join public.gallery_public_works w on w.id=c.work_id and w.availability='disponible' and w.artist_id<>p_owner
  left join public.gallery_public_profiles p on p.id=w.artist_id
  where c.owner_id=p_owner and c.kind='cart';
  if n=0 or actual is distinct from p_expected
     or exists(select 1 from jsonb_array_elements(snapshot) s where s->>'artist' is null or s->>'name' is null) then
    raise exception 'El carrito o el catálogo cambió.' using errcode='PT409';
  end if;
  insert into public.gallery_trial_orders(buyer,seller,batch,artist_name,items,cents,history)
    select p_owner,(s->>'artist')::uuid,p_batch,s->>'name',
      jsonb_agg(s->'item' order by s->'item'->>'title'),sum((s->'item'->>'cents')::bigint),
      jsonb_build_array(jsonb_build_object('status','pendiente','at',now(),'actor','comprador'))
    from jsonb_array_elements(snapshot) s group by s->>'artist',s->>'name';
  get diagnostics n = row_count;
  delete from public.gallery_collections where owner_id=p_owner and kind='cart';
  return n;
end;
$$;
revoke all on function public.gallery_trial_checkout(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.gallery_trial_checkout(uuid,uuid,jsonb) to authenticated;

-- Bandejas privadas. Se devuelven importes simulados y nombres artísticos,
-- nunca identificadores de cuentas, correos, direcciones ni datos de contacto.
create or replace function public.gallery_trial_inbox(p_owner uuid,p_view text,p_filter text default 'todos',p_page integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  result jsonb;
begin
  if auth.uid() is null or auth.uid() is distinct from p_owner or p_view is null or
    p_view not in ('compras','ventas','admin') or (p_view='admin' and public.gallery_is_admin() is not true)
  then raise exception 'Acceso no permitido.' using errcode='42501'; end if;
  if p_page is null or p_page not between 0 and 100000 or p_filter is null or
    p_filter not in ('todos','activos','completado','cancelado') then raise exception 'Filtro inválido.'; end if;
  with mine as (
    select * from public.gallery_trial_orders
      where (p_view='compras' and buyer=p_owner) or (p_view='ventas' and seller=p_owner) or p_view='admin'
  ), filtered as (
    select * from mine where p_filter='todos' or status=p_filter or
      (p_filter='activos' and status not in ('completado','cancelado'))
  ), page as (
    select id,artist_name,items,cents,status,history,created_at
    from filtered order by created_at desc,id desc limit 10 offset (p_page*10)
  )
  select jsonb_build_object(
    'total',count(*),'active',count(*) filter(where status not in ('completado','cancelado')),
    'completed',count(*) filter(where status='completado'),
    'amount',coalesce(sum(cents) filter(where status='completado'),0),
    'matches',(select count(*) from filtered),
    'orders',coalesce((select jsonb_agg(to_jsonb(q) order by created_at desc,id desc) from page q),'[]')
  ) into result from mine;
  return result;
end;
$$;
revoke all on function public.gallery_trial_inbox(uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.gallery_trial_inbox(uuid,text,text,integer) to authenticated;

create or replace function public.gallery_trial_move(p_owner uuid,p_id uuid,p_view text,p_from text,p_to text)
returns text language plpgsql security definer set search_path='' as $$
declare
  row_data public.gallery_trial_orders;
  actor text;
begin
  if auth.uid() is null or auth.uid() is distinct from p_owner then
    raise exception 'Sesión inválida.' using errcode='42501';
  end if;
  select * into row_data from public.gallery_trial_orders where id=p_id and
    ((p_view='compras' and buyer=p_owner) or (p_view='ventas' and seller=p_owner)
    or (p_view='admin' and public.gallery_is_admin())) for update;
  if not found then raise exception 'Acceso no permitido.' using errcode='42501'; end if;
  if row_data.status is distinct from p_from then raise exception 'El pedido cambió.' using errcode='PT409'; end if;
  if p_view='compras' and ((p_from='entregado' and p_to='completado')
     or (p_from in ('pendiente','preparando') and p_to='cancelado')) then actor:='comprador';
  elsif p_view='ventas' and ((p_from in ('pendiente','preparando') and p_to='cancelado')
     or (public.gallery_artist_enabled(p_owner) and
       ((p_from='pendiente' and p_to='preparando') or (p_from='preparando' and p_to='entregado'))))
     then actor:='artista';
  elsif p_view='admin' and p_from in ('pendiente','preparando','entregado') and p_to='cancelado'
    then actor:='administración';
  else raise exception 'Acción no permitida.' using errcode='42501'; end if;
  update public.gallery_trial_orders set status=p_to,
    history=history || jsonb_build_array(jsonb_build_object('status',p_to,'at',clock_timestamp(),'actor',actor))
    where id=p_id;
  return p_to;
end;
$$;
revoke all on function public.gallery_trial_move(uuid,uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.gallery_trial_move(uuid,uuid,text,text,text) to authenticated;
notify pgrst, 'reload schema';
commit;
