-- Demo admin user for Telco OSS AI Co-Pilot
-- Run this in Supabase SQL Editor.
-- Email: admin@telco-oss.id / Password: Demo1234!

begin;

create extension if not exists pgcrypto;

do $$
declare
  v_user_id uuid;
  v_email text := 'admin@telco-oss.id';
  v_password text := 'Demo1234!';
  v_encrypted text := crypt(v_password, gen_salt('bf'));
begin
  select id into v_user_id from auth.users where email = v_email limit 1;

  if v_user_id is null then
    v_user_id := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, email_change, email_change_token_new, recovery_token
    ) values (
      '00000000-0000-0000-0000-000000000000',
      v_user_id,
      'authenticated',
      'authenticated',
      v_email,
      v_encrypted,
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{"full_name":"Demo Admin","role":"admin","assigned_region":"ALL"}'::jsonb,
      now(),
      now(),
      '', '', '', ''
    );

    insert into auth.identities (
      id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
    ) values (
      gen_random_uuid(),
      v_user_id,
      v_user_id::text,
      format('{"sub":"%s","email":"%s","email_verified":true,"phone_verified":false}', v_user_id::text, v_email)::jsonb,
      'email',
      now(),
      now(),
      now()
    );
  else
    update auth.users
      set encrypted_password = v_encrypted,
          email_confirmed_at = coalesce(email_confirmed_at, now()),
          raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || '{"full_name":"Demo Admin","role":"admin","assigned_region":"ALL"}'::jsonb,
          updated_at = now()
      where id = v_user_id;
  end if;

  insert into public.profiles (id, email, full_name, role, assigned_region)
  values (v_user_id, v_email, 'Demo Admin', 'admin', 'ALL')
  on conflict (id) do update set
    email = excluded.email,
    full_name = excluded.full_name,
    role = 'admin',
    assigned_region = 'ALL';
end $$;

commit;

-- Verify:
-- select id, email, role from public.profiles where email = 'admin@telco-oss.id';
