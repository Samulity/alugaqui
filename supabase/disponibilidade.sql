begin;

lock table public.ferramentas, public.manutencoes_ferramentas, public.emprestimos
  in share row exclusive mode;

alter table public.ferramentas
  add column disponivel_admin boolean not null default true,
  add column estado_para_revisao text;

alter table public.manutencoes_ferramentas
  add column status_para_revisao text;

drop trigger ferramentas_verificar_disponibilidade on public.ferramentas;
drop function private.verificar_disponibilidade_em_emprestimo();

-- Preserva os bloqueios legados. A marcação anterior de itens emprestados é ambígua.
with estados as (
  select id_ferramenta, case
    when lower(btrim(estado)) in ('ok', 'bom', 'boa', 'bom estado') then 'bom_estado'
    when lower(btrim(estado)) in ('revisão recomendada', 'revisao recomendada') then 'revisao_recomendada'
    when lower(btrim(estado)) in ('necessita de manutenção', 'necessita de manutencao', 'necessita manutenção', 'necessita manutencao') then 'necessita_manutencao'
  end as normalizado
  from public.ferramentas
)
update public.ferramentas as f
set disponivel_admin = f.disponivel,
    estado_para_revisao = case when e.normalizado is null then f.estado end,
    estado = coalesce(e.normalizado, 'necessita_manutencao')
from estados as e
where f.id_ferramenta = e.id_ferramenta;

with status_normalizados as (
  select id_manutencao_ferramenta, case
    when lower(btrim(status)) in ('agendada', 'agendado') then 'agendada'
    when lower(btrim(status)) in ('em andamento', 'em revisão', 'em revisao') then 'em_andamento'
    when lower(btrim(status)) in ('concluída', 'concluida', 'concluído', 'concluido', 'finalizada', 'finalizado') then 'concluida'
  end as normalizado
  from public.manutencoes_ferramentas
)
update public.manutencoes_ferramentas as m
set status_para_revisao = case when s.normalizado is null then m.status end,
    status = coalesce(s.normalizado, 'em_andamento')
from status_normalizados as s
where m.id_manutencao_ferramenta = s.id_manutencao_ferramenta;

alter table public.ferramentas
  add constraint ferramentas_estado_valido
  check (estado in ('bom_estado', 'revisao_recomendada', 'necessita_manutencao'));

alter table public.manutencoes_ferramentas
  add constraint manutencoes_status_valido
  check (status in ('agendada', 'em_andamento', 'concluida'));

-- A ferramenta é o ponto de bloqueio compartilhado pelas operações.
create function private.calcular_disponibilidade_ferramenta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.disponivel := new.disponivel_admin
    and new.estado <> 'necessita_manutencao'
    and not exists (
      select 1 from public.emprestimos as e
      where e.id_ferramenta = new.id_ferramenta and e.status = 'aprovado'
    )
    and not exists (
      select 1 from public.manutencoes_ferramentas as m
      where m.id_ferramenta = new.id_ferramenta and m.status = 'em_andamento'
    );
  return new;
end;
$$;

create trigger ferramentas_calcular_disponibilidade
  before insert or update on public.ferramentas
  for each row execute function private.calcular_disponibilidade_ferramenta();

-- Antes da gravação, bloqueia a ferramenta antiga e a nova em ordem de ID.
-- Depois da gravação, recalcula com os dados já atualizados na mesma transação.
create function private.sincronizar_manutencao_ferramenta()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ferramenta_anterior bigint;
  ferramenta_atual bigint;
begin
  if tg_op <> 'INSERT' then
    ferramenta_anterior := old.id_ferramenta;
  end if;

  if tg_op <> 'DELETE' then
    ferramenta_atual := new.id_ferramenta;
  end if;

  if tg_when = 'BEFORE' then
    perform 1 from public.ferramentas
    where id_ferramenta in (ferramenta_anterior, ferramenta_atual)
    order by id_ferramenta for no key update;
  else
    update public.ferramentas set disponivel = disponivel
    where id_ferramenta in (ferramenta_anterior, ferramenta_atual);
  end if;

  if tg_op = 'DELETE' then return old; end if;
  return new;
