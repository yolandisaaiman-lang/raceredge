export type ConversationStep =
  | "choose_path"
  | "consent"
  | "car_photo"
  | "vehicle"
  | "wheel_style"
  | "face_photo"
  | "sunglasses_style"
  | "rendering"
  | "result"
  | "contact"
  | "complete";
export type DemoMode = "vehicle" | "sunglasses";
export type WheelStyle = "street" | "bronze" | "chrome" | "heritage";
export type SunglassesStyle = "rimless" | "classic" | "aviator" | "wrap";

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

export interface SunglassesProduct {
  id: string;
  style: SunglassesStyle;
  styleLabel: string;
  name: string;
  frameStyle: string;
  frameColor: string;
  lensColor: string;
  fit: "Small" | "Medium" | "Large" | "Extra Large";
  priceZar: number;
  url: string;
  salesAngle: string;
}

export interface Session {
  telegramId: number;
  chatId: number;
  step: ConversationStep;
  mode?: DemoMode;
  firstName?: string;
  username?: string;
  photoFileId?: string;
  vehicle?: string;
  style?: WheelStyle | SunglassesStyle;
  productId?: string;
  phone?: string;
  marketingConsent: boolean;
}
