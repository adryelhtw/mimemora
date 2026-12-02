-- =====================================================================
-- ROLETA POR CATEGORIAS (rode depois do 20261210). Seguro de rodar mais de uma vez.
--  - A roleta tinha uma fatia para cada item (20 fatias). Agora são 10 fatias bem misturadas: mimos e 3 categorias.
--  - Caindo numa categoria (Perfil, Decoração ou Árvore), o servidor sorteia 1 item daquela categoria que a pessoa ainda NÃO tem.
--    Itens mais baratos saem com mais frequência (peso = 1 / preço). Se ela já tiver todos, vira 15 mimos (como já era).
--  - Todos os itens da loja (menos grátis, presentes e a Almofada do X) podem sair; itens novos entram sozinhos, sem mexer na roleta.
-- =====================================================================

alter table public.roulette_prizes add column if not exists category text;
alter table public.roulette_prizes drop constraint if exists roulette_prizes_kind_check;
alter table public.roulette_prizes add constraint roulette_prizes_kind_check check (kind in ('mimos', 'item', 'category'));
do $$ begin
  alter table public.roulette_prizes add constraint roulette_prizes_category_check check (category is null or category in ('perfil', 'decoracao', 'arvore'));
exception when duplicate_object then null; end $$;

-- as fatias de item avulso saem da roda (ficam no banco só para o histórico de giros antigos)
update public.roulette_prizes set active = false where kind = 'item';

-- ordem na roda: mimos e categorias intercalados
update public.roulette_prizes set sort = 1  where code = 'm1';
update public.roulette_prizes set sort = 3  where code = 'm3';
update public.roulette_prizes set sort = 5  where code = 'm2';
update public.roulette_prizes set sort = 6  where code = 'm15';
update public.roulette_prizes set sort = 8  where code = 'm5';
update public.roulette_prizes set sort = 9  where code = 'm8';
update public.roulette_prizes set sort = 10 where code = 'm25';

insert into public.roulette_prizes (code, kind, amount, item_id, weight, label, rarity, sort, category, active) values
  ('c-perfil',    'category', 0, null, 30, 'Um item de perfil (moldura ou efeito)', 'raro', 2, 'perfil',    true),
  ('c-decoracao', 'category', 0, null, 30, 'Uma decoração para o cenário',          'raro', 4, 'decoracao', true),
  ('c-arvore',    'category', 0, null, 20, 'Um item de árvore (modelo, luzes, topo ou cenário)', 'raro', 7, 'arvore', true)
on conflict (code) do update set kind = excluded.kind, weight = excluded.weight, label = excluded.label, rarity = excluded.rarity, sort = excluded.sort, category = excluded.category, active = true;

create or replace function public.roulette_status() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare v_day date := public.today_sp(); v_total int; v_last public.roulette_spins; v_prizes jsonb;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select coalesce(sum(weight), 0) into v_total from public.roulette_prizes
    where active and (available_from is null or now() >= available_from) and (available_until is null or now() < available_until);
  select * into v_last from public.roulette_spins where user_id = auth.uid() and day = v_day;
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'label', label, 'kind', kind, 'category', category, 'amount', amount, 'rarity', rarity,
           'chance', round(weight::numeric * 100 / nullif(v_total, 0), 1)) order by sort, id), '[]'::jsonb) into v_prizes
    from public.roulette_prizes
    where active and (available_from is null or now() >= available_from) and (available_until is null or now() < available_until);
  return jsonb_build_object(
    'can_spin', v_last.user_id is null,
    'next_at', ((v_day + 1)::timestamp at time zone 'America/Sao_Paulo'),
    'last', case when v_last.user_id is null then null else jsonb_build_object('prize_id', v_last.prize_id, 'kind', v_last.kind, 'amount', v_last.amount, 'item_id', v_last.item_id, 'label', v_last.label, 'rarity', v_last.rarity) end,
    'prizes', v_prizes);
end; $$;

