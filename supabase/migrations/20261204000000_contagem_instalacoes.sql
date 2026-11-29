-- Contagem de instalações do app (PWA). Anônima: guarda só um código aleatório do aparelho (nada pessoal),
-- o tipo de aparelho e, se a pessoa estiver logada, a qual conta pertence. Consulta: select * from public.app_install_stats;

create table if not exists public.app_installs (
  device_id text primary key,                                   -- código aleatório gerado no aparelho
  user_id uuid references public.profiles (id) on delete set null,
  platform text not null,                                        -- ios | android | windows | mac | linux | outro
  first_source text not null check (first_source in ('instalou', 'abriu_app')),
  installed_event boolean not null default false,                -- o navegador avisou que instalou (Chrome/Edge/Android)
  opens int not null default 0,                                  -- quantas vezes abriu o app instalado (sessões)
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);
alter table public.app_installs enable row level security;
revoke all on public.app_installs from anon, authenticated;     -- só a função abaixo escreve; só você (SQL Editor) lê

create or replace function public.log_app_install(p_device text, p_platform text, p_source text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_platform text;
begin
  if p_device is null or p_device !~ '^[0-9a-fA-F-]{36}$' or p_source not in ('instalou', 'abriu_app') then return; end if;
  v_platform := case when p_platform in ('ios', 'android', 'windows', 'mac', 'linux') then p_platform else 'outro' end;
  select id into v_user from public.profiles where id = auth.uid();   -- nulo se ainda não logou
  insert into public.app_installs as a (device_id, user_id, platform, first_source, installed_event, opens)
  values (lower(p_device), v_user, v_platform, p_source, p_source = 'instalou', case when p_source = 'abriu_app' then 1 else 0 end)
  on conflict (device_id) do update set
    user_id = coalesce(a.user_id, excluded.user_id),
    last_seen_at = now(),
    installed_event = a.installed_event or excluded.installed_event,
    opens = a.opens + excluded.opens;
end; $$;
revoke all on function public.log_app_install(text, text, text) from public;
grant execute on function public.log_app_install(text, text, text) to anon, authenticated;

-- painel de números (só o dono do projeto enxerga, pelo SQL Editor)
create or replace view public.app_install_stats with (security_invoker = on) as
select
  count(*)                                                          as aparelhos_total,
  count(*) filter (where first_seen_at > now() - interval '7 days')  as novos_ultimos_7_dias,
  count(*) filter (where last_seen_at  > now() - interval '30 days') as ativos_ultimos_30_dias,
  count(distinct user_id)                                           as pessoas_com_conta,
  count(*) filter (where platform = 'android')                      as android,
  count(*) filter (where platform = 'ios')                          as iphone_ipad,
  count(*) filter (where platform in ('windows', 'mac', 'linux'))   as computador,
  count(*) filter (where platform = 'outro')                        as outros
from public.app_installs;
revoke all on public.app_install_stats from public, anon, authenticated;
