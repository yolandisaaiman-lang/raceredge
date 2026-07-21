import type { CatalogProduct, WheelStyle } from "./types.js";

// Verified seed corpus from the Racer's Edge 13/14-inch catalogue (17 July 2026).
// Live price and fitment must still be confirmed by the shop.
export const catalog: CatalogProduct[] = [
  {
    id: "te37-black-14", style: "street", styleLabel: "Street Sport",
    name: "14 inch - 4x100/114 - TE37 - Matte Black", finish: "Matte Black", size: 14,
    pcd: ["4x100", "4x114"], priceZar: 4499,
    url: "https://www.theracersedge.co.za/14-inch-4x100114-te37-matte-black",
    salesAngle: "Clean six-spoke street-racing look for compact hatchbacks and darker trim.", vehicleClass: "passenger"
  },
  {
    id: "te37-bronze-14", style: "bronze", styleLabel: "Bronze Performance",
    name: "14 inch - 4x100/114 - TE37 - Matte Bronze", finish: "Matte Bronze", size: 14,
    pcd: ["4x100", "4x114"], priceZar: 4799,
    url: "https://www.theracersedge.co.za/14-inch-4x100114-te37-matte-bronze",
    salesAngle: "Warm motorsport finish that pops on white, black, silver, blue and red cars.", vehicleClass: "passenger"
  },
  {
    id: "modular-chrome-14", style: "chrome", styleLabel: "Chrome Statement",
    name: "14 Inch - R. Edge Modular Chrome", finish: "Chrome", size: 14,
    pcd: ["4x114", "5x114", "6x139"], priceZar: 4999,
    url: "https://www.theracersedge.co.za/14-inch-r-edge-modular-chrome-4x114",
    salesAngle: "High-shine modular design for a bold classic bakkie or SUV stance.", vehicleClass: "bakkie-suv"
  },
  {
    id: "barnard-black-14", style: "heritage", styleLabel: "Heritage Tough",
    name: "14 Inch - R. Edge Barnard Modular - Matt Black",
    finish: "Matt Black", size: 14,
    pcd: ["5x114"], priceZar: 5499,
    url: "https://www.theracersedge.co.za/14-inch-redge-barnard-modular-matt-black-5x114",
    salesAngle: "Rugged modular face with a practical, understated attitude.", vehicleClass: "bakkie-suv"
  }
];

export const productForStyle = (style: WheelStyle) => catalog.find((product) => product.style === style)!;
export const catalogText = (product: CatalogProduct) =>
  [product.styleLabel, product.name, product.finish, `${product.size} inch`, product.pcd.join(" "), product.salesAngle, product.vehicleClass].join(" | ");
