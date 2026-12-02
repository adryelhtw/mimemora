-- =====================================================================
-- AJUSTES (rode depois do 20261209). Seguro de rodar mais de uma vez.
--  1) Envelope visível para TODOS (mesma mecânica do enfeite e do Presente Misterioso): quem vê a árvore vê o envelope fechado com o
--     @ de quem enviou. A imagem e a legenda continuam trancadas até o dono abrir (open_envelope / read_envelope).
--  2) Presente Misterioso: o remetente ESCOLHE a posição da caixa no pé da árvore (5 posições, como nos enfeites e nos envelopes).
--  6) Coração automático do @mimemora (conta oficial) em toda árvore nova e nas já criadas: posição nº 7 da frente; se estiver ocupada,
--     nº 7 do verso; depois a posição seguinte (nº 8 frente, nº 8 verso...).
--  7) Decoração exclusiva "Almofada de coração" (prêmio por seguir @mimemoraapp no X) + função claim_x_follow().
-- =====================================================================

-- ============ 1) envelopes visíveis ============
-- Antes: só o dono, o remetente e (depois de aberto) os visitantes. Agora: quem pode ver a árvore vê o envelope (cor, posição, @ do remetente
-- e se já foi aberto). A regra de visibilidade das árvores (bloqueios e memória privada) já vale na subconsulta, igual aos presentes.
drop policy if exists "envelopes visíveis" on public.envelopes;
create policy "envelopes visíveis" on public.envelopes for select to anon, authenticated
  using (exists (select 1 from public.participations p where p.id = envelopes.participation_id));

-- ============ 2) Presente Misterioso com posição escolhida ============
alter table public.gifts add column if not exists slot int;

-- caixas que já existiam ficam onde estavam: ordem de chegada (no máximo 5 por árvore)
with r as (
  select id, row_number() over (partition by participation_id order by created_at, id) - 1 as n
  from public.gifts where kind = 'misterioso' and slot is null
)
update public.gifts g set slot = least(r.n, 4)::int from r where g.id = r.id;

do $$ begin
  alter table public.gifts add constraint gifts_slot_check check (slot is null or slot between 0 and 4);
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.gifts add constraint gifts_box_needs_slot check (kind <> 'misterioso' or slot is not null);
exception when duplicate_object then null; end $$;
create unique index if not exists gifts_box_slot_unique on public.gifts (participation_id, slot) where kind = 'misterioso';   -- uma posição, uma caixa

drop function if exists public.send_gift(uuid, text, text);
drop function if exists public.send_gift(uuid, text, text, int);
create or replace function public.send_gift(p_participation_id uuid, p_kind text, p_color text default null, p_slot int default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_owner uuid; v_event_id uuid; v_ev public.events; i public.items; v_exp timestamptz; v_id uuid; v_ref text;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and username is not null) then raise exception 'username_required'; end if;
  if p_kind not in ('brilho', 'misterioso') then raise exception 'invalid_kind'; end if;
  if p_color is not null and p_color not in ('rubi', 'ouro', 'esmeralda', 'safira', 'rosa', 'ametista', 'marfim', 'prata') then raise exception 'invalid_color'; end if;
  if p_kind = 'misterioso' and (p_slot is null or p_slot not between 0 and 4) then raise exception 'invalid_slot'; end if;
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
    if exists (select 1 from public.gifts where participation_id = p_participation_id and kind = 'misterioso' and slot = p_slot) then raise exception 'slot_taken'; end if;
    if (select count(*) from public.gifts where participation_id = p_participation_id and kind = 'misterioso') >= 5 then raise exception 'gifts_full'; end if;
    v_ref := p_participation_id::text || ':' || to_char(clock_timestamp(), 'YYYYMMDDHH24MISSUS');   -- uma referência por envio: depois de bloquear e desbloquear dá para enviar de novo
  end if;
  perform public.spend_mimos(v_uid, i.price, 'gift_' || p_kind, v_ref, v_ev.id);
  insert into public.gifts (kind, sender_id, participation_id, expires_at, color, slot)
    values (p_kind, v_uid, p_participation_id, v_exp, case when p_kind = 'misterioso' then p_color end, case when p_kind = 'misterioso' then p_slot end) returning id into v_id;
  perform public.check_achievements(v_uid);
  return v_id;
end; $$;
revoke all on function public.send_gift(uuid, text, text, int) from public, anon;
grant execute on function public.send_gift(uuid, text, text, int) to authenticated;

-- a memória também devolve a posição da caixa
drop function if exists public.memory_gifts(uuid);
create or replace function public.memory_gifts(p_participation uuid)
returns table (id uuid, kind text, sender text, created_at timestamptz, expires_at timestamptz, opened_at timestamptz, reward_label text, reward_mimos int, is_owner boolean, color text, slot int)
language plpgsql stable security definer set search_path = '' as $$
declare v_owner boolean;
begin
  if not public.memory_visible(p_participation) then return; end if;
  select (p.user_id = (select auth.uid())) into v_owner from public.participations p where p.id = p_participation;
  return query
    select g.id, g.kind, s.username, g.created_at, g.expires_at, g.opened_at,
           case when v_owner then i.name end, case when v_owner then g.reward_mimos end, coalesce(v_owner, false), g.color, g.slot
    from public.gifts g
    join public.profiles s on s.id = g.sender_id
    left join public.items i on i.id = g.reward_item_id
    where g.participation_id = p_participation
    order by g.created_at, g.id;
end; $$;
revoke all on function public.memory_gifts(uuid) from public, anon;
grant execute on function public.memory_gifts(uuid) to anon, authenticated;

