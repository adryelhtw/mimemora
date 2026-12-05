# PROJECT_CONTEXT
Plataforma social multi-evento (nome pendente → APP_NAME em src/config/app.ts).
Primeiro evento: Natal 2026 (árvore digital + enfeites com mensagens secretas).

## Decisões
- Stack: React + Vite + TypeScript + Tailwind v4 + Supabase + Vercel (+ Vercel Functions só para OG).
- Login obrigatório para deixar enfeite (Google OAuth principal + e-mail).
- 1 enfeite por pessoa por árvore por edição (constraint no banco).
- Username de quem enfeitou é visível; a mensagem só abre em 25/12/2026 00:00 Brasília = 2026-12-25T03:00:00Z.
- Segredo imposto por RLS com relógio do servidor, nunca pelo front.
- Mensagens em tabela separada; view pública nunca as inclui.
- Links: /u/:username = evento atual; /u/:username/natal-2026 = histórico.
- OG dinâmico: Vercel Function em /u/:username + imagem via @vercel/og.
- Árvores/enfeites = SVG com slots fixos por modelo.
- Núcleo genérico; cada evento é módulo em src/events/<slug>/ registrado em src/events/registry.ts.

## Modelo de dados (Etapa 1)
profiles · events · participations · contributions (único: participação+remetente) · contribution_messages

## Etapas
- [x] 0 Base (gerada; validar com npm run dev)
- [ ] 1 Banco + RLS + evento Natal 2026
- [ ] 2 Contas, perfil, username
- [ ] 3 Árvore SVG, modelos, slots
- [ ] 4 Página pública, enfeite, mensagem, limite
- [ ] 5 Compartilhamento + OG + imagem para download
- [ ] 6 Contagem regressiva + revelação
- [ ] 7 Home, busca, histórico, eventos
- [ ] 8 Polimento, segurança, lançamento

## Notas
- Supabase free pausa por inatividade; e-mail embutido tem limite baixo → SMTP próprio (ex.: Resend).
- Vercel Hobby: uso não comercial.
- Instagram: sem publicação direta pela web. Discord: só copiar link.

## Atualização (rodapé + prévia do link)
- Rodapé (src/App.tsx): linha "© ano mimemora. Todos os direitos reservados." acima do e-mail de contato.
- Prévia da home: meta OG/Twitter em index.html apontando para https://www.mimemora.com.br/og.png (public/og.png, 1200x630).
- api/og.js (/u/:username): usa og.png como imagem padrão quando o perfil não tem cartão/avatar.
- Domínio canônico: https://www.mimemora.com.br

## Tela de entrada (Login)
- Parte 1 fixa (src/screens/Login.tsx): logo, frase, "plataforma de eventos que se vivem juntos", 4 etapas (começo, expectativa, revelação, lembrança) e fecho "porque o melhor presente é lembrar de alguém". Não muda entre eventos.
- Parte 2 (src/events/pitch.tsx, <EventPitch>): cartão do evento atual abaixo do formulário; aparece nas fases live/reveal e some em ended. Nome e data vêm do evento atual (currentEvent.ts).
- Evento novo: acrescentar uma entrada em PITCHES (src/events/pitch.tsx) com a chave = 1ª parte do slug (ex.: halloween). Sem entrada, o cartão não aparece.
- Login recebe `phase` (antes recebia `ended`).

## Presente Misterioso (abertura pela árvore) — Etapa 1
- Sem botão: tocar na caixa do pé da árvore abre a janela (src/components/GiftModal.tsx), com navegação < > entre as caixas.
- Dono, 1ª abertura (a partir de 25/12): luz saindo da caixa (giftHint, só dono e só até abrir), animação (chacoalha, tampa sai, luz) e revela o prêmio (open_gift sorteia no servidor).
- Depois de aberta: caixa fica aberta no pé da árvore (sem luz). Qualquer pessoa que veja a árvore toca nela e vê o que o dono ganhou (RPC gift_result, regra de visibilidade = memory_visible).
- Migração nova: supabase/migrations/20261205000000_resultado_presente_misterioso.sql (rodar no Supabase antes de usar).
- RevealPanel não tem mais a lista com botão "abrir presente".

## Presente Misterioso — Etapa 2 (Memórias)
- src/screens/Memories.tsx: a árvore da memória mostra as caixas no pé (abertas ou fechadas) e abre o GiftModal; o dono ainda pode abrir presente que ficou fechado (luz de convite também aqui).
- (substituído abaixo) MemoryExtras.tsx foi removido: o Brilho Mágico agora é a estrelinha no céu da árvore.
- Memória pública (/u/:username/natal-2026) já usa as caixas clicáveis pela PublicTree (Etapa 1).

## Posição das caixas no pé da árvore (ajuste)
- Tree.tsx: caixas 30x24 com topo em y=354 e base em y=378 (dentro da elipse clara do terreno, que é igual em todos os cenários), centros em BOX_X (folga de 8 entre elas).
- Caixa aberta: tampa articulada atrás (presa à caixa, sem sair para os lados), luz fina na abertura.
- Os presentes decorativos de chão (scenes.tsx -> Gifts) não aparecem quando há caixas reais; sem caixas, continuam como antes.

