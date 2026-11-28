-- Notificações push (Web Push): inscrições por aparelho, preferências e avisos disparados por gatilhos.
-- Envio: o banco chama POST /api/push (Vercel) via pg_net; quem assina e envia de verdade é a função da Vercel.
-- Depois de rodar este arquivo, preencha a configuração (veja o final) com a URL do site e o segredo.

create extension if not exists pg_net;

-- ---------- inscrições (um aparelho/navegador = uma linha) ----------
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth_key text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_idx on public.push_subscriptions (user_id);

create table if not exists public.push_prefs (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  social boolean not null default true,     -- seguidor, enfeite, presente, brilho
  roulette boolean not null default true,   -- roleta liberou outro giro
  event boolean not null default true,      -- o Natal chegou
  updated_at timestamptz not null default now()
);

-- URL do /api/push e segredo compartilhado com a Vercel (ninguém no navegador lê esta tabela)
create table if not exists public.push_config (
  id int primary key default 1 check (id = 1),
  url text not null,
  secret text not null
);

alter table public.push_subscriptions enable row level security;
alter table public.push_prefs enable row level security;
alter table public.push_config enable row level security;
revoke all on public.push_subscriptions, public.push_prefs, public.push_config from anon, authenticated;
-- sem políticas: o navegador só mexe nessas tabelas pelas funções abaixo

-- ---------- funções chamadas pelo app ----------
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text, p_ua text default null)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_endpoint !~ '^https://' or char_length(p_endpoint) > 1000 or char_length(p_p256dh) > 200 or char_length(p_auth) > 100 then raise exception 'invalid_subscription'; end if;
  -- se o aparelho já estava ligado a outra conta, passa para a conta que está logada agora
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth_key, user_agent)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, left(p_ua, 200))
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth_key = excluded.auth_key, user_agent = excluded.user_agent, last_seen_at = now();
end; $$;

