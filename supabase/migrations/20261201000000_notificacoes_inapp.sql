-- Caixa de notificações dentro do site (pontinho na foto do perfil) + diagnóstico do push.
-- Rode depois de 20261130000000_notificacoes_push.sql.

-- ---------- tabela ----------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,                  -- seguidor | enfeite | brilho | presente | roleta | natal
  title text not null,
  body text not null default '',
  url text not null default '/',
  dedupe_key text,                     -- evita repetir o mesmo aviso (ex.: roleta do dia, Natal da edição)
  created_at timestamptz not null default now(),
  seen_at timestamptz,                 -- preenchido quando a pessoa abre a caixa: some da lista
  unique (user_id, dedupe_key)
);
create index if not exists notifications_unseen_idx on public.notifications (user_id, created_at desc) where seen_at is null;
alter table public.notifications enable row level security;
revoke all on public.notifications from anon, authenticated;   -- o app só usa as funções abaixo

-- ---------- push_notify: agora avisa no log do Postgres em vez de engolir o erro ----------
create or replace function public.push_notify(p_user uuid, p_pref text, p_title text, p_body text, p_url text, p_tag text default null)
returns void language plpgsql security definer set search_path = '' as $$
declare c public.push_config; v_ok boolean;
begin
  select * into c from public.push_config where id = 1;
  if not found then return; end if;
  select case p_pref when 'social' then social when 'roulette' then roulette when 'event' then event end into v_ok from public.push_prefs where user_id = p_user;
  if v_ok is false then return; end if;
  if not exists (select 1 from public.push_subscriptions where user_id = p_user) then return; end if;
  perform net.http_post(
    url := c.url,
    body := jsonb_build_object('user_id', p_user, 'title', p_title, 'body', p_body, 'url', p_url, 'tag', p_tag),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', c.secret));
exception when others then
  raise warning 'push_notify falhou: %', sqlerrm;
end; $$;

-- ---------- grava na caixa e (se for novo) dispara o push ----------
create or replace function public.notify_user(p_user uuid, p_kind text, p_pref text, p_title text, p_body text, p_url text, p_key text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  insert into public.notifications (user_id, kind, title, body, url, dedupe_key)
  values (p_user, p_kind, p_title, p_body, p_url, p_key)
  on conflict (user_id, dedupe_key) do nothing
  returning id into v_id;
  if v_id is null then return; end if;     -- já avisado antes (ex.: seguir, deixar de seguir e seguir de novo)
  perform public.push_notify(p_user, p_pref, p_title, p_body, p_url, p_kind);
exception when others then
  raise warning 'notify_user falhou: %', sqlerrm;
end; $$;
revoke all on function public.notify_user(uuid, text, text, text, text, text, text) from public, anon, authenticated;

-- ---------- gatilhos (mesmas mensagens de antes, agora também na caixa) ----------
create or replace function public.notify_follow() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_user text;
begin
  select username into v_user from public.profiles where id = new.follower_id;
  if v_user is null or public.has_block(new.follower_id, new.followee_id) then return new; end if;
  perform public.notify_user(new.followee_id, 'seguidor', 'social',
    public.pick(array['alguém novo por aqui ✨', 'você ganhou um seguidor 👀', 'uma visita especial chegou 💫']),
    public.pick(array['@' || v_user || ' começou a te seguir. que tal espiar a árvore dessa pessoa? 🎄', '@' || v_user || ' agora acompanha você. passa lá pra dizer oi 💌', '@' || v_user || ' está de olho na sua árvore 🌟']),
    '/u/' || v_user, 'seguidor:' || new.follower_id::text);
  return new;
exception when others then
  raise warning 'notify_follow falhou: %', sqlerrm;
  return new;
end; $$;

create or replace function public.notify_ornament() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_user text;
begin
  select user_id into v_owner from public.participations where id = new.participation_id;
  if v_owner is null or v_owner = new.sender_id or public.has_block(new.sender_id, v_owner) then return new; end if;
  select username into v_user from public.profiles where id = new.sender_id;
  if v_user is null then return new; end if;
  perform public.notify_user(v_owner, 'enfeite', 'social',
    public.pick(array['tem enfeite novo na sua árvore 🎄', 'sua árvore ficou ainda mais bonita ✨', 'alguém pendurou um carinho 🎀']),
    public.pick(array['@' || v_user || ' deixou um enfeite com uma mensagem secreta 🤫', '@' || v_user || ' enfeitou sua árvore. a mensagem só abre no Natal 💌', 'um enfeite de @' || v_user || ' chegou. o segredo fica guardado até 25/12 🎁']),
    '/', 'enfeite:' || new.id::text);
  return new;
exception when others then
  raise warning 'notify_ornament falhou: %', sqlerrm;
  return new;
end; $$;

create or replace function public.notify_gift() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
  select user_id into v_owner from public.participations where id = new.participation_id;
  if v_owner is null or v_owner = new.sender_id then return new; end if;
  if new.kind = 'brilho' then
    perform public.notify_user(v_owner, 'brilho', 'social',
      public.pick(array['sua árvore está brilhando ✨', 'alguém acendeu um brilho pra você 🌟']),
      public.pick(array['um Brilho Mágico acabou de chegar. vem ver como ficou 💫', 'sua árvore ganhou um brilho especial por uns dias ✨']),
      '/', 'brilho:' || new.id::text);
  else
    perform public.notify_user(v_owner, 'presente', 'social',
      public.pick(array['um presente te espera 🎁', 'tem embrulho novo na sua árvore 🎀']),
      public.pick(array['alguém deixou um presente misterioso. ele só abre no Natal 🎅', 'um presente misterioso chegou. a curiosidade vai ter que esperar até 25/12 🤫']),
      '/', 'presente:' || new.id::text);
  end if;
  return new;
exception when others then
  raise warning 'notify_gift falhou: %', sqlerrm;
  return new;
end; $$;

-- ---------- avisos de estado (roleta e Natal): criados na hora em que a pessoa abre o site ----------
create or replace function public.materialize_notifications(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_today date := public.today_sp();
  v_key text := 'roleta:' || public.today_sp()::text;
  v_spun_today boolean; v_ever boolean; v_ev record; v_gifts int; v_orn int;
begin
  select exists (select 1 from public.roulette_spins where user_id = p_user and day = v_today) into v_spun_today;
  select exists (select 1 from public.roulette_spins where user_id = p_user) into v_ever;

  -- roleta: aviso de dias anteriores, ou de hoje se já girou, deixa de valer
  update public.notifications set seen_at = now()
   where user_id = p_user and kind = 'roleta' and seen_at is null and (v_spun_today or dedupe_key <> v_key);

  if v_ever and not v_spun_today
     and exists (select 1 from public.roulette_prizes z where z.active and (z.available_from is null or now() >= z.available_from) and (z.available_until is null or now() < z.available_until)) then
    insert into public.notifications (user_id, kind, title, body, url, dedupe_key) values (p_user, 'roleta',
      public.pick(array['a roleta girou de novo 🎡', 'roleta liberada 🍀', 'tem giro novo te esperando 🎡']),
      public.pick(array['seu giro de hoje já está liberado. vem ver o que o dia guardou ✨', 'um novo giro te espera. quem sabe hoje vem algo raro? 🎡', 'a roleta de mimos resetou. passa por aqui quando puder 💫']),
      '/', v_key)
    on conflict (user_id, dedupe_key) do nothing;
  end if;

  -- Natal chegou: uma vez por edição, para quem tem algo para abrir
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
revoke all on function public.materialize_notifications(uuid) from public, anon, authenticated;

-- ---------- funções do app ----------
create or replace function public.notifications_count() returns int
language plpgsql security definer set search_path = '' as $$
declare v_n int;
begin
  if auth.uid() is null then return 0; end if;
  perform public.materialize_notifications(auth.uid());
  select count(*) into v_n from public.notifications where user_id = auth.uid() and seen_at is null;
  return v_n;
end; $$;

-- devolve as novas e já as marca como vistas (depois disso, elas somem da lista)
create or replace function public.read_notifications() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); r jsonb;
begin
  if v_uid is null then return '[]'::jsonb; end if;
  perform public.materialize_notifications(v_uid);
  delete from public.notifications where user_id = v_uid and seen_at < now() - interval '60 days';
  with picked as (
    select id from public.notifications where user_id = v_uid and seen_at is null order by created_at desc limit 30
  ), upd as (
    update public.notifications n set seen_at = now() from picked where n.id = picked.id returning n.*
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'title', title, 'body', body, 'url', url, 'created_at', created_at) order by created_at desc), '[]'::jsonb)
    into r from upd;
  return r;
end; $$;

revoke execute on function public.notifications_count(), public.read_notifications() from public, anon;
grant execute on function public.notifications_count(), public.read_notifications() to authenticated;
