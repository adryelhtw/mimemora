-- Resultado de um Presente Misterioso já aberto: qualquer pessoa que possa ver a árvore (mesma regra das memórias) vê o que o dono ganhou.
-- Antes da abertura não existe resultado (a função não devolve linha). A tabela public.gifts continua sem leitura direta das colunas reward_*.
create or replace function public.gift_result(p_gift uuid)
returns table (opened_at timestamptz, item_name text, item_kind text, item_description text, mimos int)
language plpgsql stable security definer set search_path = '' as $$
declare v_part uuid;
begin
  select g.participation_id into v_part from public.gifts g where g.id = p_gift and g.kind = 'misterioso';
  if v_part is null or not public.memory_visible(v_part) then return; end if;
  return query
    select g.opened_at, i.name, i.kind, i.description, g.reward_mimos
    from public.gifts g
    left join public.items i on i.id = g.reward_item_id
    where g.id = p_gift and g.opened_at is not null;
end; $$;
revoke all on function public.gift_result(uuid) from public;
grant execute on function public.gift_result(uuid) to anon, authenticated;
