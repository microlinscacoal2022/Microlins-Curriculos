-- Microlins Conecta | Controle de acesso exclusivo para alunos
-- Execute no SQL Editor do Supabase como proprietário do projeto.
-- Depois, cadastre abaixo os e-mails autorizados dos alunos.

create table if not exists public.alunos_autorizados (
  email text primary key,
  nome text,
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  constraint alunos_autorizados_email_lower check (email = lower(email))
);

alter table public.alunos_autorizados enable row level security;
revoke all on public.alunos_autorizados from anon;
grant select on public.alunos_autorizados to authenticated;

drop policy if exists "aluno_consulta_propria_autorizacao" on public.alunos_autorizados;
create policy "aluno_consulta_propria_autorizacao"
on public.alunos_autorizados for select to authenticated
using (email = lower(coalesce(auth.jwt() ->> 'email', '')));

drop policy if exists "admin_gerencia_alunos_autorizados" on public.alunos_autorizados;
create policy "admin_gerencia_alunos_autorizados"
on public.alunos_autorizados for all to authenticated
using ((select public.is_curriculos_admin()))
with check ((select public.is_curriculos_admin()));

-- EXEMPLO: substitua pelos e-mails reais dos alunos autorizados.
-- insert into public.alunos_autorizados (email, nome)
-- values ('aluno@exemplo.com', 'Nome do aluno')
-- on conflict (email) do update set nome = excluded.nome, ativo = true;

-- Para bloquear um aluno sem apagar o cadastro:
-- update public.alunos_autorizados set ativo = false where email = 'aluno@exemplo.com';

-- Conferência da lista (execute como administrador no SQL Editor):
select email, nome, ativo, criado_em
from public.alunos_autorizados
order by nome nulls last, email;
