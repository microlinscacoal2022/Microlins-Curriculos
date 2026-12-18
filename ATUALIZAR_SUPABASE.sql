-- Microlins Cacoal | Código de uso único para uma exportação PDF
-- Execute no Supabase SQL Editor antes de publicar index.html e app.js.
-- O código é consumido na validação e gera um crédito individual de PDF.

create table if not exists public.curriculos_pdf_creditos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users(id) on delete cascade,
  curriculo_id uuid not null references public.curriculos(id) on delete cascade,
  criado_em timestamptz not null default now(),
  consumido_em timestamptz
);

create unique index if not exists curriculos_pdf_creditos_um_pendente_por_curriculo
  on public.curriculos_pdf_creditos (usuario_id, curriculo_id)
  where consumido_em is null;

alter table public.curriculos_pdf_creditos enable row level security;
revoke all on public.curriculos_pdf_creditos from anon, authenticated;

create or replace function public.resgatar_codigo_pdf_unico(p_codigo text, p_curriculo uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_codigo text;
begin
  if v_user is null then raise exception 'É necessário entrar na conta.'; end if;
  if not exists (select 1 from public.curriculos c where c.id = p_curriculo and c.usuario_id = v_user) then
    raise exception 'Currículo não encontrado nesta conta.';
  end if;
  if exists (select 1 from public.curriculos_pdf_creditos x where x.usuario_id=v_user and x.curriculo_id=p_curriculo and x.consumido_em is null) then
    raise exception 'Este currículo já possui uma autorização de PDF disponível.';
  end if;

  -- Atualização condicional torna o resgate atômico: dois usuários não podem
  -- resgatar o mesmo código simultaneamente.
  update public.curriculos_codigos
     set usado_em = now()
   where upper(trim(codigo)) = upper(trim(p_codigo))
     and usado_em is null
   returning codigo into v_codigo;

  if v_codigo is null then raise exception 'Código inválido ou já utilizado.'; end if;

  insert into public.curriculos_pdf_creditos(usuario_id, curriculo_id)
  values (v_user, p_curriculo);
  return true;
end;
$$;

create or replace function public.tem_credito_pdf_unico(p_curriculo uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.curriculos_pdf_creditos x
    where x.usuario_id = auth.uid()
      and x.curriculo_id = p_curriculo
      and x.consumido_em is null
  );
$$;

create or replace function public.consumir_credito_pdf_unico(p_curriculo uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare v_id uuid;
begin
  if auth.uid() is null then raise exception 'É necessário entrar na conta.'; end if;
  update public.curriculos_pdf_creditos
     set consumido_em = now()
   where id = (
     select x.id from public.curriculos_pdf_creditos x
     where x.usuario_id = auth.uid()
       and x.curriculo_id = p_curriculo
       and x.consumido_em is null
     order by x.criado_em desc
     limit 1
     for update
   )
   and consumido_em is null
  returning id into v_id;
  return v_id is not null;
end;
$$;

revoke all on function public.resgatar_codigo_pdf_unico(text, uuid) from public, anon;
revoke all on function public.tem_credito_pdf_unico(uuid) from public, anon;
revoke all on function public.consumir_credito_pdf_unico(uuid) from public, anon;
grant execute on function public.resgatar_codigo_pdf_unico(text, uuid) to authenticated;
grant execute on function public.tem_credito_pdf_unico(uuid) to authenticated;
grant execute on function public.consumir_credito_pdf_unico(uuid) to authenticated;


-- Atualiza imediatamente o cache de funções usado pela API do Supabase/PostgREST.
NOTIFY pgrst, 'reload schema';
