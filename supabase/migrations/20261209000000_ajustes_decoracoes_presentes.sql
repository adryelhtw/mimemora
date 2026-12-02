-- =====================================================================
-- AJUSTES (rode depois do 20261208). Seguro de rodar mais de uma vez.
--  1) Bloquear e desbloquear: dá para enviar Envelope e Presente Misterioso de novo (o extrato de mimos usava uma referência repetida).
--  2) Cor da caixa do Presente Misterioso (as mesmas 8 cores do Envelope).
--  3) Decorações: 3 exclusivas (Papai Noel, Rena, Trenó), todas como prêmio da roleta e do Presente Misterioso, e conquistas.
--  4) Decorações usadas num evento ficam "gastas" a partir de 01/01 (events.ends_at): saem do inventário. O cenário continua nas memórias.
--     Até lá (inclusive de 25/12 a 31/12) elas podem ser tiradas e reposicionadas à vontade: save_decor só bloqueia a partir de ends_at.
-- =====================================================================

-- ============ 1) e 2) presentes ============
alter table public.gifts add column if not exists color text;
do $$ begin
  alter table public.gifts add constraint gifts_color_check check (color is null or color in ('rubi', 'ouro', 'esmeralda', 'safira', 'rosa', 'ametista', 'marfim', 'prata'));
exception when duplicate_object then null; end $$;

drop function if exists public.send_gift(uuid, text);
create or replace function public.send_gift(p_participation_id uuid, p_kind text, p_color text default null) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_owner uuid; v_event_id uuid; v_ev public.events; i public.items; v_exp timestamptz; v_id uuid; v_ref text;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and username is not null) then raise exception 'username_required'; end if;
  if p_kind not in ('brilho', 'misterioso') then raise exception 'invalid_kind'; end if;
  if p_color is not null and p_color not in ('rubi', 'ouro', 'esmeralda', 'safira', 'rosa', 'ametista', 'marfim', 'prata') then raise exception 'invalid_color'; end if;
  select user_id, event_id into v_owner, v_event_id from public.participations where id = p_participation_id;
  if not found then raise exception 'tree_not_found'; end if;
  select * into v_ev from public.events where id = v_event_id;
  if v_owner = v_uid then raise exception 'own_tree'; end if;
  if public.has_block(v_uid, v_owner) then raise exception 'blocked'; end if;
  if now() < v_ev.starts_at or (p_kind = 'misterioso' and now() >= v_ev.opens_at) or now() >= v_ev.ends_at then raise exception 'event_closed'; end if;
  select * into i from public.items where id = 'gift:' || p_kind and active;
  if not found then raise exception 'item_not_found'; end if;
  perform pg_advisory_xact_lock(hashtext('gift:' || p_participation_id::text || ':' || p_kind));   -- trava por árvore e tipo
  if p_kind = 'brilho' then
    if exists (select 1 from public.gifts where participation_id = p_participation_id and kind = 'brilho' and expires_at > now()) then raise exception 'glow_active'; end if;
    v_exp := now() + make_interval(days => coalesce(i.duration_days, 3));
    v_ref := p_participation_id::text || ':' || to_char(clock_timestamp(), 'YYYYMMDDHH24MISSUS');
  else
    if exists (select 1 from public.gifts where participation_id = p_participation_id and sender_id = v_uid and kind = 'misterioso') then raise exception 'already_sent'; end if;
    if (select count(*) from public.gifts where participation_id = p_participation_id and kind = 'misterioso') >= 5 then raise exception 'gifts_full'; end if;
    v_ref := p_participation_id::text || ':' || to_char(clock_timestamp(), 'YYYYMMDDHH24MISSUS');   -- uma referência por envio: depois de bloquear e desbloquear dá para enviar de novo
  end if;
  perform public.spend_mimos(v_uid, i.price, 'gift_' || p_kind, v_ref, v_ev.id);
  insert into public.gifts (kind, sender_id, participation_id, expires_at, color) values (p_kind, v_uid, p_participation_id, v_exp, case when p_kind = 'misterioso' then p_color end) returning id into v_id;
  perform public.check_achievements(v_uid);
  return v_id;
