-- =====================================================================
-- ENVELOPE, parte 2: (1) o remetente ESCOLHE a posição; (2) lembrete do dia 25; (3) conquistas de quem envia e de quem recebe.
-- Rode depois de 20261206000000_envelopes.sql. Seguro de rodar mais de uma vez.
-- =====================================================================

-- ============ 1) posição escolhida pelo remetente (lado + posição, como nos enfeites) ============
alter table public.envelopes add column if not exists side text;
alter table public.envelopes add column if not exists slot int;

-- envelopes que já existiam (da versão com posição automática) ficam onde estavam: ordem de chegada, 12 por lado
alter table public.envelopes disable trigger envelopes_no_update;
with r as (select id, row_number() over (partition by participation_id order by created_at, id) - 1 as n from public.envelopes where side is null)
update public.envelopes e set side = case when r.n < 12 then 'frente' else 'verso' end, slot = (r.n % 12)::int from r where e.id = r.id;
alter table public.envelopes enable trigger envelopes_no_update;

alter table public.envelopes alter column side set not null;
alter table public.envelopes alter column slot set not null;
do $$ begin
  alter table public.envelopes add constraint envelopes_side_check check (side in ('frente', 'verso'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.envelopes add constraint envelopes_slot_check check (slot between 0 and 11);
exception when duplicate_object then null; end $$;
create unique index if not exists envelopes_slot_unique on public.envelopes (participation_id, side, slot);   -- uma posição, um envelope

-- side e slot são públicos como a cor (só imagem e legenda ficam trancadas)
grant select (id, participation_id, sender_id, color, side, slot, created_at, opened_at) on public.envelopes to anon, authenticated;

-- posições ocupadas (sem revelar quem enviou nem o conteúdo): o remetente precisa saber o que está livre, mesmo dos envelopes ainda fechados
create or replace function public.envelope_taken(p_participation uuid) returns table (side text, slot int)
language sql stable security definer set search_path = '' as $$
  select e.side, e.slot from public.envelopes e where e.participation_id = p_participation order by e.side, e.slot;
$$;
revoke all on function public.envelope_taken(uuid) from public, anon;
grant execute on function public.envelope_taken(uuid) to authenticated;

-- envia escolhendo a posição
drop function if exists public.send_envelope(uuid, text, text, text);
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
  perform public.spend_mimos(v_uid, i.price, 'gift_envelope', p_participation_id::text, v_ev.id);
  insert into public.envelopes (participation_id, sender_id, color, note, image_path, side, slot) values (p_participation_id, v_uid, p_color, v_note, p_image_path, p_side, p_slot) returning id into v_id;
  perform public.check_achievements(v_uid);      -- conquistas de quem envia...
  perform public.check_achievements(v_owner);    -- ...e de quem recebe
  return v_id;
end; $$;
revoke all on function public.send_envelope(uuid, text, text, text, text, int) from public, anon;
grant execute on function public.send_envelope(uuid, text, text, text, text, int) to authenticated;

-- ============ 2) conquistas ============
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
    else v := 0;
  end case;
  return coalesce(v, 0);
end; $$;

insert into public.achievements (id, event_kind, name, description, icon, secret, metric, target, reward_mimos, sort) values
  ('envelope-primeiro',  'natal', 'Correio de Natal',     'Enviar um envelope com uma imagem para a árvore de um amigo.', 'gift',    false, 'envelope_sent',     1, 10, 8),
  ('envelope-carteiro',  'natal', 'Carteiro do Natal',    'Enviar envelopes para 5 árvores diferentes.',                  'sparkle', false, 'envelope_sent',     5, 25, 9),
  ('envelope-recebido',  'natal', 'Caixa de Correio',     'Receber um envelope na sua árvore.',                           'heart',   false, 'envelope_received', 1, 10, 10),
  ('envelope-cheio',     'natal', 'Correio Movimentado',  'Receber 5 envelopes na mesma árvore.',                         'star',    false, 'envelope_received', 5, 25, 11)
on conflict (id) do nothing;

-- ============ 3) lembrete do dia 25 ============
-- Push (api/cron.js job=natal): agora também diz quando há envelopes esperando
drop function if exists public.push_targets_natal(uuid);
create or replace function public.push_targets_natal(p_event uuid) returns table (user_id uuid, gifts int, ornaments int, envelopes int)
language sql stable security definer set search_path = '' as $$
  select pa.user_id,
    (select count(*) from public.gifts g where g.participation_id = pa.id and g.kind = 'misterioso' and g.opened_at is null)::int,
    (select count(*) from public.contributions c where c.participation_id = pa.id)::int,
    (select count(*) from public.envelopes x where x.participation_id = pa.id and x.opened_at is null)::int
  from public.participations pa
  left join public.push_prefs p on p.user_id = pa.user_id
  where pa.event_id = p_event
    and coalesce(p.event, true)
    and exists (select 1 from public.push_subscriptions s where s.user_id = pa.user_id);