## Brilhos Mágicos nas Memórias (estrelinha)
- Tree.tsx: prop glowStar; mostra a etiqueta "✦ brilhos mágicos" clicável no canto do céu (onde ficam as etiquetas @usuário), logo abaixo das etiquetas de brilho ativo, se houver.
- Aparece só em memória (evento encerrado) e só se a árvore recebeu pelo menos um Brilho Mágico. Memories.tsx e PublicTree.tsx.
- Clicar abre src/components/GlowModal.tsx: janelinha com quem enviou (avatar, @, quantidade e data do último), via RPC memory_glow_givers (já existente, sem migração nova).
- src/components/MemoryExtras.tsx removido (as duas listas abaixo da árvore saíram).

## Envelope: "envie uma imagem!" (presente, mesma categoria do Presente Misterioso e do Brilho Mágico)
- Migração: supabase/migrations/20261206000000_envelopes.sql (rodar no Supabase antes de usar). Cria a tabela envelopes, o bucket PRIVADO `envelopes`, o item gift:envelope (30 mimos, ajustável em `items`) e as funções send_envelope / open_envelope / read_envelope / envelope_room. Também atualiza block_user/count_exchanged.
- Regras: 1 por pessoa por árvore; máx. 24 por árvore (12 na frente + 12 no verso, ver ENV_CAP/MAX_ENVELOPES em events/natal-2026/envelopes.tsx e o número 24 no SQL). Imagem obrigatória + legenda opcional de até 80 caracteres. 8 cores. Envio até 25/12 00:00 (como o Presente Misterioso).
- Posição ESCOLHIDA pelo remetente (2º passo da janela de envio: lado + posição livre, como nos enfeites). Posições: laterais do céu da árvore (colunas esquerda/direita), nunca sobre os enfeites. O @usuário fica no centro do envelope. A fitinha só desce até o último envelope. O banco guarda side/slot (único por árvore) e a função envelope_taken devolve só as posições ocupadas.
- Abertura: só o dono, só tocando no envelope na árvore (src/components/EnvelopeModal.tsx), a partir de 25/12 00:00, inclusive nas Memórias (a 1ª abertura vale e marca "aberto"). 1ª abertura = animação própria (selo, aba, imagem sobe com brilhos). As setas < > só passam pelos envelopes já abertos.
- Visibilidade: visitantes só veem os envelopes que o dono já abriu (RLS + memory_visible); o remetente vê o próprio. Imagem e legenda só saem por open_envelope/read_envelope; a imagem vem por URL assinada do bucket privado.
- Enfeite "Cartinha" (carta) foi trocado por "Azevinho" (a migração converte os já existentes; linhas antigas também renderizam como azevinho).
- Migração 2: 20261207000000_envelopes_posicao_lembrete_conquistas.sql (posição escolhida, conquistas e lembrete).
- Lembrete do dia 25: api/cron.js (job=natal) e a caixa de notificações do site (materialize_notifications) citam os envelopes ainda fechados.
- Conquistas: Correio de Natal (1 enviado), Carteiro do Natal (5 enviados), Caixa de Correio (1 recebido), Correio Movimentado (5 recebidos). Métricas envelope_sent / envelope_received.
- Fora do escopo por enquanto: moderação/denúncia de imagens.

## Decorações (categoria da loja) e chão do cenário
- Migração: supabase/migrations/20261208000000_decoracoes.sql (rodar depois da 20261207). Cria o tipo `decor` na loja (11 itens, 15 a 50 mimos, permanentes), decor_specs (medidas), decorations (posições) e a função save_decor.
- O cenário ganhou um CHÃO: faixa 300x100 emendada logo abaixo da árvore (src/events/natal-2026/decor.tsx, componente SceneFloor; montagem em src/components/Scenery.tsx). Árvore, enfeites, presentes, brilho e envelopes ficam todos em cima, então decoração nunca encosta neles. O chão só aparece quando há decoração (ou o dono comprou alguma), e fica FORA da parte que gira: aparece dos dois lados.
- O dono ESCOLHE a posição: toca na decoração e arrasta (src/components/DecorEditor.tsx), com setas para ajuste fino. Posição = pés do item (x 0..300, y 0..100). Regras iguais no cliente (canPlace) e no banco (save_decor): dentro do chão (2 de margem), sem sobreposição (caixa de cada item + 2 de folga), no máximo 10 itens, 1 de cada item, só itens comprados, só enquanto o evento está no ar.
- Se mudar medidas de um item: atualize decor.tsx E a tabela decor_specs.
- Editor abre pelo botão "Decorar o cenário" na tela inicial, tocando no chão, ou por /?decorar=1 (link "posicionar" em Meus itens).
- Fora do escopo: decoração no cartão de compartilhar/imagem OG.