end; $$;
revoke all on function public.send_gift(uuid, text, text) from public, anon;
grant execute on function public.send_gift(uuid, text, text) to authenticated;

create or replace function public.send_envelope(p_participation_id uuid, p_color text, p_note text, p_image_path text, p_side text, p_slot int) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid(); v_owner uuid; v_event_id uuid; v_ev public.events; i public.items;
  v_note text := btrim(coalesce(p_note, '')); v_id uuid;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and username is not null) then raise exception 'username_required'; end if;
  if p_color is null or p_color not in ('rubi', 'ouro', 'esmeralda', 'safira', 'rosa', 'ametista', 'marfim', 'prata') then raise exception 'invalid_color'; end if;
  if char_length(v_note) > 80 then raise exception 'invalid_note'; end if;
  if p_side is null or p_side not in ('frente', 'verso') then raise exception 'invalid_side'; end if;
  if p_slot is null or p_slot not between 0 and 11 then raise exception 'invalid_slot'; end if;
  if p_image_path is null or p_image_path !~ ('^' || v_uid::text || '/[0-9a-f-]{36}\.jpg$') then raise exception 'invalid_image'; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'envelopes' and name = p_image_path) then raise exception 'invalid_image'; end if;
  select user_id, event_id into v_owner, v_event_id from public.participations where id = p_participation_id;
  if not found then raise exception 'tree_not_found'; end if;
  select * into v_ev from public.events where id = v_event_id;
  if v_owner = v_uid then raise exception 'own_tree'; end if;
  if public.has_block(v_uid, v_owner) then raise exception 'blocked'; end if;
  if now() < v_ev.starts_at or now() >= v_ev.opens_at then raise exception 'event_closed'; end if;
  select * into i from public.items where id = 'gift:envelope' and active;
  if not found then raise exception 'item_not_found'; end if;
  perform pg_advisory_xact_lock(hashtext('envelope:' || p_participation_id::text));
  if exists (select 1 from public.envelopes where participation_id = p_participation_id and sender_id = v_uid) then raise exception 'already_sent'; end if;
  if exists (select 1 from public.envelopes where participation_id = p_participation_id and side = p_side and slot = p_slot) then raise exception 'slot_taken'; end if;
  if (select count(*) from public.envelopes where participation_id = p_participation_id) >= 24 then raise exception 'envelopes_full'; end if;
  v_id := gen_random_uuid();   -- uma referência por envelope: depois de bloquear e desbloquear dá para enviar de novo
  perform public.spend_mimos(v_uid, i.price, 'gift_envelope', v_id::text, v_ev.id);
  insert into public.envelopes (id, participation_id, sender_id, color, note, image_path, side, slot) values (v_id, p_participation_id, v_uid, p_color, v_note, p_image_path, p_side, p_slot);
  perform public.check_achievements(v_uid);      -- conquistas de quem envia...
  perform public.check_achievements(v_owner);    -- ...e de quem recebe
  return v_id;
end; $$;
revoke all on function public.send_envelope(uuid, text, text, text, text, int) from public, anon;
grant execute on function public.send_envelope(uuid, text, text, text, text, int) to authenticated;

-- a memória também mostra a cor escolhida
drop function if exists public.memory_gifts(uuid);
create or replace function public.memory_gifts(p_participation uuid)
returns table (id uuid, kind text, sender text, created_at timestamptz, expires_at timestamptz, opened_at timestamptz, reward_label text, reward_mimos int, is_owner boolean, color text)
language plpgsql stable security definer set search_path = '' as $$
declare v_owner boolean;
begin
  if not public.memory_visible(p_participation) then return; end if;
  select (p.user_id = (select auth.uid())) into v_owner from public.participations p where p.id = p_participation;
  return query
    select g.id, g.kind, s.username, g.created_at, g.expires_at, g.opened_at,
           case when v_owner then i.name end, case when v_owner then g.reward_mimos end, coalesce(v_owner, false), g.color
    from public.gifts g
    join public.profiles s on s.id = g.sender_id
    left join public.items i on i.id = g.reward_item_id
    where g.participation_id = p_participation
    order by g.created_at, g.id;
end; $$;
revoke all on function public.memory_gifts(uuid) from public, anon;
grant execute on function public.memory_gifts(uuid) to anon, authenticated;

