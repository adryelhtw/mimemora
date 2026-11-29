-- Histórico de notificações: continuam na lista depois de vistas; só somem quando a pessoa limpa (com "desfazer").
-- Rode depois de 20261201000000_notificacoes_inapp.sql.

alter table public.notifications add column if not exists cleared_at timestamptz;   -- preenchido quando a pessoa limpa
drop index if exists public.notifications_unseen_idx;
create index if not exists notifications_user_idx on public.notifications (user_id, created_at desc) where cleared_at is null;

-- roleta/Natal: mesma lógica de antes; avisos de roleta que perderam o sentido saem do histórico sozinhos
create or replace function public.materialize_notifications(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_today date := public.today_sp();
  v_key text := 'roleta:' || public.today_sp()::text;
  v_spun_today boolean; v_ever boolean; v_ev record; v_gifts int; v_orn int;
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
    if v_gifts > 0 or v_orn > 0 then
      insert into public.notifications (user_id, kind, title, body, url, dedupe_key) values (p_user, 'natal',
        public.pick(array['o Natal chegou 🎄', 'feliz Natal! 🎅']),
        case when v_gifts > 0 then public.pick(array['tem presente esperando para ser aberto na sua árvore 🎁', 'seus presentes já podem ser abertos. vem ver o que chegou ✨'])
             else public.pick(array['as mensagens da sua árvore já podem ser abertas 💌', 'chegou a hora de ler os recados que ficaram guardados 🤫']) end,
        '/', 'natal:' || v_ev.eid::text)
      on conflict (user_id, dedupe_key) do nothing;
    end if;
  end loop;
end; $$;

-- pontinho: novas (ainda não vistas) que não foram limpas
create or replace function public.notifications_count() returns int
language plpgsql security definer set search_path = '' as $$
declare v_n int;
begin
  if auth.uid() is null then return 0; end if;
  perform public.materialize_notifications(auth.uid());
  select count(*) into v_n from public.notifications where user_id = auth.uid() and seen_at is null and cleared_at is null;
  return v_n;
end; $$;

-- lista (até 30, últimos 30 dias): vistas e novas. Abrir marca as novas como vistas, mas elas continuam na lista.
create or replace function public.read_notifications() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); r jsonb;
begin
  if v_uid is null then return '[]'::jsonb; end if;
  perform public.materialize_notifications(v_uid);
  delete from public.notifications where user_id = v_uid and created_at < now() - interval '60 days';
  with picked as (
    select id, (seen_at is null) as was_unread from public.notifications
     where user_id = v_uid and cleared_at is null and created_at > now() - interval '30 days'
     order by created_at desc limit 30
  ), upd as (
    update public.notifications n set seen_at = now() from picked where n.id = picked.id and picked.was_unread returning n.id
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', n.id, 'kind', n.kind, 'title', n.title, 'body', n.body, 'url', n.url, 'created_at', n.created_at, 'unread', p.was_unread) order by n.created_at desc), '[]'::jsonb)
    into r from picked p join public.notifications n on n.id = p.id;
  return r;
end; $$;

-- limpar / desfazer: sempre por ids (assim o que chegou enquanto a lista estava aberta não é apagado sem querer)
create or replace function public.clear_notifications(p_ids uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_ids is null or array_length(p_ids, 1) > 100 then return; end if;
  update public.notifications set seen_at = coalesce(seen_at, now()), cleared_at = now() where user_id = auth.uid() and id = any (p_ids) and cleared_at is null;
end; $$;

create or replace function public.restore_notifications(p_ids uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or p_ids is null or array_length(p_ids, 1) > 100 then return; end if;
  update public.notifications set cleared_at = null where user_id = auth.uid() and id = any (p_ids);
end; $$;

revoke execute on function public.clear_notifications(uuid[]), public.restore_notifications(uuid[]) from public, anon;
grant execute on function public.clear_notifications(uuid[]), public.restore_notifications(uuid[]) to authenticated;
