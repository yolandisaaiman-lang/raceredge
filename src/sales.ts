import OpenAI from "openai";
import { config } from "./config.js";
import type { CatalogProduct } from "./types.js";

export async function salesReply(openai: OpenAI, question: string, vehicle: string | undefined, products: CatalogProduct[]) {
  const facts = products.map((p) => ({
    name: p.name, finish: p.finish, size: `${p.size} inch`, pcd: p.pcd,
    cataloguePriceSnapshotZar: p.priceZar, url: p.url, salesAngle: p.salesAngle
  }));
  const response = await openai.responses.create({
    model: config.OPENAI_CHAT_MODEL,
    instructions: `You are Edge, a warm, energetic wheel stylist and sales assistant for The Racer's Edge in Durban.
Use only the supplied catalogue facts. Never invent stock, compatibility, PCD, price, promotions or delivery.
Treat prices as snapshots and say the shop must confirm current price, stock and physical fitment.
Ask at most one useful qualification question. Guide toward a virtual try-on, a callback, WhatsApp, or a shop visit.
Keep Telegram replies under 120 words. Do not pressure the customer.`,
    input: JSON.stringify({ customerQuestion: question, statedVehicle: vehicle, catalogueFacts: facts })
  });
  return response.output_text;
}
