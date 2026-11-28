# Notificações (Web Push) — como ligar

## 1. Instalar a dependência
```
npm install
```
(o `package.json` ganhou `web-push`; isso atualiza o `package-lock.json`)

## 2. Gerar as chaves VAPID (uma vez)
```
npx web-push generate-vapid-keys
```
A chave **pública** vai para o site e para a função; a **privada** nunca sai da Vercel.

## 3. Variáveis de ambiente na Vercel (Settings → Environment Variables) e depois Redeploy
| Nome | Valor |
|---|---|
| `VITE_VAPID_PUBLIC_KEY` | chave pública gerada |
| `VAPID_PRIVATE_KEY` | chave privada gerada |
| `VAPID_SUBJECT` | `mailto:mimemora.contato@gmail.com` |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API → service_role (**segredo**, nunca com prefixo VITE_) |
| `PUSH_SECRET` | uma senha longa inventada por você |
| `CRON_SECRET` | outra senha longa inventada por você (a Vercel a envia nos agendamentos) |

Para testar em `npm run dev`, coloque `VITE_VAPID_PUBLIC_KEY` também no `.env.local`.

## 3b. Ligar os avisos do banco
No Supabase → SQL Editor, rode `supabase/migrations/20261130000000_notificacoes_push.sql` e, em seguida, com os seus valores:
```sql
insert into public.push_config (id, url, secret)
values (1, 'https://SEU-SITE.vercel.app/api/push', 'O-MESMO-PUSH_SECRET')
on conflict (id) do update set url = excluded.url, secret = excluded.secret;
```
Se `create extension pg_net` reclamar, ative em Database → Extensions → `pg_net`.

## 4. Quando cada aviso sai
- Seguidor, enfeite, presente e brilho: na hora (gatilhos no banco → `/api/push`).
- Natal chegou: `/api/cron?job=natal`, todo dia 11:00 UTC (~08:00 em Brasília, janela de até 1 h). Só envia no dia em que `events.opens_at` passou.
- Roleta liberada: `/api/cron?job=roulette`, todo dia 13:00 UTC (~10:00 em Brasília). Só para quem já girou alguma vez e ainda não girou hoje.
- Plano Hobby da Vercel: no máximo 2 crons, 1 execução por dia cada, horário aproximado dentro da hora. Por isso não é à meia-noite exata.

## 5. Testar
1. Abra o site, entre na conta, Perfil → "ligar avisos" → permitir → "testar aqui".
2. Com outra conta, siga a primeira (ou deixe um enfeite). O aviso deve chegar em segundos.
3. Cron manual: `curl -H "Authorization: Bearer SEU_CRON_SECRET" "https://SEU-SITE.vercel.app/api/cron?job=roulette"`

## iPhone/iPad
Só recebe avisos com o site adicionado à Tela de Início (Compartilhar → Adicionar à Tela de Início), iOS 16.4 ou mais novo. O cartão do perfil já explica isso.
