import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ path: ".env.local", quiet: true });
dotenv.config({ quiet: true });

const schema = z.object({
  TELEGRAM_BOT_TOKEN: z.string().min(20),
  OPENAI_API_KEY: z.string().min(20),
  OPENAI_CHAT_MODEL: z.string().default("gpt-5-mini"),
  OPENAI_IMAGE_MODEL: z.string().default("gpt-image-2"),
  OPENAI_EMBEDDING_MODEL: z.string().default("text-embedding-3-small"),
  DATABASE_PATH: z.string().default("./data/racers-edge.db"),
  SHOP_PHONE: z.string().default("0731537143"),
  SHOP_WHATSAPP: z.string().default("27731537143"),
  SHOP_ADDRESS: z.string().default("No 3 Dumbarton Road, Off Umgeni Road, Durban, South Africa, 4001"),
  LEAD_NOTIFICATION_CHAT_ID: z.string().optional()
});

export const config = schema.parse(process.env);
