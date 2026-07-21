import { Bot, InlineKeyboard, InputFile, Keyboard } from "grammy";
import OpenAI from "openai";
import { config } from "./config.js";
import { catalog, productForStyle } from "./catalog.js";
import { deleteUserData, getSession, saveLead, saveSession } from "./db.js";
import { safePreviewError, virtualFit } from "./image.js";
import { CatalogRag } from "./rag.js";
import { salesReply } from "./sales.js";
import type { Session, WheelStyle } from "./types.js";

const openai = new OpenAI({ apiKey: config.OPENAI_API_KEY });
const rag = new CatalogRag(openai);
export const bot = new Bot(config.TELEGRAM_BOT_TOKEN);

const consentKeyboard = new InlineKeyboard()
  .text("✅ Continue", "consent:yes").text("Not now", "consent:no");
const stylesKeyboard = new InlineKeyboard()
  .text("⚫ Street Sport", "style:street").text("🟤 Bronze Performance", "style:bronze").row()
  .text("✨ Chrome Statement", "style:chrome").text("🛞 Heritage Tough", "style:heritage");
const resultKeyboard = new InlineKeyboard()
  .text("📞 Check fitment & price", "lead:start").row()
  .text("🔄 Try another style", "style:again").text("📍 Visit the shop", "visit");

const money = (value: number) => new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", maximumFractionDigits: 0 }).format(value);
const styleList = () => catalog.map((p, i) =>
  `${i + 1}. <b>${p.styleLabel}</b> — ${p.finish}\n${p.name}\nCatalogue snapshot: ${money(p.priceZar)} · <a href="${p.url}">view product</a>`
).join("\n\n");

const freshSession = (ctx: any): Session => ({
  telegramId: ctx.from.id, chatId: ctx.chat.id, step: "consent",
  firstName: ctx.from.first_name, username: ctx.from.username, marketingConsent: false
});

bot.command("start", async (ctx) => {
  if (!ctx.from) return;
  const session = freshSession(ctx); saveSession(session);
  await ctx.reply(
    `Hey ${ctx.from.first_name ?? "there"} 👋 I’m <b>Edge</b>, your Racer’s Edge wheel stylist.\n\nUpload a clear side or 3/4 photo of your car and I’ll preview four catalogue-inspired wheel looks. I’ll also help check likely fitment before handing you to the Durban team.\n\nYour photo is processed by AI to create the preview. Your Telegram details and choices are stored by Racer’s Edge for this enquiry. Marketing is a separate opt-in. You can use /delete anytime.`,
    { parse_mode: "HTML", reply_markup: consentKeyboard }
  );
});

bot.command("privacy", (ctx) => ctx.reply(
  "Your uploaded photo is processed to create the virtual preview. The MVP stores your Telegram ID, enquiry choices and—only if supplied—phone number. Marketing requires a separate yes. Use /delete to remove your stored bot session and lead record."
));
bot.command("delete", async (ctx) => { if (!ctx.from) return; deleteUserData(ctx.from.id); await ctx.reply("Your stored Racer’s Edge bot data has been deleted."); });
bot.command("catalog", (ctx) => ctx.reply(styleList(), { parse_mode: "HTML", link_preview_options: { is_disabled: true }, reply_markup: stylesKeyboard }));

bot.callbackQuery("consent:yes", async (ctx) => {
  const session = getSession(ctx.from.id) ?? freshSession(ctx);
  session.step = "photo"; saveSession(session); await ctx.answerCallbackQuery();
  await ctx.editMessageReplyMarkup({ reply_markup: undefined });
  await ctx.reply("Perfect. Send a clear photo showing the whole car and both visible wheels. A side or front 3/4 angle works best 📸");
});
bot.callbackQuery("consent:no", async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.reply("No problem. You can browse the four catalogue styles with /catalog without uploading a photo.");
});

bot.on("message:photo", async (ctx) => {
  const session = getSession(ctx.from.id);
  if (!session || session.step !== "photo") return ctx.reply("Start with /start so I can guide your wheel preview.");
  session.photoFileId = ctx.message.photo.at(-1)!.file_id; session.step = "vehicle"; saveSession(session);
  await ctx.reply("Nice shot. What is the car’s <b>year, make and model</b>? Example: <i>2018 VW Polo Vivo</i>.", { parse_mode: "HTML" });
});

