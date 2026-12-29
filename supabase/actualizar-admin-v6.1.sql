-- Ejecutar después de schema.sql v5/v6. Repetible, sin borrar datos.
begin;

-- Correos para el panel administrativo de Arte en Línea.
-- No concede acceso directo a auth.users ni expone correos en las vistas públicas.
create or replace function public.gallery_admin_contacts()
returns table (artist_id uuid, email text, email_confirmed boolean)
language plpgsql security definer set search_path = '' as $$
begin
  if not public.gallery_is_admin() then
    raise exception 'Acceso exclusivo de administración.' using errcode = '42501';
  end if;
  return query
    select p.id, u.email::text, (u.email_confirmed_at is not null)
    from public.gallery_profiles p join auth.users u on u.id = p.id
    order by p.created_at, p.id;
end;
$$;
revoke all on function public.gallery_admin_contacts() from public, anon, authenticated;
grant execute on function public.gallery_admin_contacts() to authenticated;

notify pgrst, 'reload schema';
commit;