## Ajustes pós-decorações (migração 20261209000000_ajustes_decoracoes_presentes.sql)
- Bloquear/desbloquear: Envelope e Presente Misterioso voltam a poder ser enviados. A causa era a referência repetida no extrato de mimos (ledger unique user_id+reason+ref): agora cada envio tem a sua referência (id do envelope / carimbo de hora no presente).
- Presente Misterioso: cor da caixa escolhida pelo remetente (8 cores, coluna gifts.color; send_gift(uuid, text, text); memory_gifts devolve a cor). Sem cor = cor do cenário.
- Decorações: edição livre até events.ends_at (01/01); depois disso save_decor recusa. Em 01/01 settle_decor() tira do inventário as decorações que estavam no cenário (uma vez por evento; chamada no fetchInventory). O cenário continua nas memórias.
- Exclusivas (tier exclusivo, não vendidas): Papai Noel, Rena, Trenó. Todas as 11 decorações entram na roleta (roulette_prizes) e no Presente Misterioso (gift_rewards).
- Conquistas: Cenário Decorado (1 colocada, 10 mimos), Colecionador de Natal (5 diferentes, 25 mimos + Trenó), Cenário Completo (10 num cenário, 40 mimos + Papai Noel), Vila do Papai Noel (secreta: Papai Noel + Rena + Trenó juntos, 100 mimos).
- Loja e Meus itens: categorias em seções que expandem e recolhem (começam recolhidas).
- Página de eventos: "Em breve" mostra só dia e mês (sem ano).

## Ajustes de dezembro (migração 20261210000000_envelopes_visiveis_presente_posicao_mimemora_x.sql)
- Envelope visível para todos: a policy segue a regra dos presentes (quem vê a árvore vê o envelope fechado com o @). Imagem/legenda continuam só via open_envelope/read_envelope. Visitante sem login toca e vê só a janelinha de informação.
- Presente Misterioso com posição escolhida: gifts.slot (0 a 4, índice de BOX_X em Tree.tsx), 2º passo no GiftSheets (prop boxSlots da Tree). send_gift(uuid, text, text, int). Navegação das caixas ordenada da esquerda p/ direita (orderBoxes).
- Selo do @ do Brilho Mágico e etiqueta "✦ brilhos mágicos": agora embaixo, centralizados (GLOW_TAG_Y em Tree.tsx), iguais na árvore e nas memórias.
- Imagens de compartilhamento (link/post/story) refeitas na identidade atual (ShareCard.tsx) e com a cena completa; fontes embutidas por lib/svgImage.ts. Chave v2 em App.tsx reenvia o cartão de cada pessoa uma vez, quando ela abre o site.
- Botão "Baixar imagem da árvore" (TreeImage.tsx) em Home, PublicTree e Memórias: PNG da face visível com tudo (enfeites, presentes, envelopes, brilho, decorações).
- @mimemora: coração automático (mimemora_heart): nº 7 frente, depois nº 7 verso, depois nº 8 frente... Trigger em participations + mimemora_heart_backfill() para as existentes. Exige a conta com username exatamente 'mimemora'.
- Loja: pop-up discreto (XFollowGift.tsx) para seguir @mimemoraapp no X, com adiamento de 7/21/60 dias e linha fixa para voltar. Resgate = toque (não há como confirmar o seguir sem API paga do X). RPC claim_x_follow() entrega decor:almofada (exclusiva, permanente, não "gasta" em settle_decor).

## Luzes e topos novos + compartilhar aberturas + cabeçalho da imagem
- Luzes (LIGHTS em Tree.tsx ganhou `shape`): vagalumes (flutuam), velinhas (chama tremula), estrelinhas, corações. Topos: gorro, cometa, passarinho-correio (cardeal com envelope no bico). Itens fora da tabela `items` são gratuitos: NÃO precisa de migração. CSS novo: .flick, .drift, .tail.
- RevealShare.tsx: botão "Compartilhar" (imagem 1080x1350) nas janelas de Enfeite, Envelope e Presente Misterioso. Só aparece para o dono (props `owner`/`ownerName`). Usa compartilhamento nativo com arquivo; sem suporte, baixa o PNG.
- TreeImage.tsx: a imagem baixada ganhou cabeçalho com logo + "Natal ANO · @dono" (prop `year` opcional; padrão evYear()).

## Cenários novos (gratuitos) + cadeados por último
- Cenários: vila (Vila iluminada), espaco (Natal no espaço), lanternas (Noite das lanternas). Cada um tem 4 partes: SCENES + decor() + SceneGround em scenes.tsx, e FLOORS em decor.tsx (chão das decorações; senão o chão do editor cai sem tema). Sem migração: itens fora da tabela `items` são gratuitos.
- CreateTree.tsx: em cada grupo (modelo, luzes, topo, cenário) os itens com cadeado ficam por último (lockedLast).

## Anúncios
- Só Google AdSense (script no index.html + public/ads.txt). Adsterra removida (AdSlot.tsx apagado).
