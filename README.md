# Racer's Edge Telegram Wheel Stylist

An MVP Telegram sales assistant that lets a customer upload a car photo, choose one of four catalogue-grounded 14-inch wheel styles, receive an AI virtual-fit preview, and request a fitment/price follow-up.

## What it does

- Runs a guided Telegram funnel with explicit photo/data consent.
- Shows four examples from the live Racer's Edge 13/14-inch catalogue.
- Uses an embeddings-based RAG layer to ground sales answers in product facts.
- Uses `gpt-image-2` with the customer's car and catalogue wheel as two references.
- Stores sessions and opted-in leads in local SQLite.
- Keeps enquiry consent separate from optional marketing consent.
- Never presents the generated picture as mechanical fitment proof.

## Conversation flow

```mermaid
flowchart TD
  A[Start and privacy notice] --> B{Continue?}
  B -- No --> C[Catalogue-only browsing]
  B -- Yes --> D[Upload clear car photo]
  D --> E[Year, make and model]
  E --> F[Four catalogue style examples]
  F --> G[Generate virtual wheel preview]
  G --> H{Customer action}
  H --> I[Try another style]
  H --> J[Ask grounded sales questions]
  H --> K[Request fitment and price check]
  K --> L[Optional phone share]
  L --> M[Separate marketing opt-in]
  H --> N[Shop visit or WhatsApp]
```

## Setup

1. Use Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Add your existing `TELEGRAM_BOT_TOKEN` and `OPENAI_API_KEY` to `.env.local`. Never paste them into chat or commit them.
5. Optionally set `LEAD_NOTIFICATION_CHAT_ID` to a private staff Telegram chat.
6. Run `npm run dev`.

BotFather is used to create/configure the bot and issue its token; the running application communicates with the Telegram Bot API using that token.

## Commands

- `/start` — begin the virtual-fit funnel
- `/catalog` — browse the four examples without uploading a photo
- `/privacy` — show the data summary
- `/delete` — delete the user's stored bot session and lead record

## RAG design

The initial corpus in `src/catalog.ts` contains four products verified from the Racer's Edge 13/14-inch page. At runtime, product descriptions are embedded with `text-embedding-3-small`. A customer's vehicle, preference and question are embedded and ranked by cosine similarity. Only the retrieved facts are passed to the sales model.

This is deliberately small and auditable. The next production step is a scheduled catalogue sync that reads product names, URLs, images, PCDs, prices and stock from an official store export/API. Web-page scraping alone should not become the stock system of record.

## Production checklist

- Confirm the shop's POPIA/privacy wording, photo-retention period and marketing opt-out process.
- Use a managed database and encrypted backups.
- Add staff authentication and a small lead dashboard/CRM export.
- Add per-user rate limits and a daily image-generation budget.
- Use webhooks behind HTTPS instead of long polling when deploying multiple instances.
- Replace price snapshots with an official inventory feed.
- Add a human handoff queue and record the staff outcome for lead-quality reporting.
- Verify the OpenAI organization is eligible for GPT Image access.

## Deploy on Railway

This repository includes a production `Dockerfile`. The bot uses Telegram long polling, so it needs one always-running service but no public web domain.

1. Push this project to a private GitHub repository. Confirm that `.env.local` is not included.
2. Create a project at [Railway](https://railway.com/) and add a service from the GitHub repository.
3. Railway will detect the root `Dockerfile` automatically.
4. In the Railway service **Variables** tab, add:

   - `TELEGRAM_BOT_TOKEN`
   - `OPENAI_API_KEY`
   - `DATABASE_PATH=/data/racers-edge.db`
   - `OPENAI_CHAT_MODEL=gpt-5-mini`
   - `OPENAI_IMAGE_MODEL=gpt-image-2`
   - `OPENAI_EMBEDDING_MODEL=text-embedding-3-small`
   - `SHOP_PHONE=0731537143`
   - `SHOP_WHATSAPP=27731537143`
   - `SHOP_ADDRESS=No 3 Dumbarton Road, Off Umgeni Road, Durban, South Africa, 4001`
   - optionally `LEAD_NOTIFICATION_CHAT_ID`

5. Attach a Railway Volume to the service with mount path `/data`. This preserves SQLite leads and sessions across restarts and deployments.
6. Keep the service at exactly one replica. Telegram long polling cannot use the same bot token from two running bot instances.
7. Deploy and confirm the log contains `Racer's Edge Telegram stylist is starting…`.
8. Stop the local bot with `Ctrl+C`, then test `/start` in Telegram.

Do not upload `.env.local` or paste secrets into source files. Railway variables are the production secret store.

## Important sales guardrails

The bot may recommend a visual direction, but must not guarantee PCD, offset, centre bore, brake/suspension clearance, tyre size, load rating, road legality, stock or final price. A Racer's Edge team member must confirm physical fitment.
