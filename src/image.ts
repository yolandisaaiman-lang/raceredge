import OpenAI, { toFile } from "openai";
import { config } from "./config.js";
import type { CatalogProduct, SunglassesProduct } from "./types.js";

export function detectImageMime(bytes: Buffer, header?: string | null) {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (bytes.length >= 12 && bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  const normalized = header?.split(";", 1)[0].trim().toLowerCase();
  if (normalized === "image/jpg" || normalized === "image/pjpeg") return "image/jpeg";
  if (["image/jpeg", "image/png", "image/webp"].includes(normalized ?? "")) return normalized!;
  throw new Error(`Unsupported downloaded image type (${normalized || "unknown"})`);
}

const fetchBytes = async (url: string) => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Image download failed (${response.status})`);
  const bytes = Buffer.from(await response.arrayBuffer());
  return { bytes, type: detectImageMime(bytes, response.headers.get("content-type")) };
};

export async function productImageUrl(product: { url: string }) {
  const response = await fetch(product.url);
  if (!response.ok) throw new Error(`Catalogue product unavailable (${response.status})`);
  const html = await response.text();
  const match = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
    ?? html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
  if (!match) throw new Error("Catalogue image metadata was not found");
  return new URL(match[1].replaceAll("&amp;", "&"), product.url).toString();
}

export async function virtualFit(openai: OpenAI, carUrl: string, product: CatalogProduct, vehicle: string) {
  const car = await fetchBytes(carUrl);
  let wheel: Awaited<ReturnType<typeof fetchBytes>> | undefined;
  try {
    wheel = await productImageUrl(product).then(fetchBytes);
  } catch (error) {
    console.warn("Wheel reference download failed; using catalogue description", error instanceof Error ? error.message : "Unknown error");
  }
  const images = [await toFile(car.bytes, "customer-car.jpg", { type: car.type })];
  if (wheel) images.push(await toFile(wheel.bytes, "catalogue-wheel.jpg", { type: wheel.type }));
  const result = await openai.images.edit({
    model: config.OPENAI_IMAGE_MODEL,
    image: images,
    prompt: `Create a photorealistic virtual wheel fitment preview. The FIRST reference is the customer's ${vehicle}; preserve the exact car, paint, body, camera angle, lighting, background and number plate. ${wheel ? `The SECOND reference is the selected ${product.name}; reproduce that exact wheel design and ${product.finish} finish.` : `Fit a ${product.name}: a 14-inch ${product.finish} ${product.styleLabel} wheel. Style description: ${product.salesAngle}`} Replace only the visible wheels on the car. Match wheel perspective, tyre sidewall, scale, shadows and reflections. Do not change ride height, bodywork, windows, badges or scenery. No text or watermark. This is a style preview, not proof of mechanical fitment.`,
    quality: "medium",
    size: "1536x1024",
    output_format: "jpeg"
  });
  const base64 = result.data?.[0]?.b64_json;
  if (!base64) throw new Error("OpenAI returned no rendered image");
  return Buffer.from(base64, "base64");
}

export function safePreviewError(error: unknown) {
  const value = error as { status?: number; code?: string; type?: string; request_id?: string; message?: string };
  const message = value?.message ?? "Unknown error";
  const code = value?.code ?? value?.type ?? "preview_error";
  if (value?.status === 401 || code === "invalid_api_key") return "The OpenAI API key was rejected. Check the key in .env.local and restart the bot.";
  if (code === "insufficient_quota" || /quota|credit|billing/i.test(message)) return "The OpenAI API project has no available image-generation credit. Add API billing/credits, then try again.";
  if (value?.status === 403 || /verification|permission|access/i.test(message)) return "This OpenAI project does not currently have GPT Image access. Check project permissions and organization verification.";
  if (value?.status === 429 || code === "rate_limit_exceeded") return "Image generation is temporarily rate-limited. Wait briefly and try again.";
  if (code === "unsupported_file_mimetype" || /unsupported.*image type|mimetype/i.test(message)) return "One of the downloaded files was not a valid JPEG, PNG or WebP image. Please upload the car again as a normal JPEG photo.";
  if (/download failed|catalogue product unavailable|metadata was not found/i.test(message)) return "The selected wheel image could not be loaded from the catalogue. Try again or choose another style.";
  return `The preview service returned ${code}. Check the bot terminal for the matching request details.`;
}

export async function virtualSunglassesFit(openai: OpenAI, faceUrl: string, product: SunglassesProduct) {
  const face = await fetchBytes(faceUrl);
  let glasses: Awaited<ReturnType<typeof fetchBytes>> | undefined;
  try {
    glasses = await productImageUrl(product).then(fetchBytes);
  } catch (error) {
    console.warn("Sunglasses reference download failed; using catalogue description", error instanceof Error ? error.message : "Unknown error");
  }

  const images = [await toFile(face.bytes, "customer-face.jpg", { type: face.type })];
  if (glasses) images.push(await toFile(glasses.bytes, "catalogue-sunglasses.jpg", { type: glasses.type }));

  const result = await openai.images.edit({
    model: config.OPENAI_IMAGE_MODEL,
    image: images,
    prompt: `Create a realistic optometry virtual try-on preview. The FIRST reference is the customer's face; preserve the same person, face shape, skin tone, hair, expression, pose, lighting and background. ${glasses ? `The SECOND reference is ${product.name}; reproduce that sunglass frame shape, ${product.frameColor} frame colour and ${product.lensColor} lens colour.` : `Fit ${product.name}, a ${product.frameStyle} sunglass in ${product.frameColor} with ${product.lensColor} lenses. Style notes: ${product.salesAngle}`} Place the sunglasses naturally on the bridge of the nose and ears, with correct scale, perspective, shadows and lens reflections. Keep eyes partially visible only if the lens colour would allow it. Do not change the person's facial features, clothing or background. No text or watermark. This is a style preview for an optometry demo, not a clinical fitting or prescription recommendation.`,
    quality: "medium",
    size: "1024x1536",
    output_format: "jpeg"
  });

  const base64 = result.data?.[0]?.b64_json;
  if (!base64) throw new Error("OpenAI returned no rendered image");
  return Buffer.from(base64, "base64");
}
