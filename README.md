# Racer's Edge Telegram Virtual Try-On Bot

An MVP Telegram assistant with two AI preview demos:

- Vehicle mag try-on for Racer's Edge wheel leads.
- Sunglasses try-on for optometrists to demo frames on a customer's face photo.

## What it does

- Runs a guided Telegram funnel with explicit photo/data consent.
- Shows four examples from the live Racer's Edge 13/14-inch catalogue.
- Shows four starter sunglasses examples sampled from Maui Jim South Africa men's sunglasses.
- Uses an embeddings-based RAG layer to ground wheel sales answers in product facts.
- Uses `gpt-image-2` with the customer's uploaded image and selected product as references where possible.
- Stores sessions and opted-in leads in local SQLite.
- Keeps enquiry consent separate from optional marketing consent.
- Never presents the generated picture as mechanical, optical, prescription, or clinical fitment proof.

## Conversation flow

```mermaid
flowchart TD
  A[Start and privacy notice] --> B{Choose demo}
  B --> C[Vehicle mags]
  B --> D[Sunglasses]
  C --> E[Upload car photo]
  E --> F[Year, make and model]
  F --> G[Choose mag style]
  G --> H[Generate vehicle preview]
  D --> I[Upload face photo]
  I --> J[Choose sunglass style]
  J --> K[Generate eyewear preview]
  H --> L[Lead capture or another style]
  K --> L
  L --> M[Optional phone share]
  M --> N[Separate marketing opt-in]
```

## Setup

1. Use Node.js 24 LTS or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local`.
4. Add your existing `TELEGRAM_BOT_TOKEN` and `OPENAI_API_KEY` to `.env.local`. Never paste them into chat or commit them.
5. Optionally set `LEAD_NOTIFICATION_CHAT_ID` to a private staff Telegram chat.
6. Run `npm run dev`.

BotFather is used to create/configure the bot and issue its token; the running application communicates with the Telegram Bot API using that token.

## Commands

- `/start` - choose Vehicle mags or Sunglasses.
- `/catalog` - browse both demo catalogues.
- `/sunglasses` - browse the sunglasses demo options.
- `/privacy` - show the data summary.
- `/delete` - delete the user's stored bot session and lead record.

## RAG design

The initial wheel corpus in `src/catalog.ts` contains four products verified from the Racer's Edge 13/14-inch page. The initial sunglasses corpus in `src/sunglasses.ts` contains four Maui Jim South Africa examples for optometry demos.

At runtime, wheel product descriptions are embedded with `text-embedding-3-small`; customer questions about wheels are ranked against those facts before the sales model replies. The sunglasses flow is currently a curated catalogue chooser with AI try-on generation and lead capture. A later version can add an eyewear-specific RAG assistant for optometry staff.

This is deliberately small and auditable. The next production step is a scheduled catalogue sync that reads product names, URLs, images, prices and stock from official store exports or APIs. Web-page scraping alone should not become the stock system of record.

## Production checklist

- Confirm POPIA/privacy wording, photo-retention period and marketing opt-out process.
- Confirm any Maui Jim or optometry practice usage rights before using branded frame previews in a public commercial demo.
- Use a managed database and encrypted backups.
- Add staff authentication and a small lead dashboard/CRM export.
- Add per-user rate limits and a daily image-generation budget.
- Use webhooks behind HTTPS instead of long polling when deploying multiple instances.
- Replace price snapshots with official inventory feeds for wheels and eyewear.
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
7. Deploy and confirm the log contains `Racer's Edge Telegram stylist is starting...`.
8. Stop the local bot with `Ctrl+C`, then test `/start` in Telegram.

Do not upload `.env.local` or paste secrets into source files. Railway variables are the production secret store.

## Important guardrails

The bot may recommend a visual direction, but must not guarantee PCD, offset, centre bore, brake/suspension clearance, tyre size, load rating, road legality, optical fit, prescription suitability, medical suitability, stock, or final price. A staff member must confirm the real-world fit and product availability.
