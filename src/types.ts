export type ConversationStep = "consent" | "photo" | "vehicle" | "style" | "rendering" | "result" | "contact" | "complete";
export type WheelStyle = "street" | "bronze" | "chrome" | "heritage";

export interface CatalogProduct {
  id: string;
  style: WheelStyle;
  styleLabel: string;
  name: string;
  finish: string;
  size: number;
  pcd: string[];
  priceZar: number;
  url: string;
  salesAngle: string;
  vehicleClass: "passenger" | "bakkie-suv";
}

export interface Session {
  telegramId: number;
  chatId: number;
  step: ConversationStep;
  firstName?: string;
  username?: string;
  photoFileId?: string;
  vehicle?: string;
  style?: WheelStyle;
  productId?: string;
  phone?: string;
  marketingConsent: boolean;
}
