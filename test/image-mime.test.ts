import assert from "node:assert/strict";
import test from "node:test";
import { detectImageMime } from "../src/image.ts";

test("detects JPEG bytes even when Telegram labels them as octet-stream", () => {
  assert.equal(detectImageMime(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), "application/octet-stream"), "image/jpeg");
});

test("detects PNG and WebP signatures", () => {
  assert.equal(detectImageMime(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]), null), "image/png");
  assert.equal(detectImageMime(Buffer.from("RIFF0000WEBP", "ascii"), null), "image/webp");
});

test("rejects HTML or unknown downloads", () => {
  assert.throws(() => detectImageMime(Buffer.from("<html>error</html>"), "text/html"), /Unsupported downloaded image type/);
});
