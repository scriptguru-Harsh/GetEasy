export type ProductType = 'Ready-Made' | 'Made-to-Order';

export type MarketplaceCategory =
  | 'All'
  | 'Bakery'
  | 'Coffee & Beverages'
  | 'Flowers'
  | 'Desserts'
  | 'Gifts & Handmade'
  | 'Home & Lifestyle'
  | 'Beauty & Cosmetic'
  | 'Jewelry & Accessories'
  | 'Clothing & Accessories'
  | 'Pets & Products'
  | 'Furniture & Decor'
  | 'Baby Fashion & Products';

export type UserRole = 'customer' | 'admin';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  shopId?: string;
}

export type OrderStatus =
  | 'Pending'
  | 'In Production'
  | 'Ready for Pickup'
  | 'Picked Up';

export type ProductionStatus = 'Queued' | 'In Progress' | 'Completed';

export type VisualMotif =
  | 'sourdough'
  | 'croissant'
  | 'cardamom'
  | 'cake'
  | 'tart'
  | 'focaccia'
  | 'espresso'
  | 'pourover'
  | 'matcha'
  | 'bouquet'
  | 'wreath'
  | 'vase'
  | 'mug'
  | 'candle'
  | 'giftbox'
  | 'linen'
  | 'cosmetics'
  | 'jewelry'
  | 'clothing'
  | 'pets'
  | 'metalart'
  | 'baby';

export interface RecipeIngredient {
  materialId: string;
  materialName: string;
  quantityPerUnit: number;
  unit: string;
}

export interface Product {
  id: string;
  shopId: string;
  name: string;
  category: Exclude<MarketplaceCategory, 'All'>;
  productType: ProductType;
  price: number;
  unitLabel: string;
  shortDescription: string;
  fullDescription: string;
  imageUrl?: string;
  visualMotif: VisualMotif;
  popular?: boolean;
  isAvailable: boolean;
  // Ready-Made fields
  stockCount?: number;
  lowStockThreshold?: number;
  batchBakedAt?: string;
  // Made-to-Order fields
  leadTimeHours?: number;
  customizablePrompt?: string;
  recipe?: RecipeIngredient[];
}

export interface ShopScheduleItem {
  window: string;
  title: string;
  notes: string;
}

export interface Shop {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  category: Exclude<MarketplaceCategory, 'All'>;
  secondaryCategories?: Exclude<MarketplaceCategory, 'All'>[];
  neighborhood: string;
  address: string;
  hours: string;
  pickupWindow: string;
  sameDayCutoff: string;
  customOrderLeadHours: number;
  isAcceptingOrders: boolean;
  recentlyAdded?: boolean;
  popularCarousel?: boolean;
  rating?: number;
  joinedLabel: string;
  story: string;
  heroImageUrl: string;
  cardImageUrl: string;
  accentNote: string;
  schedule?: ShopScheduleItem[];
}

export interface RawMaterial {
  id: string;
  shopId: string;
  name: string;
  category: string;
  quantity: number;
  unit: string;
  parLevel: number;
  supplier: string;
  lastRestocked: string;
}

export interface CartItem {
  id: string;
  productId: string;
  shopId: string;
  quantity: number;
  customNote?: string;
}

export interface OrderItem {
  productId: string;
  productName: string;
  productType: ProductType;
  quantity: number;
  unitPrice: number;
  customNote?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  shopId: string;
  shopName: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  items: OrderItem[];
  totalAmount: number;
  status: OrderStatus;
  paymentStatus?: string;
  pickupDate: string;
  pickupSlot: string;
  createdAt: string;
  createdAtIso?: string;
  notes?: string;
}

export interface ProductionTask {
  id: string;
  taskCode: string;
  shopId: string;
  productId: string;
  productName: string;
  productType: ProductType;
  quantity: number;
  orderNumber?: string;
  scheduledWindow: string;
  status: ProductionStatus;
  recipeBreakdown: RecipeIngredient[];
  bakerNotes?: string;
}

export type AdminSection =
  | 'dashboard'
  | 'orders'
  | 'products'
  | 'inventory'
  | 'production'
  | 'pickup'
  | 'settings';
