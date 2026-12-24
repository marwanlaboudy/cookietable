export type ProductId =
  | "normalCookie"
  | "kinderCookie"
  | "brownie"
  | "hotChocolate"
  | "tiramisu"
  | "cookieHotChocBundle";

export interface Product {
  id: ProductId;
  name: string;
  price: number;
  emoji: string;
  accentColor: string;
}

export const PRODUCTS: Product[] = [
  {
    id: "normalCookie",
    name: "Normal Cookie",
    price: 80,
    emoji: "🍪",
    accentColor: "#b45309",
  },
  {
    id: "kinderCookie",
    name: "Kinder Cookie",
    price: 90,
    emoji: "🍪",
    accentColor: "#9a3412",
  },
  {
    id: "brownie",
    name: "Brownie",
    price: 70,
    emoji: "🍫",
    accentColor: "#3d261a",
  },
  {
    id: "hotChocolate",
    name: "Hot Chocolate",
    price: 90,
    emoji: "☕",
    accentColor: "#7c2d12",
  },
  {
    id: "tiramisu",
    name: "Tiramisu",
    price: 100,
    emoji: "🍰",
    accentColor: "#5c3a21",
  },
  {
    id: "cookieHotChocBundle",
    name: "Cookie + Hot Chocolate",
    price: 150,
    emoji: "🎁",
    accentColor: "#92400e",
  },
];

export type Quantities = Record<ProductId, number>;

export function createEmptyQuantities(): Quantities {
  return {
    normalCookie: 0,
    kinderCookie: 0,
    brownie: 0,
    hotChocolate: 0,
    tiramisu: 0,
    cookieHotChocBundle: 0,
  };
}
