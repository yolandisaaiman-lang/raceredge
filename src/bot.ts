import { Bot, InlineKeyboard, InputFile, Keyboard } from "grammy";
import OpenAI from "openai";
import { config } from "./config.js";
import { catalog, productForStyle } from "./catalog.js";
import { deleteUserData, getSession, saveLead, saveSession } from "./db.js";
import { safePreviewError, virtualFit, virtualSunglassesFit } from "./image.js";
import { CatalogRag } from "./rag.js";
import { salesReply } from "./sales.js";
import { sunglassesCatalog, sunglassesForStyle } from "./sunglasses.js";
import type { DemoMode, Session, SunglassesStyle, WheelStyle } from "./types.js";

const openai = new OpenAI({ apiKey: config.OPENAI_API_KEY });
const rag = new CatalogRag(openai);
export const bot = new Bot(config.TELEGRAM_BOT_TOKEN);

const pathKeyboard = new InlineKeyboard()
  .text("Vehicle mags", "path:vehicle")
  .text("Sunglasses", "path:sunglasses");

const consentKeyboard = new InlineKeyboard()
  .text("Continue", "consent:yes")
  .text("Not now", "consent:no");

const wheelStylesKeyboard = new InlineKeyboard()
  .text("Street Sport", "style:street")
  .text("Bronze Performance", "style:bronze")
  .row()
  .text("Chrome Statement", "style:chrome")
  .text("Heritage Tough", "style:heritage");

const sunglassesKeyboard = new InlineKeyboard()
  .text("Light Rimless", "glasses:rimless")
  .text("Classic Retro", "glasses:classic")
  .row()
  .text("Aviator", "glasses:aviator")
  .text("Wrap Sport", "glasses:wrap");

const wheelResultKeyboard = new InlineKeyboard()
  .text("Check fitment and price", "lead:start")
  .row()
  .text("Try another mag style", "style:again")
  .text("Visit the shop", "visit");

const sunglassesResultKeyboard = new InlineKeyboard()
  .text("Save optical demo lead", "lead:start")
  .row()
  .text("Try another sunglass style", "glasses:again");

const money = (value: number) =>
  new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", maximumFractionDigits: 0 }).format(value);

const wheelStyleList = () => catalog.map((product, index) =>
  `${index + 1}. <b>${product.styleLabel}</b> - ${product.finish}\n${product.name}\nCatalogue snapshot: ${money(product.priceZar)} - <a href="${product.url}">view product</a>`
).join("\n\n");

const sunglassesStyleList = () => sunglassesCatalog.map((product, index) =>
  `${index + 1}. <b>${product.styleLabel}</b> - ${product.name}\n${product.frameStyle}, ${product.frameColor}, ${product.lensColor}\nCatalogue snapshot: ${money(product.priceZar)} - <a href="${product.url}">view product</a>`
).join("\n\n");

const freshSession = (ctx: { from?: { id: number; first_name?: string; username?: string }; chat?: { id: number } }): Session => ({
  telegramId: ctx.from!.id,
  chatId: ctx.chat!.id,
  step: "choose_path",
  firstName: ctx.from!.first_name,
  username: ctx.from!.username,
  marketingConsent: false
});

const telegramFileUrl = async (fileId: string, ctx: { api: { getFile: (fileId: string) => Promise<{ file_path?: string }> } }) => {
  const file = await ctx.api.getFile(fileId);
  if (!file.file_path) throw new Error("Telegram did not return the photo path");
  return `https://api.telegram.org/file/bot${config.TELEGRAM_BOT_TOKEN}/${file.file_path}`;
};

const selectedProductLabel = (session: Session) => {
  if (session.mode === "sunglasses") {
    const product = sunglassesCatalog.find((item) => item.id === session.productId);
    return product ? `${product.name} (${product.styleLabel})` : session.style ?? "-";
  }
  const product = catalog.find((item) => item.id === session.productId);
  return product ? `${product.name} (${product.styleLabel})` : session.style ?? "-";
};

bot.command("start", async (ctx) => {
  if (!ctx.from || !ctx.chat) return;
  const session = freshSession(ctx);
  saveSession(session);
  await ctx.reply(
    `Hey ${ctx.from.first_name ?? "there"}, I am Edge.\n\nWhat would you like to preview today?\n\nYour uploaded photo is processed by AI to create the preview. Your Telegram details and choices are stored for this enquiry. Marketing is a separate opt-in. You can use /delete anytime.`,
    { reply_markup: pathKeyboard }
  );
});

