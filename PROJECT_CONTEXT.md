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
