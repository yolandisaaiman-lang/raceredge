import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { config } from "./config.js";
import type { Session } from "./types.js";

mkdirSync(dirname(config.DATABASE_PATH), { recursive: true });
const db = new Database(config.DATABASE_PATH);
db.pragma("journal_mode = WAL");
db.exec(`
  CREATE TABLE IF NOT EXISTS sessions (
    telegram_id INTEGER PRIMARY KEY, chat_id INTEGER NOT NULL, step TEXT NOT NULL,
    mode TEXT, first_name TEXT, username TEXT, photo_file_id TEXT, vehicle TEXT, style TEXT,
    product_id TEXT, phone TEXT, marketing_consent INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS leads (
    id INTEGER PRIMARY KEY AUTOINCREMENT, telegram_id INTEGER NOT NULL UNIQUE,
    mode TEXT, first_name TEXT, username TEXT, phone TEXT, vehicle TEXT, style TEXT, product_id TEXT,
    marketing_consent INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

const ensureColumn = (table: string, column: string, definition: string) => {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  if (!columns.some((item) => item.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
};

ensureColumn("sessions", "mode", "TEXT");
ensureColumn("leads", "mode", "TEXT");

const rowToSession = (row: any): Session => ({
  telegramId: row.telegram_id, chatId: row.chat_id, step: row.step,
  mode: row.mode ?? undefined,
  firstName: row.first_name ?? undefined, username: row.username ?? undefined,
  photoFileId: row.photo_file_id ?? undefined, vehicle: row.vehicle ?? undefined,
  style: row.style ?? undefined, productId: row.product_id ?? undefined,
  phone: row.phone ?? undefined, marketingConsent: Boolean(row.marketing_consent)
});

export const getSession = (telegramId: number): Session | undefined => {
  const row = db.prepare("SELECT * FROM sessions WHERE telegram_id = ?").get(telegramId);
  return row ? rowToSession(row) : undefined;
};

export const saveSession = (s: Session) => db.prepare(`
  INSERT INTO sessions (telegram_id,chat_id,step,mode,first_name,username,photo_file_id,vehicle,style,product_id,phone,marketing_consent,updated_at)
  VALUES (@telegramId,@chatId,@step,@mode,@firstName,@username,@photoFileId,@vehicle,@style,@productId,@phone,@marketingConsent,CURRENT_TIMESTAMP)
  ON CONFLICT(telegram_id) DO UPDATE SET chat_id=excluded.chat_id,step=excluded.step,
  mode=excluded.mode,
  first_name=excluded.first_name,username=excluded.username,photo_file_id=excluded.photo_file_id,
  vehicle=excluded.vehicle,style=excluded.style,product_id=excluded.product_id,phone=excluded.phone,
  marketing_consent=excluded.marketing_consent,updated_at=CURRENT_TIMESTAMP
`).run({ telegramId:s.telegramId, chatId:s.chatId, step:s.step, firstName:s.firstName??null,
  mode:s.mode??null, username:s.username??null, photoFileId:s.photoFileId??null, vehicle:s.vehicle??null,
  style:s.style??null, productId:s.productId??null, phone:s.phone??null,
  marketingConsent:s.marketingConsent?1:0 });

export const saveLead = (s: Session) => db.prepare(`
  INSERT INTO leads (telegram_id,mode,first_name,username,phone,vehicle,style,product_id,marketing_consent)
  VALUES (@telegramId,@mode,@firstName,@username,@phone,@vehicle,@style,@productId,@marketingConsent)
  ON CONFLICT(telegram_id) DO UPDATE SET mode=excluded.mode,first_name=excluded.first_name,username=excluded.username,
  phone=excluded.phone,vehicle=excluded.vehicle,style=excluded.style,product_id=excluded.product_id,
  marketing_consent=excluded.marketing_consent,updated_at=CURRENT_TIMESTAMP
`).run({ telegramId:s.telegramId, firstName:s.firstName??null, username:s.username??null,
  mode:s.mode??null, phone:s.phone??null, vehicle:s.vehicle??null, style:s.style??null, productId:s.productId??null,
  marketingConsent:s.marketingConsent?1:0 });

export const deleteUserData = (telegramId: number) => {
  const transaction = db.transaction(() => {
    db.prepare("DELETE FROM sessions WHERE telegram_id = ?").run(telegramId);
    db.prepare("DELETE FROM leads WHERE telegram_id = ?").run(telegramId);
  });
  transaction();
};