$$;
revoke all on function public.push_targets_natal(uuid) from public, anon, authenticated;
grant execute on function public.push_targets_natal(uuid) to service_role;

-- Caixa de notificações dentro do site: o aviso do Natal também considera envelopes ainda fechados
create or replace function public.materialize_notifications(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_today date := public.today_sp();
  v_key text := 'roleta:' || public.today_sp()::text;
  v_spun_today boolean; v_ever boolean; v_ev record; v_gifts int; v_orn int; v_env int;
begin
  select exists (select 1 from public.roulette_spins where user_id = p_user and day = v_today) into v_spun_today;
  select exists (select 1 from public.roulette_spins where user_id = p_user) into v_ever;

  update public.notifications set seen_at = coalesce(seen_at, now()), cleared_at = now()
   where user_id = p_user and kind = 'roleta' and cleared_at is null and (v_spun_today or dedupe_key <> v_key);

  if v_ever and not v_spun_today
     and exists (select 1 from public.roulette_prizes z where z.active and (z.available_from is null or now() >= z.available_from) and (z.available_until is null or now() < z.available_until)) then
    insert into public.notifications (user_id, kind, title, body, url, dedupe_key) values (p_user, 'roleta',
      public.pick(array['a roleta girou de novo 🎡', 'roleta liberada 🍀', 'tem giro novo te esperando 🎡']),
      public.pick(array['seu giro de hoje já está liberado. vem ver o que o dia guardou ✨', 'um novo giro te espera. quem sabe hoje vem algo raro? 🎡', 'a roleta de mimos resetou. passa por aqui quando puder 💫']),
      '/', v_key)
    on conflict (user_id, dedupe_key) do nothing;
  end if;

  for v_ev in
    select pa.id as pid, e.id as eid from public.participations pa join public.events e on e.id = pa.event_id
     where pa.user_id = p_user and now() >= e.opens_at and now() < e.ends_at
  loop
    select count(*) into v_gifts from public.gifts g where g.participation_id = v_ev.pid and g.kind = 'misterioso' and g.opened_at is null;
    select count(*) into v_orn from public.contributions c where c.participation_id = v_ev.pid;
    select count(*) into v_env from public.envelopes x where x.participation_id = v_ev.pid and x.opened_at is null;
    if v_gifts > 0 or v_orn > 0 or v_env > 0 then
      insert into public.notifications (user_id, kind, title, body, url, dedupe_key) values (p_user, 'natal',
        public.pick(array['o Natal chegou 🎄', 'feliz Natal! 🎅']),
        case when v_env > 0 and v_gifts > 0 then public.pick(array['tem presente e envelope esperando para ser aberto na sua árvore 🎁✉️', 'seus presentes e envelopes já podem ser abertos. vem ver o que chegou ✨'])
             when v_env > 0 then public.pick(array['tem envelope esperando por você na sua árvore ✉️', 'seus envelopes já podem ser abertos. toca neles para ver a imagem que chegou 💌'])
             when v_gifts > 0 then public.pick(array['tem presente esperando para ser aberto na sua árvore 🎁', 'seus presentes já podem ser abertos. vem ver o que chegou ✨'])
             else public.pick(array['as mensagens da sua árvore já podem ser abertas 💌', 'chegou a hora de ler os recados que ficaram guardados 🤫']) end,
        '/', 'natal:' || v_ev.eid::text)
      on conflict (user_id, dedupe_key) do nothing;
    end if;
  end loop;
end; $$;
revoke all on function public.materialize_notifications(uuid) from public, anon, authenticated;

notify pgrst, 'reload schema';