bot.command("privacy", (ctx) => ctx.reply(
  "Your uploaded car or face photo is processed to create a virtual preview. The bot stores your Telegram ID, enquiry choices and, only if supplied, phone number. Marketing requires a separate yes. Use /delete to remove your stored bot session and lead record."
));

bot.command("delete", async (ctx) => {
  if (!ctx.from) return;
  deleteUserData(ctx.from.id);
  await ctx.reply("Your stored bot data has been deleted.");
});

bot.command("catalog", (ctx) => ctx.reply(
  `<b>Vehicle mags</b>\n\n${wheelStyleList()}\n\n<b>Sunglasses</b>\n\n${sunglassesStyleList()}`,
  { parse_mode: "HTML", link_preview_options: { is_disabled: true }, reply_markup: pathKeyboard }
));

bot.command("sunglasses", (ctx) => ctx.reply(
  sunglassesStyleList(),
  { parse_mode: "HTML", link_preview_options: { is_disabled: true }, reply_markup: sunglassesKeyboard }
));

bot.callbackQuery(/^path:(vehicle|sunglasses)$/, async (ctx) => {
  const mode = ctx.match![1] as DemoMode;
  const session = getSession(ctx.from.id) ?? freshSession(ctx);
  session.mode = mode;
  session.step = "consent";
  session.photoFileId = undefined;
  session.vehicle = undefined;
  session.style = undefined;
  session.productId = undefined;
  saveSession(session);
  await ctx.answerCallbackQuery();

  if (mode === "vehicle") {
    await ctx.reply(
      "Vehicle mags demo: upload a clear side or front 3/4 photo of the car and I will preview four catalogue-inspired mag styles. Continue?",
      { reply_markup: consentKeyboard }
    );
    return;
  }

  await ctx.reply(
    "Sunglasses demo: upload a clear front-facing face photo and I will preview selected sunglass frames for an optometry-style demo. Continue?",
    { reply_markup: consentKeyboard }
  );
});

bot.callbackQuery("consent:yes", async (ctx) => {
  const session = getSession(ctx.from.id) ?? freshSession(ctx);
  await ctx.answerCallbackQuery();

  if (session.mode === "sunglasses") {
    session.step = "face_photo";
    saveSession(session);
    await ctx.reply("Perfect. Send a clear front-facing face photo. Good lighting and no existing sunglasses works best.");
    return;
  }

  session.mode = "vehicle";
  session.step = "car_photo";
  saveSession(session);
  await ctx.reply("Perfect. Send a clear photo showing the whole car and both visible wheels. A side or front 3/4 angle works best.");
});

bot.callbackQuery("consent:no", async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.reply("No problem. You can browse the demo options with /catalog.", { reply_markup: pathKeyboard });
});

bot.on("message:photo", async (ctx) => {
  const session = getSession(ctx.from.id);
  if (!session) return ctx.reply("Start with /start so I can guide the preview.");

  if (session.step === "car_photo") {
    session.photoFileId = ctx.message.photo.at(-1)!.file_id;
    session.step = "vehicle";
    saveSession(session);
    await ctx.reply("Nice shot. What is the car's year, make and model? Example: 2018 VW Polo Vivo.");
    return;
  }

  if (session.step === "face_photo") {
    session.photoFileId = ctx.message.photo.at(-1)!.file_id;
    session.step = "sunglasses_style";
    saveSession(session);
    await ctx.reply(
      `Choose a sunglass style for the try-on:\n\n${sunglassesStyleList()}\n\nCatalogue prices are snapshots; stock, fit and prescription suitability must be confirmed by the optometrist.`,
      { parse_mode: "HTML", link_preview_options: { is_disabled: true }, reply_markup: sunglassesKeyboard }
    );
    return;
  }

  await ctx.reply("Use /start and choose either Vehicle mags or Sunglasses before uploading a photo.");
});

