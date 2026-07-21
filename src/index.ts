import tls from "node:tls";

// Trust both Node's public roots and Windows-managed roots (for example,
// antivirus/corporate TLS inspection certificates) without disabling TLS checks.
tls.setDefaultCACertificates([
  ...tls.getCACertificates("bundled"),
  ...tls.getCACertificates("system")
]);

const { bot } = await import("./bot.js");

console.log("Racer's Edge Telegram stylist is starting…");
await bot.start({ allowed_updates: ["message", "callback_query"] });
