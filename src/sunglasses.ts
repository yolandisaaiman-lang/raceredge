import type { SunglassesProduct, SunglassesStyle } from "./types.js";

// Starter eyewear corpus sampled from Maui Jim South Africa men's sunglasses.
// Prices are catalogue snapshots and should be confirmed by the optometry practice.
export const sunglassesCatalog: SunglassesProduct[] = [
  {
    id: "hookipa-rimless",
    style: "rimless",
    styleLabel: "Light Rimless",
    name: "HO'OKIPA",
    frameStyle: "Rimless",
    frameColor: "Gloss Black",
    lensColor: "Neutral Grey",
    fit: "Medium",
    priceZar: 2825,
    url: "https://www.mauijim.com/ZA/en_GB/shop/sunglasses/rimless/ho-okipa?variantCode=P407-09",
    salesAngle: "Sporty, very light and easy to wear; a good first try-on for customers who want comfort without a heavy frame."
  },
  {
    id: "kawika-classic",
    style: "classic",
    styleLabel: "Classic Retro",
    name: "KAWIKA",
    frameStyle: "Classic",
    frameColor: "Tortoise with Antique Gold",
    lensColor: "Blue Hawaii",
    fit: "Medium",
    priceZar: 4285,
    url: "https://www.mauijim.com/ZA/en_GB/shop/sunglasses/classic/kawika?variantCode=B257-05CR",
    salesAngle: "A polished vintage look with a strong fashion signal; useful when the customer wants something stylish but still everyday."
  },
  {
    id: "mavericks-aviator",
    style: "aviator",
    styleLabel: "Aviator",
    name: "MAVERICKS",
    frameStyle: "Aviator",
    frameColor: "Gold",
    lensColor: "HCL Bronze",
    fit: "Large",
    priceZar: 4285,
    url: "https://www.mauijim.com/ZA/en_GB/shop/sunglasses/aviators/mavericks?variantCode=HS264-16",
    salesAngle: "A classic aviator shape with a warm lens tone; strong for customers who want a confident premium look."
  },
  {
    id: "peahi-wrap",
    style: "wrap",
    styleLabel: "Wrap Sport",
    name: "PEAHI",
    frameStyle: "Wrap",
    frameColor: "Gloss Black",
    lensColor: "HCL Bronze",
    fit: "Large",
    priceZar: 3705,
    url: "https://www.mauijim.com/ZA/en_GB/shop/sunglasses/wrap/peahi?variantCode=H202-10",
    salesAngle: "A wrap frame with fuller side coverage; ideal for driving, fishing and outdoor demonstrations."
  }
];

export const sunglassesForStyle = (style: SunglassesStyle) =>
  sunglassesCatalog.find((product) => product.style === style)!;

export const sunglassesText = (product: SunglassesProduct) =>
  [
    product.styleLabel,
    product.name,
    product.frameStyle,
    product.frameColor,
    product.lensColor,
    product.fit,
    product.salesAngle
  ].join(" | ");