bot.callbackQuery(/^style:(street|bronze|chrome|heritage)$/, async (ctx) => {
  const session = getSession(ctx.from.id);
  await ctx.answerCallbackQuery();
  if (!session?.photoFileId || !session.vehicle) return ctx.reply("Please use /start, choose Vehicle mags, and send your car photo first.");

  const style = ctx.match![1] as WheelStyle;
  const product = productForStyle(style);
  session.mode = "vehicle";
  session.style = style;
  session.productId = product.id;
  session.step = "rendering";
  saveSession(session);

  await ctx.reply(`Great choice: ${product.styleLabel}. I am fitting the ${product.finish} look to your photo now. This normally takes up to two minutes.`);
  await ctx.replyWithChatAction("upload_photo");

  try {
    const carUrl = await telegramFileUrl(session.photoFileId, ctx);
    const image = await virtualFit(openai, carUrl, product, session.vehicle);
    session.step = "result";
    saveSession(session);
    await ctx.replyWithPhoto(new InputFile(image, "vehicle-mag-preview.jpg"), {
      caption: `${product.styleLabel} on your ${session.vehicle}\n\n${product.name}\nRecently listed around ${money(product.priceZar)}. Preview is visual only. PCD, clearance, stock and current price must be checked by the shop.`,
      reply_markup: wheelResultKeyboard
    });
  } catch (error) {
    const value = error as { status?: number; code?: string; type?: string; request_id?: string; message?: string };
    console.error("Wheel preview failed", { status: value?.status, code: value?.code, type: value?.type, requestId: value?.request_id, message: value?.message });
    session.step = "wheel_style";
    saveSession(session);
    await ctx.reply(`${safePreviewError(error)}\n\nSelected wheel: ${product.url}`, { reply_markup: wheelStylesKeyboard });
  }
});

bot.callbackQuery(/^glasses:(rimless|classic|aviator|wrap)$/, async (ctx) => {
  const session = getSession(ctx.from.id);
  await ctx.answerCallbackQuery();
  if (!session?.photoFileId) return ctx.reply("Please use /start, choose Sunglasses, and send a clear face photo first.");

  const style = ctx.match![1] as SunglassesStyle;
  const product = sunglassesForStyle(style);
  session.mode = "sunglasses";
  session.style = style;
  session.productId = product.id;
  session.step = "rendering";
  saveSession(session);

  await ctx.reply(`Great choice: ${product.styleLabel}. I am placing ${product.name} on your face photo now. This normally takes up to two minutes.`);
  await ctx.replyWithChatAction("upload_photo");

  try {
    const faceUrl = await telegramFileUrl(session.photoFileId, ctx);
    const image = await virtualSunglassesFit(openai, faceUrl, product);
    session.step = "result";
    saveSession(session);
    await ctx.replyWithPhoto(new InputFile(image, "sunglasses-try-on-preview.jpg"), {
      caption: `${product.name} ${product.styleLabel}\n\n${product.frameStyle}, ${product.frameColor}, ${product.lensColor}\nRecently listed around ${money(product.priceZar)}. Preview is visual only. Frame fit, stock, lenses and prescription suitability must be confirmed by the optometrist.`,
      reply_markup: sunglassesResultKeyboard
    });
  } catch (error) {
    const value = error as { status?: number; code?: string; type?: string; request_id?: string; message?: string };
    console.error("Sunglasses preview failed", { status: value?.status, code: value?.code, type: value?.type, requestId: value?.request_id, message: value?.message });
    session.step = "sunglasses_style";
    saveSession(session);
    await ctx.reply(`${safePreviewError(error)}\n\nSelected sunglasses: ${product.url}`, { reply_markup: sunglassesKeyboard });
  }
});

bot.callbackQuery("style:again", async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.reply("Choose your next mag style:", { reply_markup: wheelStylesKeyboard });
});

bot.callbackQuery("glasses:again", async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.reply("Choose your next sunglass style:", { reply_markup: sunglassesKeyboard });
});

bot.callbackQuery("visit", async (ctx) => {
  await ctx.answerCallbackQuery();
  await ctx.reply(`Find Racer's Edge at:\n${config.SHOP_ADDRESS}\nPhone: ${config.SHOP_PHONE}\nhttps://wa.me/${config.SHOP_WHATSAPP}`);
});

