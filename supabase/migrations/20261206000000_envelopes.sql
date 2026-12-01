-- =====================================================================
-- ENVELOPE: "envie uma imagem!" (presente da mesma categoria do Presente Misterioso e do Brilho Mágico)
-- PATCH não destrutivo: rode no SQL Editor depois do 20261205. Seguro de rodar mais de uma vez.
--
-- Regras:
--  - 1 envelope por pessoa por árvore; no máximo 24 por árvore (12 na frente + 12 no verso).
--  - Cada envelope leva uma imagem (obrigatória) e uma legenda curta (até 80 caracteres, opcional).
--  - Custa mimos (item gift:envelope, preço ajustável na tabela items). Envio até opens_at (25/12 00:00), como o Presente Misterioso.
--  - Só o DONO da árvore abre, e só a partir de opens_at (também depois do encerramento: na memória, o 1º abrir continua valendo).
--  - Depois de aberto, fica marcado como aberto para sempre.
--  - Quem visita a árvore só enxerga os envelopes que o dono já abriu (e o remetente enxerga o próprio).
--  - A imagem e a legenda NUNCA saem do banco antes da abertura: tabela sem leitura direta dessas colunas, imagem em bucket privado.
-- =====================================================================

-- ============ 1) o enfeite "Cartinha" deixa de existir (confundia com o envelope): vira "Azevinho" ============
alter table public.contributions disable trigger contributions_no_update;   -- a tabela é imutável; só esta troca de arte passa
update public.contributions set item_type = 'azevinho' where item_type = 'carta';
alter table public.contributions enable trigger contributions_no_update;

-- ============ 2) item da loja (só define o preço; o envio é pela função send_envelope) ============
insert into public.items (id, kind, key, name, tier, price, event_kind, duration_days, description, sort) values
  ('gift:envelope', 'gift', 'envelope', 'Envelope', 'especial', 30, null, null,
   'Um envelope colorido pendurado na árvore de um amigo, com uma imagem e uma legenda curta. Só abre no Natal e só o dono da árvore abre.', 72)
on conflict (id) do nothing;

-- ============ 3) imagens: bucket PRIVADO, cada pessoa envia só para a própria pasta ============
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('envelopes', 'envelopes', false, 2097152, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = 2097152, allowed_mime_types = excluded.allowed_mime_types;

-- ============ 4) tabela ============
create table if not exists public.envelopes (
  id uuid primary key default gen_random_uuid(),
  participation_id uuid not null references public.participations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  color text not null check (color in ('rubi', 'ouro', 'esmeralda', 'safira', 'rosa', 'ametista', 'marfim', 'prata')),
  note text not null default '' check (char_length(note) <= 80),
  image_path text not null unique check (char_length(image_path) between 10 and 120),
  created_at timestamptz not null default now(),
  opened_at timestamptz,
  unique (participation_id, sender_id)                 -- um envelope por pessoa por árvore
);
create index if not exists envelopes_participation_idx on public.envelopes (participation_id);

-- só opened_at pode mudar (de nulo para uma data, uma única vez) e apenas pela função open_envelope
create or replace function public.envelopes_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  if (to_jsonb(new) - 'opened_at') is distinct from (to_jsonb(old) - 'opened_at') then
    raise exception 'immutable' using hint = 'Este registro não pode ser alterado depois de criado.';
  end if;
  if old.opened_at is not null and new.opened_at is distinct from old.opened_at then
    raise exception 'immutable' using hint = 'A primeira abertura não pode ser alterada.';
  end if;
  return new;
end; $$;
drop trigger if exists envelopes_no_update on public.envelopes;
create trigger envelopes_no_update before update on public.envelopes for each row execute function public.envelopes_guard();

alter table public.envelopes enable row level security;

-- Quem enxerga a linha (cor, remetente, aberto ou não): o dono da árvore, o remetente e, depois de aberto, quem puder ver a árvore.
drop policy if exists "envelopes visíveis" on public.envelopes;
create policy "envelopes visíveis" on public.envelopes for select to anon, authenticated
  using (
    sender_id = (select auth.uid())
    or exists (select 1 from public.participations p where p.id = envelopes.participation_id and p.user_id = (select auth.uid()))
    or (opened_at is not null and public.memory_visible(participation_id))
  );

-- note e image_path ficam FORA do select: só saem pelas funções open_envelope / read_envelope.
revoke all on public.envelopes from anon, authenticated;
grant select (id, participation_id, sender_id, color, created_at, opened_at) on public.envelopes to anon, authenticated;

-- ============ 5) acesso às imagens ============
create or replace function public.envelope_image_readable(p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.envelopes e
    where e.image_path = p_name
      and e.opened_at is not null
      and public.memory_visible(e.participation_id)       -- dono, ou visitante com acesso à árvore (bloqueios e memória privada incluídos)
  );
