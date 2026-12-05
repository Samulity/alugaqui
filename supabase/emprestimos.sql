begin;

-- Impede gravações diretas pela Data API enquanto o fluxo é instalado.
lock table public.emprestimos, public.ferramentas in share row exclusive mode;
revoke insert, update, delete on public.emprestimos from public, anon, authenticated;
drop policy emprestimos_solicitacao_propria on public.emprestimos;
drop policy emprestimos_gestao_admin on public.emprestimos;

create policy emprestimos_leitura_admin on public.emprestimos
  for select to authenticated using ((select private.eh_administrador()));

-- Se houver aprovações conflitantes anteriores, a transação inteira será cancelada.
create unique index emprestimos_um_aprovado_por_ferramenta_idx
  on public.emprestimos (id_ferramenta) where status = 'aprovado';

-- Sincroniza a disponibilidade das ferramentas com empréstimos ativos já existentes.
update public.ferramentas as f
set disponivel = false
where f.disponivel and exists (
  select 1 from public.emprestimos as e
  where e.id_ferramenta = f.id_ferramenta and e.status = 'aprovado'
);

create function private.verificar_disponibilidade_em_emprestimo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.disponivel and exists (
    select 1 from public.emprestimos
    where id_ferramenta = new.id_ferramenta and status = 'aprovado'
  ) then
    raise exception 'A ferramenta tem um empréstimo ativo.';
  end if;
  return new;
end;
$$;

revoke all on function private.verificar_disponibilidade_em_emprestimo()
  from public, anon, authenticated;

create trigger ferramentas_verificar_disponibilidade
  before update of disponivel on public.ferramentas
  for each row execute function private.verificar_disponibilidade_em_emprestimo();

create function public.solicitar_emprestimo(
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

create function public.gerenciar_emprestimo(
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
    where id_ferramenta = pedido.id_ferramenta for update;

    if not disponivel_atual or exists (
      select 1 from public.emprestimos
      where id_ferramenta = pedido.id_ferramenta and status = 'aprovado'
    ) then
      raise exception 'A ferramenta já está indisponível para aprovação.';
    end if;

    update public.emprestimos set status = 'aprovado', data_devolucao = null
    where id_emprestimo = pedido.id_emprestimo;
    update public.ferramentas set disponivel = false
    where id_ferramenta = pedido.id_ferramenta;
  elsif p_acao = 'devolver' and pedido.status = 'aprovado' then
    if hoje < pedido.data_inicio then
      raise exception 'A devolução não pode ser registrada antes da data de início.';
    end if;

    perform 1 from public.ferramentas
    where id_ferramenta = pedido.id_ferramenta for update;

    update public.emprestimos set status = 'devolvido', data_devolucao = hoje
    where id_emprestimo = pedido.id_emprestimo;
    update public.ferramentas set disponivel = true
    where id_ferramenta = pedido.id_ferramenta;
  else
    raise exception 'A ação não é permitida para o status atual do empréstimo.';
  end if;
end;
$$;

revoke all on function public.solicitar_emprestimo(bigint, date, date) from public, anon, authenticated;
revoke all on function public.gerenciar_emprestimo(bigint, text) from public, anon, authenticated;
grant execute on function public.solicitar_emprestimo(bigint, date, date) to authenticated;
grant execute on function public.gerenciar_emprestimo(bigint, text) to authenticated;

commit;