bot.callbackQuery("lead:start", async (ctx) => {
  const session = getSession(ctx.from.id);
  await ctx.answerCallbackQuery();
  if (!session) return;
  session.step = "contact";
  saveSession(session);
  const keyboard = new Keyboard().requestContact("Share my number").text("Skip phone").resized().oneTime();
  const prompt = session.mode === "sunglasses"
    ? "Share your number and the optometry team can follow up on frame availability, fit and lens options. Or choose Skip phone."
    : "Share your number and the team can confirm PCD, clearance, stock and today's price. Or choose Skip phone.";
  await ctx.reply(prompt, { reply_markup: keyboard });
});

bot.on("message:contact", async (ctx) => {
  const session = getSession(ctx.from.id);
  if (!session || session.step !== "contact") return;
  if (ctx.message.contact.user_id && ctx.message.contact.user_id !== ctx.from.id) return ctx.reply("Please share your own contact only.");

  session.phone = ctx.message.contact.phone_number;
  session.step = "complete";
  saveSession(session);
  saveLead(session);

  await ctx.reply("Saved for this enquiry. May the team also send you occasional offers?", {
    reply_markup: new InlineKeyboard().text("Yes, send offers", "marketing:yes").text("No thanks", "marketing:no")
  });

  if (config.LEAD_NOTIFICATION_CHAT_ID) {
    await bot.api.sendMessage(config.LEAD_NOTIFICATION_CHAT_ID,
      `New ${session.mode ?? "demo"} lead\nName: ${session.firstName ?? "-"}\nPhone: ${session.phone}\nVehicle: ${session.vehicle ?? "-"}\nProduct: ${selectedProductLabel(session)}`);
  }
});

bot.hears("Skip phone", async (ctx) => {
  if (!ctx.from) return;
  const session = getSession(ctx.from.id);
  if (session) {
    session.step = "complete";
    saveSession(session);
    saveLead(session);
  }
  await ctx.reply("No problem. Your demo choice is saved without a phone number.", { reply_markup: { remove_keyboard: true } });
});

bot.callbackQuery(/^marketing:(yes|no)$/, async (ctx) => {
  const session = getSession(ctx.from.id);
  await ctx.answerCallbackQuery();
  if (!session) return;
  session.marketingConsent = ctx.match![1] === "yes";
  saveSession(session);
  saveLead(session);
  await ctx.reply(session.marketingConsent ? "You are on the offers list. You can opt out anytime with /delete." : "No marketing. Your details stay linked only to this enquiry.");
});

bot.on("message:text", async (ctx) => {
  const session = getSession(ctx.from.id);
  if (session?.step === "vehicle") {
    session.mode = "vehicle";
    session.vehicle = ctx.message.text.trim().slice(0, 100);
    session.step = "wheel_style";
    saveSession(session);
    await ctx.reply(
      `Here are four looks grounded in the current 13/14-inch Racer's Edge catalogue:\n\n${wheelStyleList()}\n\nPrices are snapshots; fitment, stock and current price need confirmation. Which personality suits your ${session.vehicle}?`,
      { parse_mode: "HTML", link_preview_options: { is_disabled: true }, reply_markup: wheelStylesKeyboard }
    );
    return;
  }

  if (session?.mode === "sunglasses" && ["sunglasses_style", "result", "complete"].includes(session.step)) {
    await ctx.reply(
      `For the optometry demo, choose one of these sunglass styles:\n\n${sunglassesStyleList()}`,
      { parse_mode: "HTML", link_preview_options: { is_disabled: true }, reply_markup: sunglassesKeyboard }
    );
    return;
  }

  if (!session || !["wheel_style", "result", "complete"].includes(session.step)) return;

  try {
    await ctx.replyWithChatAction("typing");
    const products = await rag.search(`${session.vehicle ?? "vehicle"} ${session.style ?? ""} ${ctx.message.text}`);
    await ctx.reply(await salesReply(openai, ctx.message.text, session.vehicle, products), { link_preview_options: { is_disabled: true } });
  } catch {
    await ctx.reply(`I can help compare finishes, but I cannot confirm mechanical fitment remotely. Call ${config.SHOP_PHONE} or use the buttons to request a check.`);
  }
});

bot.catch((error) => console.error("Bot update failed", error.error instanceof Error ? error.error.message : "Unknown error"));