$$;
create or replace function public.envelope_image_attached(p_name text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.envelopes e where e.image_path = p_name);
$$;
revoke all on function public.envelope_image_readable(text), public.envelope_image_attached(text) from public;
grant execute on function public.envelope_image_readable(text), public.envelope_image_attached(text) to anon, authenticated;

drop policy if exists "envelopes: envia o próprio" on storage.objects;
drop policy if exists "envelopes: lê" on storage.objects;
drop policy if exists "envelopes: apaga o próprio não enviado" on storage.objects;
create policy "envelopes: envia o próprio" on storage.objects for insert to authenticated
  with check (bucket_id = 'envelopes' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "envelopes: lê" on storage.objects for select to authenticated
  using (bucket_id = 'envelopes' and ((storage.foldername(name))[1] = (select auth.uid())::text or public.envelope_image_readable(name)));
create policy "envelopes: apaga o próprio não enviado" on storage.objects for delete to authenticated
  using (bucket_id = 'envelopes' and (storage.foldername(name))[1] = (select auth.uid())::text and not public.envelope_image_attached(name));

-- ============ 6) funções ============
-- cabe mais um envelope nessa árvore? (devolve só sim/não: não revela quantos nem quais existem)
create or replace function public.envelope_room(p_participation uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.envelopes where participation_id = p_participation) < 24;
$$;

-- envia: confere tudo no servidor (dono, bloqueio, datas, limites, imagem enviada pela própria pessoa) e só então cobra os mimos
create or replace function public.send_envelope(p_participation_id uuid, p_color text, p_note text, p_image_path text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid(); v_owner uuid; v_event_id uuid; v_ev public.events; i public.items;
  v_note text := btrim(coalesce(p_note, '')); v_id uuid;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if not exists (select 1 from public.profiles where id = v_uid and username is not null) then raise exception 'username_required'; end if;
  if p_color is null or p_color not in ('rubi', 'ouro', 'esmeralda', 'safira', 'rosa', 'ametista', 'marfim', 'prata') then raise exception 'invalid_color'; end if;
  if char_length(v_note) > 80 then raise exception 'invalid_note'; end if;
  if p_image_path is null or p_image_path !~ ('^' || v_uid::text || '/[0-9a-f-]{36}\.jpg$') then raise exception 'invalid_image'; end if;
  if not exists (select 1 from storage.objects where bucket_id = 'envelopes' and name = p_image_path) then raise exception 'invalid_image'; end if;
  select user_id, event_id into v_owner, v_event_id from public.participations where id = p_participation_id;
  if not found then raise exception 'tree_not_found'; end if;
  select * into v_ev from public.events where id = v_event_id;
  if v_owner = v_uid then raise exception 'own_tree'; end if;
  if public.has_block(v_uid, v_owner) then raise exception 'blocked'; end if;
  if now() < v_ev.starts_at or now() >= v_ev.opens_at then raise exception 'event_closed'; end if;   -- como o Presente Misterioso: até 25/12 00:00
  select * into i from public.items where id = 'gift:envelope' and active;
  if not found then raise exception 'item_not_found'; end if;
  perform pg_advisory_xact_lock(hashtext('envelope:' || p_participation_id::text));                  -- trava por árvore
  if exists (select 1 from public.envelopes where participation_id = p_participation_id and sender_id = v_uid) then raise exception 'already_sent'; end if;
  if (select count(*) from public.envelopes where participation_id = p_participation_id) >= 24 then raise exception 'envelopes_full'; end if;
  perform public.spend_mimos(v_uid, i.price, 'gift_envelope', p_participation_id::text, v_ev.id);
  insert into public.envelopes (participation_id, sender_id, color, note, image_path) values (p_participation_id, v_uid, p_color, v_note, p_image_path) returning id into v_id;
  return v_id;
end; $$;

-- DONO abre: só a partir de opens_at (relógio do servidor), inclusive depois do encerramento (na memória). Registra a 1ª abertura uma única vez.
create or replace function public.open_envelope(p_envelope uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); e public.envelopes; v_owner uuid; v_opens timestamptz; v_first boolean := false; v_sender text;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select * into e from public.envelopes where id = p_envelope;
  if not found then raise exception 'envelope_not_found'; end if;
  select p.user_id, ev.opens_at into v_owner, v_opens from public.participations p join public.events ev on ev.id = p.event_id where p.id = e.participation_id;
  if v_owner <> v_uid then raise exception 'not_envelope_owner'; end if;
  if now() < v_opens then raise exception 'not_open_yet'; end if;
  perform pg_advisory_xact_lock(hashtext('open_envelope:' || p_envelope::text));
  select * into e from public.envelopes where id = p_envelope;
  if e.opened_at is null then
    update public.envelopes set opened_at = now() where id = p_envelope returning * into e;
    v_first := true;
  end if;
  select username into v_sender from public.profiles where id = e.sender_id;
  return jsonb_build_object('note', e.note, 'image_path', e.image_path, 'sender', coalesce(v_sender, ''), 'color', e.color, 'first_time', v_first, 'opened_at', e.opened_at);
end; $$;

-- VISITANTE (ou o dono, de novo) lê um envelope JÁ ABERTO: nunca grava nada
create or replace function public.read_envelope(p_envelope uuid) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); e public.envelopes; v_owner uuid; v_sender text;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  select * into e from public.envelopes where id = p_envelope;
  if not found then raise exception 'envelope_not_found'; end if;
  select user_id into v_owner from public.participations where id = e.participation_id;
  if e.opened_at is null then raise exception 'envelope_not_opened'; end if;       -- o dono ainda não abriu: ninguém vê
  if v_owner <> v_uid and public.has_block(v_uid, v_owner) then raise exception 'blocked'; end if;
  if not public.memory_visible(e.participation_id) then raise exception 'private_memory'; end if;
  select username into v_sender from public.profiles where id = e.sender_id;
  return jsonb_build_object('note', e.note, 'image_path', e.image_path, 'sender', coalesce(v_sender, ''), 'color', e.color, 'first_time', false, 'opened_at', e.opened_at);