create or replace function public.remove_push_subscription(p_endpoint text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid();
end; $$;

create or replace function public.my_push_prefs() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare r public.push_prefs;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select * into r from public.push_prefs where user_id = auth.uid();
  return jsonb_build_object('social', coalesce(r.social, true), 'roulette', coalesce(r.roulette, true), 'event', coalesce(r.event, true));
end; $$;

create or replace function public.set_push_prefs(p_social boolean, p_roulette boolean, p_event boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  insert into public.push_prefs (user_id, social, roulette, event) values (auth.uid(), coalesce(p_social, true), coalesce(p_roulette, true), coalesce(p_event, true))
  on conflict (user_id) do update set social = excluded.social, roulette = excluded.roulette, event = excluded.event, updated_at = now();
end; $$;

revoke execute on function public.save_push_subscription(text, text, text, text), public.remove_push_subscription(text), public.my_push_prefs(), public.set_push_prefs(boolean, boolean, boolean) from public, anon;
grant execute on function public.save_push_subscription(text, text, text, text), public.remove_push_subscription(text), public.my_push_prefs(), public.set_push_prefs(boolean, boolean, boolean) to authenticated;

-- ---------- envio (interno) ----------
-- Só dispara se a pessoa tem aparelho inscrito e deixou esse tipo de aviso ligado.
-- Qualquer falha é engolida: um aviso nunca pode impedir seguir, enfeitar ou presentear.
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
  null;
end; $$;
revoke all on function public.push_notify(uuid, text, text, text, text, text) from public, anon, authenticated;

-- sorteia uma frase entre as opções (mensagens variadas deixam o aviso menos repetitivo)
create or replace function public.pick(p_opts text[]) returns text language sql volatile set search_path = '' as $$
  select p_opts[1 + floor(random() * array_length(p_opts, 1))::int]
$$;
revoke all on function public.pick(text[]) from public, anon, authenticated;

-- ---------- gatilhos ----------
-- novo seguidor
create or replace function public.notify_follow() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_user text;
begin
  select username into v_user from public.profiles where id = new.follower_id;
  if v_user is null or public.has_block(new.follower_id, new.followee_id) then return new; end if;
  perform public.push_notify(new.followee_id, 'social',
    public.pick(array['alguém novo por aqui ✨', 'você ganhou um seguidor 👀', 'uma visita especial chegou 💫']),
    public.pick(array['@' || v_user || ' começou a te seguir. que tal espiar a árvore dessa pessoa? 🎄', '@' || v_user || ' agora acompanha você. passa lá pra dizer oi 💌', '@' || v_user || ' está de olho na sua árvore 🌟']),
    '/u/' || v_user, 'seguidor');
  return new;
exception when others then
  return new;
end; $$;
drop trigger if exists follows_notify on public.follows;
create trigger follows_notify after insert on public.follows for each row execute function public.notify_follow();

-- enfeite novo na árvore (o remetente é visível; a mensagem continua secreta até o Natal)
create or replace function public.notify_ornament() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_user text;
begin
  select user_id into v_owner from public.participations where id = new.participation_id;
  if v_owner is null or v_owner = new.sender_id or public.has_block(new.sender_id, v_owner) then return new; end if;
  select username into v_user from public.profiles where id = new.sender_id;
  if v_user is null then return new; end if;
  perform public.push_notify(v_owner, 'social',
    public.pick(array['tem enfeite novo na sua árvore 🎄', 'sua árvore ficou ainda mais bonita ✨', 'alguém pendurou um carinho 🎀']),
    public.pick(array['@' || v_user || ' deixou um enfeite com uma mensagem secreta 🤫', '@' || v_user || ' enfeitou sua árvore. a mensagem só abre no Natal 💌', 'um enfeite de @' || v_user || ' chegou. o segredo fica guardado até 25/12 🎁']),
    '/', 'enfeite');
  return new;
exception when others then
  return new;
end; $$;
drop trigger if exists contributions_notify on public.contributions;
create trigger contributions_notify after insert on public.contributions for each row execute function public.notify_ornament();

-- presente misterioso ou brilho (o remetente não é revelado no aviso)
create or replace function public.notify_gift() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_owner uuid;
begin
  select user_id into v_owner from public.participations where id = new.participation_id;
  if v_owner is null or v_owner = new.sender_id then return new; end if;
  if new.kind = 'brilho' then
    perform public.push_notify(v_owner, 'social',
      public.pick(array['sua árvore está brilhando ✨', 'alguém acendeu um brilho pra você 🌟']),
      public.pick(array['um Brilho Mágico acabou de chegar. vem ver como ficou 💫', 'sua árvore ganhou um brilho especial por uns dias ✨']),
      '/', 'brilho');
  else
    perform public.push_notify(v_owner, 'social',
      public.pick(array['um presente te espera 🎁', 'tem embrulho novo na sua árvore 🎀']),
      public.pick(array['alguém deixou um presente misterioso. ele só abre no Natal 🎅', 'um presente misterioso chegou. a curiosidade vai ter que esperar até 25/12 🤫']),
      '/', 'presente');
  end if;
  return new;
exception when others then
  return new;
end; $$;
drop trigger if exists gifts_notify on public.gifts;
create trigger gifts_notify after insert on public.gifts for each row execute function public.notify_gift();

-- ---------- listas usadas pelos avisos agendados (/api/cron; só a chave de serviço executa) ----------
-- Roleta: quem já girou alguma vez e ainda não girou hoje (horário de Brasília). Não chama quem nunca usou.
create or replace function public.push_targets_roulette() returns table (user_id uuid)
language sql stable security definer set search_path = '' as $$
  select distinct s.user_id
  from public.push_subscriptions s
  left join public.push_prefs p on p.user_id = s.user_id
  where coalesce(p.roulette, true)
    and exists (select 1 from public.roulette_spins r where r.user_id = s.user_id)
    and not exists (select 1 from public.roulette_spins r where r.user_id = s.user_id and r.day = public.today_sp())
    and exists (select 1 from public.roulette_prizes z where z.active and (z.available_from is null or now() >= z.available_from) and (z.available_until is null or now() < z.available_until));
$$;

-- Natal: quem tem árvore na edição, com a quantidade de presentes misteriosos ainda fechados e de enfeites recebidos.
create or replace function public.push_targets_natal(p_event uuid) returns table (user_id uuid, gifts int, ornaments int)
language sql stable security definer set search_path = '' as $$
  select pa.user_id,
    (select count(*) from public.gifts g where g.participation_id = pa.id and g.kind = 'misterioso' and g.opened_at is null)::int,
    (select count(*) from public.contributions c where c.participation_id = pa.id)::int
  from public.participations pa
  left join public.push_prefs p on p.user_id = pa.user_id
  where pa.event_id = p_event
    and coalesce(p.event, true)
    and exists (select 1 from public.push_subscriptions s where s.user_id = pa.user_id);
$$;

revoke all on function public.push_targets_roulette(), public.push_targets_natal(uuid) from public, anon, authenticated;
grant execute on function public.push_targets_roulette(), public.push_targets_natal(uuid) to service_role;

-- ---------- CONFIGURAÇÃO (rode uma vez, com os seus valores; o segredo é o mesmo PUSH_SECRET da Vercel) ----------
-- insert into public.push_config (id, url, secret) values (1, 'https://SEU-SITE.vercel.app/api/push', 'COLE-AQUI-O-PUSH_SECRET')
-- on conflict (id) do update set url = excluded.url, secret = excluded.secret;