-- ============ 3) decorações: exclusivas, prêmios e conquistas ============
update public.items set tier = 'exclusivo', description = description || ' Exclusivo: só na roleta, em presentes misteriosos e em conquistas.'
where id in ('decor:papainoel', 'decor:rena', 'decor:treno') and tier <> 'exclusivo';

insert into public.roulette_prizes (code, kind, amount, item_id, weight, label, rarity, sort) values
  ('i-decor-pinheirinho', 'item', 0, 'decor:pinheirinho', 6, 'Decoração: Pinheirinho nevado',   'incomum', 20),
  ('i-decor-lampiao',     'item', 0, 'decor:lampiao',     6, 'Decoração: Lampião de Natal',      'incomum', 21),
  ('i-decor-gato',        'item', 0, 'decor:gato',        5, 'Decoração: Gatinho de gorro',      'incomum', 22),
  ('i-decor-boneco',      'item', 0, 'decor:boneco',      5, 'Decoração: Boneco de neve',        'incomum', 23),
  ('i-decor-pinguim',     'item', 0, 'decor:pinguim',     5, 'Decoração: Pinguim de cachecol',   'incomum', 24),
  ('i-decor-elfo',        'item', 0, 'decor:elfo',        4, 'Decoração: Elfo ajudante',         'raro',    25),
  ('i-decor-urso',        'item', 0, 'decor:urso',        4, 'Decoração: Urso polar',            'raro',    26),
  ('i-decor-casinha',     'item', 0, 'decor:casinha',     3, 'Decoração: Casinha de biscoito',   'raro',    27),
  ('i-decor-papainoel',   'item', 0, 'decor:papainoel',   2, 'Decoração exclusiva: Papai Noel',  'raro',    28),
  ('i-decor-rena',        'item', 0, 'decor:rena',        2, 'Decoração exclusiva: Rena',        'raro',    29),
  ('i-decor-treno',       'item', 0, 'decor:treno',       2, 'Decoração exclusiva: Trenó',       'raro',    30)
on conflict (code) do nothing;

insert into public.gift_rewards (code, kind, item_id, amount, weight, label) values
  ('item-decor-pinheirinho', 'item', 'decor:pinheirinho', 0, 4, 'Decoração: Pinheirinho nevado'),
  ('item-decor-lampiao',     'item', 'decor:lampiao',     0, 4, 'Decoração: Lampião de Natal'),
  ('item-decor-gato',        'item', 'decor:gato',        0, 4, 'Decoração: Gatinho de gorro'),
  ('item-decor-boneco',      'item', 'decor:boneco',      0, 4, 'Decoração: Boneco de neve'),
  ('item-decor-pinguim',     'item', 'decor:pinguim',     0, 4, 'Decoração: Pinguim de cachecol'),
  ('item-decor-elfo',        'item', 'decor:elfo',        0, 4, 'Decoração: Elfo ajudante'),
  ('item-decor-urso',        'item', 'decor:urso',        0, 4, 'Decoração: Urso polar'),
  ('item-decor-casinha',     'item', 'decor:casinha',     0, 4, 'Decoração: Casinha de biscoito'),
  ('item-decor-papainoel',   'item', 'decor:papainoel',   0, 2, 'Decoração exclusiva: Papai Noel'),
  ('item-decor-rena',        'item', 'decor:rena',        0, 2, 'Decoração exclusiva: Rena'),
  ('item-decor-treno',       'item', 'decor:treno',       0, 2, 'Decoração exclusiva: Trenó')
on conflict (code) do nothing;

