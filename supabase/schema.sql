begin;

create schema if not exists private;
grant usage on schema private to authenticated;
grant usage on schema public to authenticated;

create table public.perfis (
  id_perfil bigint generated always as identity primary key,
  user_id uuid not null unique references auth.users (id) on delete cascade,
  nome text not null,
  perfil text not null default 'usuario' check (perfil in ('usuario', 'administrador')),
  created_at timestamptz not null default now()
);

create table public.categorias_ferramentas (
  id_categoria_ferramenta bigint generated always as identity primary key,
  nome text not null,
  descricao text,
  ativo boolean not null default true
);

create table public.ferramentas (
  id_ferramenta bigint generated always as identity primary key,
  id_categoria_ferramenta bigint not null references public.categorias_ferramentas (id_categoria_ferramenta),
  nome text not null,
  estado text not null,
  disponivel boolean not null default true
);

create table public.emprestimos (
  id_emprestimo bigint generated always as identity primary key,
  id_ferramenta bigint not null references public.ferramentas (id_ferramenta),
  user_id uuid not null default auth.uid() references auth.users (id),
  data_inicio date not null,
  data_prevista date not null,
  data_devolucao date,
  status text not null default 'pendente'
    check (status in ('pendente', 'aprovado', 'recusado', 'devolvido', 'cancelado')),
  check (data_prevista >= data_inicio),
  check (data_devolucao is null or data_devolucao >= data_inicio)
);

create table public.manutencoes_ferramentas (
  id_manutencao_ferramenta bigint generated always as identity primary key,
  id_ferramenta bigint not null references public.ferramentas (id_ferramenta),
  descricao text not null,
  data_manutencao date not null,
  custo numeric(12, 2) not null default 0 check (custo >= 0),
  status text not null
);

create index ferramentas_categoria_idx on public.ferramentas (id_categoria_ferramenta);
create index emprestimos_ferramenta_idx on public.emprestimos (id_ferramenta);
create index emprestimos_usuario_idx on public.emprestimos (user_id);
create index manutencoes_ferramenta_idx on public.manutencoes_ferramentas (id_ferramenta);

alter table public.perfis enable row level security;
alter table public.categorias_ferramentas enable row level security;
alter table public.ferramentas enable row level security;
alter table public.emprestimos enable row level security;
alter table public.manutencoes_ferramentas enable row level security;

-- Permissões da Data API. As políticas abaixo limitam o acesso por linha.
revoke all on table public.perfis, public.categorias_ferramentas, public.ferramentas,
  public.emprestimos, public.manutencoes_ferramentas from public, anon, authenticated;

grant select on public.perfis to authenticated;
grant select, insert, update, delete on public.categorias_ferramentas,
  public.ferramentas, public.emprestimos, public.manutencoes_ferramentas to authenticated;

create policy perfis_leitura_propria on public.perfis
  for select to authenticated using (user_id = (select auth.uid()));

-- A função lê o próprio perfil com as permissões do usuário autenticado.
create function private.eh_administrador()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1 from public.perfis
    where user_id = (select auth.uid()) and perfil = 'administrador'
  );
$$;

revoke all on function private.eh_administrador() from public, anon, authenticated;
grant execute on function private.eh_administrador() to authenticated;

create policy categorias_leitura_catalogo on public.categorias_ferramentas
  for select to authenticated using (true);

create policy ferramentas_leitura_catalogo on public.ferramentas
  for select to authenticated using (true);

create policy emprestimos_leitura_propria on public.emprestimos
  for select to authenticated using (user_id = (select auth.uid()));

create policy emprestimos_solicitacao_propria on public.emprestimos
  for insert to authenticated with check (
    user_id = (select auth.uid()) and status = 'pendente' and data_devolucao is null
  );

create policy categorias_gestao_admin on public.categorias_ferramentas
  for all to authenticated using ((select private.eh_administrador()))
  with check ((select private.eh_administrador()));

create policy ferramentas_gestao_admin on public.ferramentas
  for all to authenticated using ((select private.eh_administrador()))
  with check ((select private.eh_administrador()));

create policy emprestimos_gestao_admin on public.emprestimos
  for all to authenticated using ((select private.eh_administrador()))
  with check ((select private.eh_administrador()));

create policy manutencoes_gestao_admin on public.manutencoes_ferramentas
  for all to authenticated using ((select private.eh_administrador()))
  with check ((select private.eh_administrador()));

-- O cadastro sempre cria um perfil comum, independentemente dos metadados da conta.
create function private.criar_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfis (user_id, nome)
  values (new.id, coalesce(nullif(split_part(new.email, '@', 1), ''), 'Usuário'))
  on conflict (user_id) do nothing;
  return new;
end;
$$;

revoke all on function private.criar_perfil() from public, anon, authenticated;

create trigger criar_perfil_apos_cadastro
  after insert on auth.users
  for each row execute function private.criar_perfil();

insert into public.perfis (user_id, nome)
select id, coalesce(nullif(split_part(email, '@', 1), ''), 'Usuário')
from auth.users
on conflict (user_id) do nothing;

commit;
