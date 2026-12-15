-- Arte en Línea: sumar una cuenta administradora sin quitar administradores existentes.
-- Ejecutar solo desde el SQL Editor del proyecto por una persona autorizada.
-- Primero debe existir la cuenta de Yanina (o de quien corresponda), con correo confirmado.
-- Cambiá únicamente EMAIL_DEL_ADMIN por su correo exacto. No hace falta su contraseña.
do $$
declare
  target_user uuid;
  target_email text := lower(btrim('EMAIL_DEL_ADMIN'));
  confirmed_at timestamptz;
begin
  if target_email = lower('EMAIL_' || 'DEL_ADMIN') or position('@' in target_email) < 2 then
    raise exception 'Reemplazá EMAIL_DEL_ADMIN por el correo real de la cuenta.';
  end if;
  select id, email_confirmed_at into target_user, confirmed_at
    from auth.users where lower(email) = target_email;
  if target_user is null then
    raise exception 'No existe esa cuenta. Primero debe registrarse desde la web.';
  end if;
  if confirmed_at is null then
    raise exception 'Primero debe confirmar el correo recibido al registrarse.';
  end if;
  insert into public.gallery_admins(user_id) values(target_user)
    on conflict(user_id) do nothing;
  raise notice 'Administración habilitada. La cuenta debe cerrar sesión y volver a ingresar.';
end;
$$;