-- conquistas de decoração (a função metric_value ganhou 3 métricas; check_achievements roda ao salvar o cenário)
create or replace function public.metric_value(p_user uuid, p_metric text) returns int language plpgsql stable security definer set search_path = '' as $$
declare v int := 0;
begin
  case p_metric
    when 'trees' then select count(*) into v from public.participations where user_id = p_user;
    when 'ornaments_sent' then select count(*) into v from public.contributions where sender_id = p_user;
    when 'friends_decorated' then select count(distinct participation_id) into v from public.contributions where sender_id = p_user;
    when 'received_people' then
      select coalesce(max(n), 0) into v from (select count(distinct c.sender_id) n from public.contributions c join public.participations p on p.id = c.participation_id where p.user_id = p_user group by p.id) t;
    when 'tree_full' then
      select coalesce(max(n), 0) into v from (select count(*) n from public.contributions c join public.participations p on p.id = c.participation_id where p.user_id = p_user group by p.id) t;
    when 'referrals' then select count(*) into v from public.referrals where referrer_id = p_user and completed_at is not null;
    when 'night_sent' then select count(*) into v from public.contributions where sender_id = p_user and extract(hour from created_at at time zone 'America/Sao_Paulo') < 5;
    when 'brilho_sent' then select count(*) into v from public.gifts where sender_id = p_user and kind = 'brilho';
    when 'misterioso_sent' then select count(*) into v from public.gifts where sender_id = p_user and kind = 'misterioso';
    when 'following' then select count(*) into v from public.follows where follower_id = p_user;
    when 'journey' then
      select case when exists (select 1 from public.participations where user_id = p_user)
        and exists (select 1 from public.contributions c join public.participations p on p.id = c.participation_id where p.user_id = p_user)
        and exists (select 1 from public.contributions where sender_id = p_user)
        and exists (select 1 from public.reveals where user_id = p_user) then 1 else 0 end into v;
    when 'envelope_sent' then select count(*) into v from public.envelopes where sender_id = p_user;
    when 'envelope_received' then select count(*) into v from public.envelopes x join public.participations p on p.id = x.participation_id where p.user_id = p_user;
    when 'decor_placed' then   -- mais decorações num único cenário
      select coalesce(max(c), 0) into v from (select count(*) c from public.decorations d join public.participations p on p.id = d.participation_id where p.user_id = p_user group by p.id) x;
    when 'decor_owned' then select count(*) into v from public.user_items where user_id = p_user and item_id like 'decor:%' and (expires_at is null or expires_at > now());
    when 'decor_santa_set' then   -- Papai Noel + rena + trenó juntos no mesmo cenário
      select count(*) into v from public.participations p where p.user_id = p_user
        and (select count(*) from public.decorations d where d.participation_id = p.id and d.item_id in ('decor:papainoel', 'decor:rena', 'decor:treno')) = 3;
    else v := 0;
  end case;
  return coalesce(v, 0);
end; $$;

insert into public.achievements (id, event_kind, name, description, icon, secret, metric, target, reward_mimos, reward_item_id, sort) values
  ('decor-primeira',     'natal', 'Cenário Decorado',       'Colocar a sua primeira decoração no chão do cenário.',                   'tree',    false, 'decor_placed',    1,  10,  null,              12),
  ('decor-colecionador', 'natal', 'Colecionador de Natal',  'Ter 5 decorações diferentes ao mesmo tempo.',                            'gift',    false, 'decor_owned',     5,  25,  'decor:treno',     13),
  ('decor-completo',     'natal', 'Cenário Completo',       'Preencher um cenário com 10 decorações.',                                'star',    false, 'decor_placed',    10, 40,  'decor:papainoel', 14),
  ('decor-vila',         'natal', 'Vila do Papai Noel',     'Colocar Papai Noel, a rena e o trenó juntos no mesmo cenário.',          'sparkle', true,  'decor_santa_set', 1,  100, null,              15)
on conflict (id) do nothing;

