-- =====================================================================
-- DECORAÇÕES: nova categoria da loja. Itens de Natal que o dono coloca no CHÃO do próprio cenário, na posição que escolher.
-- Rode depois do 20261207. Seguro de rodar mais de uma vez.
--
-- Como o espaço é garantido:
--  - O cenário ganhou um "chão" (faixa de 300 x 100) logo abaixo da árvore. A árvore, os enfeites, os presentes misteriosos, o brilho
--    e os envelopes ficam todos na parte de cima: as decorações NUNCA dividem espaço com eles.
--  - Entre as decorações, o servidor recusa qualquer sobreposição (caixa de cada item + 2 de folga), qualquer item fora do chão,
--    mais de 10 itens, item repetido ou item que a pessoa não comprou. O cliente usa as mesmas medidas (decor.tsx) para avisar antes.
--  - Cada decoração (cada item) pode ser usada uma vez por cenário.
--  - A posição é (x, y) = o centro dos "pés" do item, em unidades do chão (x 0..300, y 0..100).
-- =====================================================================

-- ============ 1) a loja aceita o tipo 'decor' ============
alter table public.items drop constraint if exists items_kind_check;
alter table public.items add constraint items_kind_check check (kind in ('model', 'lights', 'topper', 'scene', 'frame', 'effect', 'gift', 'decor'));

insert into public.items (id, kind, key, name, tier, price, event_kind, duration_days, description, sort) values
  ('decor:pinheirinho', 'decor', 'pinheirinho', 'Pinheirinho nevado',   'especial', 15, null, null, 'Um pinheirinho com neve e uma estrela no topo.', 80),
  ('decor:lampiao',     'decor', 'lampiao',     'Lampião de Natal',      'especial', 20, null, null, 'Um poste com lanterna acesa e fita de bengala.', 81),
  ('decor:gato',        'decor', 'gato',        'Gatinho de gorro',      'especial', 20, null, null, 'Um gatinho laranja com gorro de Papai Noel.', 82),
  ('decor:boneco',      'decor', 'boneco',      'Boneco de neve',        'especial', 25, null, null, 'Cartola, cachecol e nariz de cenoura.', 83),
  ('decor:pinguim',     'decor', 'pinguim',     'Pinguim de cachecol',   'especial', 25, null, null, 'Um pinguim bem agasalhado para o frio.', 84),
  ('decor:elfo',        'decor', 'elfo',        'Elfo ajudante',         'especial', 30, null, null, 'O ajudante do Papai Noel, de sino no chapéu.', 85),
  ('decor:urso',        'decor', 'urso',        'Urso polar',            'especial', 35, null, null, 'Um urso polar fofinho com cachecol listrado.', 86),
  ('decor:rena',        'decor', 'rena',        'Rena de nariz vermelho','especial', 40, null, null, 'A rena mais famosa do Natal.', 87),
  ('decor:papainoel',   'decor', 'papainoel',   'Papai Noel',            'especial', 50, null, null, 'Ho ho ho! O bom velhinho em pessoa.', 88),
  ('decor:casinha',     'decor', 'casinha',     'Casinha de biscoito',   'especial', 45, null, null, 'Uma casinha de gengibre com cobertura de glacê.', 89),
  ('decor:treno',       'decor', 'treno',       'Trenó cheio de presentes','especial', 45, null, null, 'O trenó vermelho carregado de presentes.', 90)
on conflict (id) do nothing;

-- ============ 2) medidas de cada item (largura x altura em unidades do chão; iguais às de src/events/natal-2026/decor.tsx) ============
create table if not exists public.decor_specs (
  item_id text primary key references public.items (id) on delete cascade,
  w int not null check (w between 8 and 80),
  h int not null check (h between 8 and 80)
);
insert into public.decor_specs (item_id, w, h) values
  ('decor:pinheirinho', 28, 42), ('decor:lampiao', 20, 44), ('decor:gato', 34, 32), ('decor:boneco', 32, 42),
  ('decor:pinguim', 28, 36), ('decor:elfo', 28, 42), ('decor:urso', 42, 34), ('decor:rena', 44, 44),
  ('decor:papainoel', 38, 46), ('decor:casinha', 46, 42), ('decor:treno', 54, 34)
on conflict (item_id) do update set w = excluded.w, h = excluded.h;
alter table public.decor_specs enable row level security;
revoke all on public.decor_specs from anon, authenticated;

-- ============ 3) onde cada decoração está em cada cenário ============
create table if not exists public.decorations (
  id uuid primary key default gen_random_uuid(),
  participation_id uuid not null references public.participations (id) on delete cascade,
  item_id text not null references public.decor_specs (item_id),
  x int not null check (x between 0 and 300),
  y int not null check (y between 0 and 100),
  created_at timestamptz not null default now(),
  unique (participation_id, item_id)
);
create index if not exists decorations_participation_idx on public.decorations (participation_id);
alter table public.decorations enable row level security;

-- quem vê a árvore vê as decorações (a regra de visibilidade das árvores já vale na subconsulta)
drop policy if exists "decorações visíveis" on public.decorations;
create policy "decorações visíveis" on public.decorations for select to anon, authenticated
  using (exists (select 1 from public.participations p where p.id = decorations.participation_id));
revoke all on public.decorations from anon, authenticated;
grant select on public.decorations to anon, authenticated;     -- só leitura: quem grava é a função save_decor

-- ============ 4) salvar o cenário (troca o conjunto inteiro de uma vez, tudo ou nada) ============
-- p_items = [{"item":"decor:gato","x":120,"y":96}, ...]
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
  return v_n;
end; $$;
revoke all on function public.save_decor(uuid, jsonb) from public, anon;
grant execute on function public.save_decor(uuid, jsonb) to authenticated;

notify pgrst, 'reload schema';