-- ============ 6) coração automático do @mimemora ============
-- Conta oficial: o username precisa ser exatamente 'mimemora'. Se a conta ainda não existir, nada acontece (rode o backfill depois de criá-la).
create or replace function public.mimemora_heart(p_participation uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_bot uuid; v_owner uuid; v_event_id uuid; v_ev public.events; v_id uuid; v_slot int; v_side text; k int;
  v_msg constant text := 'A equipe mimemora deseja um feliz Natal! 🎄 Obrigado por participar. Continue com a gente para os próximos eventos 💖';
begin
  select id into v_bot from public.profiles where username = 'mimemora';
  if v_bot is null then return null; end if;
  select user_id, event_id into v_owner, v_event_id from public.participations where id = p_participation;
  if not found or v_owner = v_bot then return null; end if;
  select * into v_ev from public.events where id = v_event_id;
  if v_ev.kind <> 'natal' or now() >= v_ev.ends_at then return null; end if;          -- só árvores de Natal ainda no ar
  if public.has_block(v_owner, v_bot) or public.has_block(v_bot, v_owner) then return null; end if;
  perform pg_advisory_xact_lock(hashtext(p_participation::text));                      -- mesma trava do add_ornament
  if exists (select 1 from public.contributions where participation_id = p_participation and sender_id = v_bot) then return null; end if;   -- já tem o coração

  -- nº 7 da frente (slot 6) -> nº 7 do verso -> nº 8 da frente -> nº 8 do verso -> ... (dá a volta nas 12 posições)
  <<busca>>
  for k in 0..11 loop
    v_slot := (6 + k) % 12;
    foreach v_side in array array['frente', 'verso'] loop
      if not exists (select 1 from public.contributions where participation_id = p_participation and side = v_side and slot = v_slot) then
        insert into public.contributions (participation_id, sender_id, item_type, side, slot) values (p_participation, v_bot, 'coracao', v_side, v_slot) returning id into v_id;
        insert into public.contribution_messages (contribution_id, body) values (v_id, v_msg);
        exit busca;
      end if;
    end loop;
  end loop;
  return v_id;     -- null = árvore lotada (as 24 posições ocupadas)
end; $$;
revoke all on function public.mimemora_heart(uuid) from public, anon, authenticated;

-- árvore nova: o coração chega junto (qualquer falha aqui NUNCA impede a criação da árvore)
create or replace function public.on_tree_created_heart() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform public.mimemora_heart(new.id);
  return new;
exception when others then
  raise warning 'mimemora_heart falhou: %', sqlerrm;
  return new;
end; $$;
revoke all on function public.on_tree_created_heart() from public, anon, authenticated;
drop trigger if exists participations_mimemora_heart on public.participations;
create trigger participations_mimemora_heart after insert on public.participations for each row execute function public.on_tree_created_heart();

-- árvores que já existem (e ainda estão no ar): idempotente, pode rodar de novo quando quiser
create or replace function public.mimemora_heart_backfill() returns int language plpgsql security definer set search_path = '' as $$
declare r record; n int := 0;
begin
  for r in select pa.id from public.participations pa join public.events e on e.id = pa.event_id where e.kind = 'natal' and now() < e.ends_at order by pa.created_at loop
    if public.mimemora_heart(r.id) is not null then n := n + 1; end if;
  end loop;
  return n;
end; $$;
revoke all on function public.mimemora_heart_backfill() from public, anon, authenticated;
select public.mimemora_heart_backfill() as coracoes_enviados;

-- ============ 7) Almofada de coração (exclusiva: seguir @mimemoraapp no X) ============
insert into public.items (id, kind, key, name, tier, price, event_kind, duration_days, description, sort) values
  ('decor:almofada', 'decor', 'almofada', 'Almofada de coração', 'exclusivo', 0, null, null,
   'Uma almofada rosa em forma de coração. Presente de quem segue @mimemoraapp no X. Exclusiva: não é vendida.', 91)
on conflict (id) do nothing;
insert into public.decor_specs (item_id, w, h) values ('decor:almofada', 34, 24)
on conflict (item_id) do update set w = excluded.w, h = excluded.h;

-- quem já resgatou (uma vez por conta)
create table if not exists public.x_follow_claims (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  claimed_at timestamptz not null default now()
);
alter table public.x_follow_claims enable row level security;
revoke all on public.x_follow_claims from anon, authenticated;

-- O site não consegue confirmar se a pessoa segue de verdade (a API do X não permite isso de graça): o resgate vale pelo toque em "seguir".
-- Devolve true quando entregou agora e false quando a pessoa já tinha resgatado.
create or replace function public.claim_x_follow() returns boolean language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_new boolean;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.profiles where id = v_uid) then raise exception 'user_not_found'; end if;
  with ins as (insert into public.x_follow_claims (user_id) values (v_uid) on conflict do nothing returning 1)
  select exists (select 1 from ins) into v_new;
  if v_new then
    insert into public.user_items (user_id, item_id, expires_at, source) values (v_uid, 'decor:almofada', null, 'x_follow') on conflict do nothing;
  end if;
  return v_new;
end; $$;
revoke all on function public.claim_x_follow() from public, anon;
grant execute on function public.claim_x_follow() to authenticated;

-- a almofada é um presente permanente: não "gasta" no fim do evento como as outras decorações
create or replace function public.settle_decor() returns int language plpgsql security definer set search_path = '' as $$
declare ev record; v_total int := 0; k int;
begin
  for ev in select id from public.events where now() >= ends_at and decor_settled_at is null for update skip locked loop
    with used as (
      select p.user_id, d.item_id from public.decorations d join public.participations p on p.id = d.participation_id
      where p.event_id = ev.id and d.item_id <> 'decor:almofada'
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