-- save_decor agora também confere conquistas
create or replace function public.save_decor(p_participation_id uuid, p_items jsonb) returns int
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid(); v_part public.participations; v_ev public.events; e jsonb; v_n int;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select * into v_part from public.participations where id = p_participation_id and user_id = v_uid;   -- só o dono mexe no próprio cenário
  if not found then raise exception 'tree_not_found'; end if;
  select * into v_ev from public.events where id = v_part.event_id;
  if now() < v_ev.starts_at or now() >= v_ev.ends_at then raise exception 'event_closed'; end if;     -- depois do encerramento o cenário fica como está (memória)
  if p_items is null or jsonb_typeof(p_items) <> 'array' then raise exception 'invalid_decor'; end if;
  v_n := jsonb_array_length(p_items);
  if v_n > 10 then raise exception 'decor_full'; end if;

  for e in select * from jsonb_array_elements(p_items) loop
    if jsonb_typeof(e) <> 'object' or jsonb_typeof(e -> 'item') <> 'string' or jsonb_typeof(e -> 'x') <> 'number' or jsonb_typeof(e -> 'y') <> 'number'
       or (e ->> 'x') !~ '^[0-9]{1,3}$' or (e ->> 'y') !~ '^[0-9]{1,3}$' then raise exception 'invalid_decor'; end if;
  end loop;

  if (select count(distinct x.item) from (select value ->> 'item' as item from jsonb_array_elements(p_items)) x) <> v_n then raise exception 'invalid_decor'; end if;   -- item repetido

  -- todos precisam existir no catálogo, estar à venda e ser da pessoa
  if exists (
    select 1 from (select value ->> 'item' as item from jsonb_array_elements(p_items)) s
    where not exists (select 1 from public.decor_specs sp join public.items i on i.id = sp.item_id where sp.item_id = s.item and i.active)
  ) then raise exception 'invalid_decor'; end if;
  for e in select * from jsonb_array_elements(p_items) loop
    if not public.owns_item(v_uid, e ->> 'item') then raise exception 'not_owned'; end if;
  end loop;

  -- dentro do chão (2 de margem em cada borda)
  if exists (
    with d as (select value ->> 'item' as item, (value ->> 'x')::int as x, (value ->> 'y')::int as y from jsonb_array_elements(p_items))
    select 1 from d join public.decor_specs sp on sp.item_id = d.item
    where d.x - sp.w / 2.0 < 2 or d.x + sp.w / 2.0 > 298 or d.y - sp.h < 2 or d.y > 98
  ) then raise exception 'decor_bounds'; end if;

  -- nenhuma sobreposição (caixa de cada item, com 2 de folga)
  if exists (
    with d as (select value ->> 'item' as item, (value ->> 'x')::int as x, (value ->> 'y')::int as y from jsonb_array_elements(p_items)),
    r as (select d.item, d.x, d.y, sp.w, sp.h from d join public.decor_specs sp on sp.item_id = d.item)
    select 1 from r a join r b on a.item < b.item
    where abs(a.x - b.x) < (a.w + b.w) / 2.0 + 2 and a.y - a.h < b.y + 2 and b.y - b.h < a.y + 2
  ) then raise exception 'decor_overlap'; end if;

  perform pg_advisory_xact_lock(hashtext('decor:' || p_participation_id::text));
  delete from public.decorations where participation_id = p_participation_id;
  insert into public.decorations (participation_id, item_id, x, y)
    select p_participation_id, value ->> 'item', (value ->> 'x')::int, (value ->> 'y')::int from jsonb_array_elements(p_items);
  perform public.check_achievements(v_uid);
  return v_n;
end; $$;
revoke all on function public.save_decor(uuid, jsonb) from public, anon;
grant execute on function public.save_decor(uuid, jsonb) to authenticated;

-- ============ 4) decorações gastas ============
alter table public.events add column if not exists decor_settled_at timestamptz;

-- Quando um evento termina (now() >= ends_at), cada decoração que estava no cenário de alguém sai do inventário dessa pessoa.
-- Idempotente: cada evento é acertado uma única vez. O cliente chama ao carregar o inventário; pode ser chamada por qualquer pessoa logada.
create or replace function public.settle_decor() returns int language plpgsql security definer set search_path = '' as $$
declare ev record; v_total int := 0; k int;
begin
  for ev in select id from public.events where now() >= ends_at and decor_settled_at is null for update skip locked loop
    with used as (
      select p.user_id, d.item_id from public.decorations d join public.participations p on p.id = d.participation_id where p.event_id = ev.id
    ), del as (
      delete from public.user_items u using used where u.user_id = used.user_id and u.item_id = used.item_id returning 1
    ) select count(*) into k from del;
    update public.events set decor_settled_at = now() where id = ev.id;
    v_total := v_total + coalesce(k, 0);
  end loop;
  return v_total;
end; $$;
revoke all on function public.settle_decor() from public, anon;
grant execute on function public.settle_decor() to authenticated;

notify pgrst, 'reload schema';