end;
$$;

create trigger manutencoes_bloquear_ferramentas
  before insert or update or delete on public.manutencoes_ferramentas
  for each row execute function private.sincronizar_manutencao_ferramenta();

create trigger manutencoes_recalcular_ferramentas
  after insert or update or delete on public.manutencoes_ferramentas
  for each row execute function private.sincronizar_manutencao_ferramenta();

revoke all on function private.calcular_disponibilidade_ferramenta() from public, anon, authenticated;
revoke all on function private.sincronizar_manutencao_ferramenta() from public, anon, authenticated;

update public.ferramentas set disponivel = disponivel;
create or replace function public.solicitar_emprestimo(
  p_id_ferramenta bigint,
  p_data_inicio date,
  p_data_prevista date
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  solicitante uuid := auth.uid();
begin
  if solicitante is null or not exists (
    select 1 from public.perfis where user_id = solicitante and perfil = 'usuario'
  ) then
    raise exception 'Apenas usuários comuns podem solicitar empréstimos.' using errcode = '42501';
  end if;

  if p_data_inicio is null or p_data_prevista is null or p_data_prevista < p_data_inicio then
    raise exception 'A devolução prevista deve ser na data de início ou depois.';
  end if;

  perform 1
  from public.ferramentas as f
  join public.categorias_ferramentas as c using (id_categoria_ferramenta)
  where f.id_ferramenta = p_id_ferramenta and f.disponivel and c.ativo
  for share of f, c;

  if not found then
    raise exception 'Ferramenta indisponível para solicitação.';
  end if;

  insert into public.emprestimos (id_ferramenta, user_id, data_inicio, data_prevista, status)
  values (p_id_ferramenta, solicitante, p_data_inicio, p_data_prevista, 'pendente');
end;
$$;

create or replace function public.gerenciar_emprestimo(
  p_id_emprestimo bigint,
  p_acao text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  pedido public.emprestimos%rowtype;
  disponivel_atual boolean;
  hoje date := (statement_timestamp() at time zone 'America/Sao_Paulo')::date;
begin
  if not private.eh_administrador() then
    raise exception 'Apenas administradores podem gerenciar empréstimos.' using errcode = '42501';
  end if;

  select * into pedido from public.emprestimos
  where id_emprestimo = p_id_emprestimo for update;

  if not found then
    raise exception 'Empréstimo não encontrado.';
  end if;

  if p_acao = 'recusar' and pedido.status = 'pendente' then
    update public.emprestimos set status = 'recusado'
    where id_emprestimo = pedido.id_emprestimo;
  elsif p_acao = 'aprovar' and pedido.status = 'pendente' then
    -- A mesma linha é bloqueada mesmo quando os pedidos têm IDs diferentes.
    select disponivel into disponivel_atual from public.ferramentas
    where id_ferramenta = pedido.id_ferramenta for no key update;

    if disponivel_atual is distinct from true then
      raise exception 'A ferramenta já está indisponível para aprovação.';
    end if;

    update public.emprestimos set status = 'aprovado', data_devolucao = null
    where id_emprestimo = pedido.id_emprestimo;
    update public.ferramentas set disponivel = disponivel
    where id_ferramenta = pedido.id_ferramenta;
  elsif p_acao = 'devolver' and pedido.status = 'aprovado' then
    if hoje < pedido.data_inicio then
      raise exception 'A devolução não pode ser registrada antes da data de início.';
    end if;

    perform 1 from public.ferramentas
    where id_ferramenta = pedido.id_ferramenta for no key update;

    update public.emprestimos set status = 'devolvido', data_devolucao = hoje
    where id_emprestimo = pedido.id_emprestimo;
    update public.ferramentas set disponivel = disponivel
    where id_ferramenta = pedido.id_ferramenta;
  else
    raise exception 'A ação não é permitida para o status atual do empréstimo.';
  end if;
end;
$$;

commit;