create or replace function public.spin_roulette() returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_day date := public.today_sp(); v_total int; v_r int; v_acc int := 0;
  p public.roulette_prizes; v_sel public.roulette_prizes; v_amount int := 0; v_item text; v_conv boolean := false; v_exp timestamptz; v_dur int; v_bal int;
  v_label text; v_name text; v_cat text;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  perform pg_advisory_xact_lock(hashtext('spin:' || v_uid::text));
  if exists (select 1 from public.roulette_spins where user_id = v_uid and day = v_day) then raise exception 'already_spun'; end if;
  select coalesce(sum(weight), 0) into v_total from public.roulette_prizes
    where active and (available_from is null or now() >= available_from) and (available_until is null or now() < available_until);
  if v_total = 0 then raise exception 'roulette_unavailable'; end if;
  v_r := 1 + floor(random() * v_total)::int;               -- o sorteio acontece aqui, nunca no navegador
  for p in select * from public.roulette_prizes
      where active and (available_from is null or now() >= available_from) and (available_until is null or now() < available_until)
      order by sort, id loop
    v_acc := v_acc + p.weight; v_sel := p;
    exit when v_r <= v_acc;
  end loop;
  v_label := v_sel.label;

  if v_sel.kind = 'mimos' then
    v_amount := v_sel.amount;
    perform public.grant_mimos(v_uid, v_amount, 'roulette', v_day::text);
  else
    if v_sel.kind = 'category' then
      -- sorteia 1 item da categoria que a pessoa ainda não tem (mais barato = mais provável)
      select i.id, i.name, i.duration_days into v_item, v_name, v_dur
      from public.items i
      where i.active and i.tier <> 'inicial' and i.kind <> 'gift' and i.id <> 'decor:almofada'
        and ((v_sel.category = 'perfil' and i.kind in ('frame', 'effect'))
          or (v_sel.category = 'decoracao' and i.kind = 'decor')
          or (v_sel.category = 'arvore' and i.kind in ('model', 'lights', 'topper', 'scene')))
        and (i.available_from is null or now() >= i.available_from) and (i.available_until is null or now() < i.available_until)
        and not public.owns_item(v_uid, i.id)
      order by -ln(1 - random()) * greatest(i.price, 10)
      limit 1;
      v_cat := case v_sel.category when 'perfil' then 'perfil' when 'decoracao' then 'decoração' else 'árvore' end;
      if v_item is not null then v_label := v_name || ' (' || v_cat || ')'; end if;
    else
      v_item := v_sel.item_id;
      select name, duration_days into v_name, v_dur from public.items where id = v_item;
    end if;

    if v_item is null or public.owns_item(v_uid, v_item) then   -- sem item novo naquela categoria (ou já tem): vira mimos
      v_item := null; v_amount := 15; v_conv := true;
      perform public.grant_mimos(v_uid, v_amount, 'roulette', v_day::text);
    else
      v_exp := case when v_dur is null then null else now() + make_interval(days => v_dur) end;
      insert into public.user_items (user_id, item_id, expires_at, source) values (v_uid, v_item, v_exp, 'roulette')
      on conflict (user_id, item_id) do update set expires_at = excluded.expires_at, acquired_at = now(), source = 'roulette';
    end if;
  end if;

  insert into public.roulette_spins (user_id, day, prize_id, kind, amount, item_id, label, rarity)
  values (v_uid, v_day, v_sel.id, case when v_conv then 'mimos' when v_sel.kind = 'category' then 'item' else v_sel.kind end, v_amount, v_item, v_label, v_sel.rarity);
  select balance into v_bal from public.wallets where user_id = v_uid;
  return jsonb_build_object('prize_id', v_sel.id, 'kind', case when v_conv then 'mimos' else case when v_sel.kind = 'category' then 'item' else v_sel.kind end end, 'amount', v_amount,
    'item_id', v_item, 'label', v_label, 'rarity', v_sel.rarity, 'converted', v_conv, 'balance', coalesce(v_bal, 0));
end; $$;
revoke all on function public.roulette_status(), public.spin_roulette() from public, anon;
grant execute on function public.roulette_status(), public.spin_roulette() to authenticated;

notify pgrst, 'reload schema';
