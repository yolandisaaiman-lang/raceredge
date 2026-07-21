import dotenv from "dotenv";
import OpenAI from "openai";
import tls from "node:tls";

dotenv.config({ path: ".env.local", quiet: true });
tls.setDefaultCACertificates([
  ...tls.getCACertificates("bundled"),
  ...tls.getCACertificates("system")
]);
const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const model = process.env.OPENAI_IMAGE_MODEL ?? "gpt-image-2";

try {
  const result = await client.images.generate({
    model,
    prompt: "A simple studio product photograph of a matte black six-spoke alloy wheel on a neutral grey background. No logos and no text.",
    quality: "low",
    size: "1024x1024",
    output_format: "jpeg"
  });
  console.log(JSON.stringify({ ok: Boolean(result.data?.[0]?.b64_json), model }));
} catch (error) {
  const value = error as { status?: number; code?: string; type?: string; request_id?: string; message?: string; cause?: { code?: string; name?: string; message?: string; cause?: { code?: string; message?: string } } };
  console.error(JSON.stringify({
    ok: false, model, status: value.status, code: value.code, type: value.type,
    requestId: value.request_id, message: value.message,
    cause: value.cause && { code: value.cause.code, name: value.cause.name, message: value.cause.message,
      nestedCode: value.cause.cause?.code, nestedMessage: value.cause.cause?.message }
  }));
  process.exitCode = 1;
}