bot.callbackQuery(/^style:(street|bronze|chrome|heritage)$/, async (ctx) => {
  const session = getSession(ctx.from.id); await ctx.answerCallbackQuery();
  if (!session?.photoFileId || !session.vehicle) return ctx.reply("Please use /start and send your car photo first.");
  const style = ctx.match![1] as WheelStyle; const product = productForStyle(style);
  session.style = style; session.productId = product.id; session.step = "rendering"; saveSession(session);
  await ctx.reply(`Great choice — ${product.styleLabel}. I’m fitting the ${product.finish} look to your photo now. This normally takes up to two minutes…`);
  await ctx.replyWithChatAction("upload_photo");
  try {
    const file = await ctx.api.getFile(session.photoFileId);
    if (!file.file_path) throw new Error("Telegram did not return the photo path");
    const carUrl = `https://api.telegram.org/file/bot${config.TELEGRAM_BOT_TOKEN}/${file.file_path}`;
    const image = await virtualFit(openai, carUrl, product, session.vehicle);
    session.step = "result"; saveSession(session);
    await ctx.replyWithPhoto(new InputFile(image, "racers-edge-preview.jpg"), {
      caption: `🔥 ${product.styleLabel} on your ${session.vehicle}\n\n${product.name}\nRecently listed around ${money(product.priceZar)}. Preview is visual only—PCD, clearance, stock and current price must be checked by the shop.`,
      reply_markup: resultKeyboard
    });
  } catch (error) {
    const value = error as { status?: number; code?: string; type?: string; request_id?: string; message?: string };
    console.error("Virtual fit failed", { status: value?.status, code: value?.code, type: value?.type, requestId: value?.request_id, message: value?.message });
    session.step = "style"; saveSession(session);
    await ctx.reply(`${safePreviewError(error)}\n\nSelected wheel: ${product.url}`, { reply_markup: stylesKeyboard });
  }
});

bot.callbackQuery("style:again", async (ctx) => { await ctx.answerCallbackQuery(); await ctx.reply("Choose your next look:", { reply_markup: stylesKeyboard }); });
bot.callbackQuery("visit", async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.reply(`Find Racer’s Edge at:\n${config.SHOP_ADDRESS}\nPhone: ${config.SHOP_PHONE}\nhttps://wa.me/${config.SHOP_WHATSAPP}`);
});
bot.callbackQuery("lead:start", async (ctx) => {
  const session = getSession(ctx.from.id); await ctx.answerCallbackQuery();
  if (!session) return;
  session.step = "contact"; saveSession(session);
  const keyboard = new Keyboard().requestContact("📱 Share my number").text("Skip phone").resized().oneTime();
  await ctx.reply("Share your number and the team can confirm PCD, clearance, stock and today’s price. Or choose “Skip phone” and contact the shop yourself.", { reply_markup: keyboard });
});

bot.on("message:contact", async (ctx) => {
  const session = getSession(ctx.from.id); if (!session || session.step !== "contact") return;
  if (ctx.message.contact.user_id && ctx.message.contact.user_id !== ctx.from.id) return ctx.reply("Please share your own contact only.");
  session.phone = ctx.message.contact.phone_number; session.step = "complete"; saveSession(session); saveLead(session);
  await ctx.reply("Saved for this fitment enquiry. May Racer’s Edge also send you occasional wheel offers?", {
    reply_markup: new InlineKeyboard().text("Yes, send offers", "marketing:yes").text("No thanks", "marketing:no")
  });
  if (config.LEAD_NOTIFICATION_CHAT_ID) await bot.api.sendMessage(config.LEAD_NOTIFICATION_CHAT_ID,
    `New wheel lead\nName: ${session.firstName ?? "-"}\nPhone: ${session.phone}\nVehicle: ${session.vehicle ?? "-"}\nStyle: ${session.style ?? "-"}`);
});

bot.hears("Skip phone", async (ctx) => {
  if (!ctx.from) return;
  const session = getSession(ctx.from.id); if (session) { session.step = "complete"; saveSession(session); saveLead(session); }
  await ctx.reply(`No problem. WhatsApp the team when ready: https://wa.me/${config.SHOP_WHATSAPP}`, { reply_markup: { remove_keyboard: true } });
});
bot.callbackQuery(/^marketing:(yes|no)$/, async (ctx) => {
  const session = getSession(ctx.from.id); await ctx.answerCallbackQuery(); if (!session) return;
  session.marketingConsent = ctx.match![1] === "yes"; saveSession(session); saveLead(session);
  await ctx.reply(session.marketingConsent ? "You’re on the offers list ✅ You can opt out anytime with /delete." : "No marketing—your details stay linked only to this enquiry.");
});

bot.on("message:text", async (ctx) => {
  const session = getSession(ctx.from.id);
  if (session?.step === "vehicle") {
    session.vehicle = ctx.message.text.trim().slice(0, 100); session.step = "style"; saveSession(session);
    await ctx.reply(`Here are four looks grounded in the current 13/14-inch Racer’s Edge catalogue:\n\n${styleList()}\n\nPrices are snapshots; fitment, stock and current price need confirmation. Which personality suits your ${session.vehicle}?`,
      { parse_mode: "HTML", link_preview_options: { is_disabled: true }, reply_markup: stylesKeyboard });
    return;
  }
  if (!session || !["style", "result", "complete"].includes(session.step)) return;
  try {
    await ctx.replyWithChatAction("typing");
    const products = await rag.search(`${session.vehicle ?? "vehicle"} ${session.style ?? ""} ${ctx.message.text}`);
    await ctx.reply(await salesReply(openai, ctx.message.text, session.vehicle, products), { link_preview_options: { is_disabled: true } });
  } catch {
    await ctx.reply(`I can help compare finishes, but I can’t confirm mechanical fitment remotely. Call ${config.SHOP_PHONE} or use the buttons to request a check.`);
  }
});

bot.catch((error) => console.error("Bot update failed", error.error instanceof Error ? error.error.message : "Unknown error"));