end; $$;

revoke all on function public.envelope_room(uuid), public.send_envelope(uuid, text, text, text), public.open_envelope(uuid), public.read_envelope(uuid) from public, anon;
grant execute on function public.envelope_room(uuid), public.send_envelope(uuid, text, text, text), public.open_envelope(uuid), public.read_envelope(uuid) to authenticated;

-- ============ 7) aviso para o dono quando chega um envelope (sem revelar quem enviou) ============
create or replace function public.notify_envelope() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
  select user_id into v_owner from public.participations where id = new.participation_id;
  if v_owner is null or v_owner = new.sender_id then return new; end if;
  perform public.notify_user(v_owner, 'presente', 'social',
    public.pick(array['chegou um envelope na sua árvore ✉️', 'tem carta nova pendurada na sua árvore 💌']),
    public.pick(array['alguém deixou um envelope com uma imagem. ele só abre no Natal 🎅', 'um envelope chegou. a surpresa fica guardada até 25/12 🤫']),
    '/', 'envelope:' || new.id::text);
  return new;
exception when others then
  raise warning 'notify_envelope falhou: %', sqlerrm;
  return new;
end; $$;
drop trigger if exists envelopes_notify on public.envelopes;
create trigger envelopes_notify after insert on public.envelopes for each row execute function public.notify_envelope();

-- ============ 8) bloqueio: também apaga os envelopes trocados entre os dois ============
create or replace function public.count_exchanged(p_other uuid) returns int language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.contributions c join public.participations p on p.id = c.participation_id
          where (c.sender_id = auth.uid() and p.user_id = p_other) or (c.sender_id = p_other and p.user_id = auth.uid()))::int
       + (select count(*) from public.gifts g join public.participations p on p.id = g.participation_id
          where (g.sender_id = auth.uid() and p.user_id = p_other) or (g.sender_id = p_other and p.user_id = auth.uid()))::int
       + (select count(*) from public.envelopes x join public.participations p on p.id = x.participation_id
          where (x.sender_id = auth.uid() and p.user_id = p_other) or (x.sender_id = p_other and p.user_id = auth.uid()))::int;
$$;

create or replace function public.block_user(p_target uuid) returns int language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_n int; v_g int; v_e int;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if p_target is null or p_target = v_uid then raise exception 'invalid_target'; end if;
  if not exists (select 1 from public.profiles where id = p_target) then raise exception 'user_not_found'; end if;
  insert into public.blocks (blocker_id, blocked_id) values (v_uid, p_target) on conflict do nothing;
  with del as (
    delete from public.contributions c using public.participations p
    where c.participation_id = p.id and ((c.sender_id = v_uid and p.user_id = p_target) or (c.sender_id = p_target and p.user_id = v_uid)) returning 1
  ) select count(*) into v_n from del;
  with delg as (
    delete from public.gifts g using public.participations p
    where g.participation_id = p.id and ((g.sender_id = v_uid and p.user_id = p_target) or (g.sender_id = p_target and p.user_id = v_uid)) returning 1
  ) select count(*) into v_g from delg;
  with dele as (
    delete from public.envelopes x using public.participations p
    where x.participation_id = p.id and ((x.sender_id = v_uid and p.user_id = p_target) or (x.sender_id = p_target and p.user_id = v_uid)) returning 1
  ) select count(*) into v_e from dele;
  delete from public.follows where (follower_id = v_uid and followee_id = p_target) or (follower_id = p_target and followee_id = v_uid);
  return v_n + v_g + v_e;
end; $$;

revoke all on function public.count_exchanged(uuid), public.block_user(uuid) from public, anon;
grant execute on function public.count_exchanged(uuid), public.block_user(uuid) to authenticated;

notify pgrst, 'reload schema';
