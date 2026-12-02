-- =====================================================================
-- SÍMBOLOS ÚNICOS DAS CONQUISTAS (rode depois do 20261211). Seguro de rodar mais de uma vez.
-- Cada conquista passa a ter o seu próprio símbolo, coerente com o título e a descrição.
-- Os desenhos ficam em src/components/Medal.tsx (PATHS); a chave abaixo é o nome do desenho.
-- Conquista nova: crie o desenho em PATHS e use a mesma chave em achievements.icon.
-- =====================================================================
update public.achievements a set icon = v.icon
from (values
  ('natal-primeiro',     'arvore'),          -- Primeiro Natal: um pinheiro
  ('natal-espirito',     'bola'),            -- Espírito Natalino: bola de Natal pendurada
  ('natal-completa',     'arvore-cheia'),    -- Árvore Completa: árvore com estrela e enfeites
  ('natal-anfitriao',    'casa'),            -- Bom Anfitrião: casa com coração
  ('natal-alegria',      'convite'),         -- Espalhando Alegria: pessoa com "+" (convidar amigos)
  ('natal-generoso',     'mao-coracao'),     -- Coração Generoso: mão oferecendo um coração
  ('natal-inesquecivel', 'globo'),           -- Natal Inesquecível: globo de neve (a lembrança guardada)
  ('segredo-coruja',     'coruja'),          -- Coruja do Natal: coruja (madrugada)
  ('segredo-misterio',   'varinha'),         -- Mão de Fada: varinha mágica
  ('segredo-brilho',     'chuva-estrelas'),  -- Chuva de Estrelas: estrelas caindo
  ('amigos-3',           'trio'),            -- Boa Companhia: três pessoas
  ('envelope-primeiro',  'aviao'),           -- Correio de Natal: avião de papel (enviar)
  ('envelope-carteiro',  'carteiro'),        -- Carteiro do Natal: caminhão de entrega com carta
  ('envelope-recebido',  'caixa-correio'),   -- Caixa de Correio: caixa de correio
  ('envelope-cheio',     'pilha-cartas'),    -- Correio Movimentado: pilha de envelopes
  ('decor-primeira',     'boneco-neve'),     -- Cenário Decorado: boneco de neve no chão
  ('decor-colecionador', 'prateleira'),      -- Colecionador de Natal: prateleira com itens variados
  ('decor-completo',     'paisagem'),        -- Cenário Completo: paisagem emoldurada
  ('decor-vila',         'gorro')            -- Vila do Papai Noel: gorro de Papai Noel
) as v (id, icon)
where a.id = v.id;

notify pgrst, 'reload schema';
