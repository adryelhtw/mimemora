-- Natal automático, todo ano: 1º de novembro (começa) -> 25/12 (abre mensagens e presentes) -> 1º de janeiro (encerra e vira memória).
-- Rode depois das migrações anteriores. Seguro de rodar mais de uma vez. Não apaga nada: edições, árvores e memórias antigas ficam como estão.
-- Datas sempre em America/Sao_Paulo. Cada ano é uma edição nova (slug natal-AAAA) e cada pessoa cria uma árvore nova nela.

-- ---------- cria a edição de um ano (se ainda não existir) ----------
create or replace function public.ensure_natal_event(p_year int) returns void
language plpgsql security definer set search_path = '' as $$
declare v_open timestamptz;
begin
  if p_year < 2026 or p_year > 2100 then return; end if;
  if exists (select 1 from public.events where slug = 'natal-' || p_year) then return; end if;
  v_open := make_timestamptz(p_year, 12, 25, 0, 0, 0, 'America/Sao_Paulo');
  insert into public.events (slug, kind, year, name, timezone, starts_at, opens_at, ends_at, expectation_at)
  values ('natal-' || p_year, 'natal', p_year, 'Natal ' || p_year, 'America/Sao_Paulo',
          make_timestamptz(p_year, 11, 1, 0, 0, 0, 'America/Sao_Paulo'),
          v_open,
          make_timestamptz(p_year + 1, 1, 1, 0, 0, 0, 'America/Sao_Paulo'),
          v_open - interval '7 days')
  on conflict do nothing;
end; $$;
revoke all on function public.ensure_natal_event(int) from public, anon, authenticated;

-- ---------- edição "atual" e a próxima ----------
-- Atual = a mais recente que já começou (depois de 1º/01 ela fica "encerrada" até a próxima começar em 1º/11).
-- Garante sozinha que as edições do ano passado, deste e do próximo existem, então nunca falta uma linha em events.
create or replace function public.current_event() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_y int := extract(year from (now() at time zone 'America/Sao_Paulo'))::int;
  cur public.events; nxt public.events;
begin
  perform public.ensure_natal_event(v_y - 1);
  perform public.ensure_natal_event(v_y);
  perform public.ensure_natal_event(v_y + 1);
  select * into cur from public.events where kind = 'natal' and starts_at <= now() order by starts_at desc limit 1;
  if not found then return null; end if;
  select * into nxt from public.events where kind = 'natal' and starts_at > now() order by starts_at asc limit 1;
  return jsonb_build_object('id', cur.id, 'slug', cur.slug, 'name', cur.name, 'year', cur.year,
    'starts_at', cur.starts_at, 'opens_at', cur.opens_at, 'ends_at', cur.ends_at, 'expectation_at', cur.expectation_at,
    'next_starts_at', nxt.starts_at, 'next_year', nxt.year);
end; $$;
revoke all on function public.current_event() from public;
grant execute on function public.current_event() to anon, authenticated;

-- ---------- edições já prontas (2026 a 2040) e ajuste do início de 2026 para 1º de novembro ----------
select public.ensure_natal_event(y) from generate_series(2026, 2040) as y;

update public.events
   set starts_at = make_timestamptz(2026, 11, 1, 0, 0, 0, 'America/Sao_Paulo')
 where slug = 'natal-2026' and starts_at > make_timestamptz(2026, 11, 1, 0, 0, 0, 'America/Sao_Paulo');
