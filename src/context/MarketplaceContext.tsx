import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { INITIAL_PRODUCTS, INITIAL_SHOPS } from '../data/seedData';
import type {
  AuthUser,
  CartItem,
  MarketplaceCategory,
  Order,
  OrderStatus,
  Product,
  ProductionStatus,
  ProductionTask,
  ProductType,
  RawMaterial,
  RecipeIngredient,
  Shop,
  UserRole,
  VisualMotif,
} from '../types/marketplace';
import {
  calculateProducibleCapacity,
  type ProducibleCapacity,
} from '../utils/capacity';

export { calculateProducibleCapacity };
export type { ProducibleCapacity };

const POLL_INTERVAL_MS = 4000;

export interface CheckoutDraft {
  customerPhone: string;
  pickupDate: string;
  pickupSlot: string;
  notes: string;
}

interface NewOrderCheckoutDetails {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  pickupDate: string;
  pickupSlot: string;
  notes?: string;
}

export interface NewProductPayload {
  name: string;
  category?: Exclude<MarketplaceCategory, 'All'>;
  productType: ProductType;
  price: number;
  unitLabel: string;
  shortDescription: string;
  fullDescription: string;
  imageUrl?: string;
  visualMotif?: VisualMotif;
  popular?: boolean;
  isAvailable?: boolean;
  stockCount?: number;
  lowStockThreshold?: number;
  batchBakedAt?: string;
  leadTimeHours?: number;
  customizablePrompt?: string;
  recipe?: RecipeIngredient[];
}

interface AuthResult {
  ok: boolean;
  error?: string;
}

interface MarketplaceSnapshot {
  revision: string;
  shops: Shop[];
  products: Product[];
  rawMaterials: RawMaterial[];
  orders: Order[];
  productionTasks: ProductionTask[];
}

export const PRIMARY_SELLER_SHOP_ID = 'daily-crumb';

function isAdminPath(path: string) {
  return path === '/admin' || path.startsWith('/admin/');
}

function isPublicMarketplacePath(path: string) {
  return (
    path === '/marketplace' ||
    path === '/shops' ||
    path.startsWith('/shops/') ||
    path.startsWith('/product/') ||
    path === '/cart' ||
    path === '/checkout'
  );
}

function isProtectedCustomerPath(path: string) {
  return path === '/my-orders';
}

function enforceRouteGuard(path: string, user: AuthUser | null): string {
  const clean = path === '/' || !path ? '/marketplace' : path;

  if (!user) {
    if (clean === '/login' || isPublicMarketplacePath(clean)) {
      return clean;
    }
    if (isProtectedCustomerPath(clean) || isAdminPath(clean)) {
      return '/login';
    }
    return '/marketplace';
  }

  if (user.role === 'customer') {
    if (
      clean === '/login' ||
      isAdminPath(clean) ||
      (!isPublicMarketplacePath(clean) && !isProtectedCustomerPath(clean))
    ) {
      return '/marketplace';
    }
    return clean;
  }

  if (user.role === 'admin') {
    if (clean === '/login' || !isAdminPath(clean)) {
      return '/admin';
    }
    return clean;
  }

  return '/marketplace';
}

interface MarketplaceContextValue {
  // Authentication
  currentUser: AuthUser | null;
  login: (
    role: UserRole,
    email: string,
    password: string,
    options?: { stayOnCurrentPage?: boolean }
  ) => Promise<AuthResult>;
  signupCustomer: (
    name: string,
    email: string,
    password: string,
    options?: { stayOnCurrentPage?: boolean }
  ) => Promise<AuthResult>;
  logout: () => void;
  postLoginRedirect: string | null;
  requestLoginForCheckout: (draft?: CheckoutDraft) => void;
  checkoutDraft: CheckoutDraft;
  setCheckoutDraft: React.Dispatch<React.SetStateAction<CheckoutDraft>>;

  // Routing
  currentPath: string;
  navigate: (path: string) => void;

  // Marketplace Search & Filter
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedCategory: MarketplaceCategory;
  setSelectedCategory: (cat: MarketplaceCategory) => void;

  // Shared Domain Data
  shops: Shop[];
  products: Product[];
  rawMaterials: RawMaterial[];
  orders: Order[];
  productionTasks: ProductionTask[];
  currentRevision: string | null;
  adminMutationSeq: number;
  refreshState: () => Promise<void>;

  // Cart & Direct Checkout
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  directCheckoutItem: CartItem | null;
  startDirectCheckout: (
    productId: string,
    quantity?: number,
    customNote?: string
  ) => void;
  clearDirectCheckout: () => void;
  addToCart: (productId: string, quantity?: number, customNote?: string) => void;
  updateCartQuantity: (cartItemId: string, delta: number) => void;
  removeFromCart: (cartItemId: string) => void;
  placeCartOrder: (
    details: NewOrderCheckoutDetails,
    overrideItems?: CartItem[]
  ) => Promise<Order[]>;

  // Toast feedback
  toastMessage: string | null;
  showToast: (msg: string) => void;

  // Seller Admin Actions
  primaryShopId: string;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  adjustProductStock: (productId: string, delta: number) => Promise<void>;
  toggleProductAvailability: (productId: string) => Promise<void>;
  addBakeryProduct: (payload: NewProductPayload) => Promise<void>;
  updateProduct: (productId: string, patch: Partial<Product>) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  updateProductRecipe: (
    productId: string,
    recipe: RecipeIngredient[]
  ) => Promise<void>;
  adjustRawMaterial: (materialId: string, delta: number) => Promise<void>;
  updateProductionTaskStatus: (
    taskId: string,
    status: ProductionStatus
  ) => Promise<void>;
  updateShopSettings: (shopId: string, patch: Partial<Shop>) => Promise<void>;
  authToken: string | null;
}

const MarketplaceContext = createContext<MarketplaceContextValue | undefined>(
  undefined
);

export function MarketplaceProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  // Bearer token is stored strictly in memory (never in localStorage or sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const authTokenRef = useRef<string | null>(null);
  authTokenRef.current = authToken;

  const lastRevisionRef = useRef<string | null>(null);
  const fetchSeqRef = useRef(0);
  const [currentRevision, setCurrentRevision] = useState<string | null>(null);
  const [adminMutationSeq, setAdminMutationSeq] = useState(0);

  const [currentPath, setCurrentPath] = useState<string>(() => {
    const initial = window.location.pathname;
    return enforceRouteGuard(initial, null);
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] =
    useState<MarketplaceCategory>('All');

  const [shops, setShops] = useState<Shop[]>(INITIAL_SHOPS);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [rawMaterials, setRawMaterials] = useState<RawMaterial[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [productionTasks, setProductionTasks] = useState<ProductionTask[]>([]);

  const [cart, setCart] = useState<CartItem[]>([
    {
      id: 'cart-seed-1',
      productId: 'prod-bt-yirgacheffe',
      shopId: 'bean-theory',
      quantity: 1,
    },
  ]);
  const [directCheckoutItem, setDirectCheckoutItem] = useState<CartItem | null>(
    null
  );
  const [postLoginRedirect, setPostLoginRedirect] = useState<string | null>(
    null
  );
  const [checkoutDraft, setCheckoutDraft] = useState<CheckoutDraft>({
    customerPhone: '',
    pickupDate: 'Dec 10, 2026',
    pickupSlot: '10:00 – 11:00',
    notes: '',
  });

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  const authHeaders = useCallback(
    (tokenOverride?: string | null): Record<string, string> => {
      const token =
        tokenOverride !== undefined ? tokenOverride : authTokenRef.current;
      return token ? { Authorization: `Bearer ${token}` } : {};
    },
    []
  );

  const handleSessionExpired = useCallback(() => {
    if (!authTokenRef.current) return;
    authTokenRef.current = null;
    lastRevisionRef.current = null;
    setAuthToken(null);
    setCurrentUser(null);
    setRawMaterials([]);
    setOrders([]);
    setProductionTasks([]);
    showToast('Session expired. Please sign in again.');
  }, [showToast]);

  const fetchFullState = useCallback(
    async (tokenOverride?: string | null) => {
      const seq = ++fetchSeqRef.current;
      const effectiveToken =
        tokenOverride !== undefined ? tokenOverride : authTokenRef.current;
      try {
        const res = await fetch('/api/marketplace/state', {
          method: 'GET',
          headers: authHeaders(tokenOverride),
          cache: 'no-store',
        });
        if (seq !== fetchSeqRef.current) return;
        if (res.status === 401 && effectiveToken) {
          handleSessionExpired();
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as Partial<MarketplaceSnapshot>;
        if (seq !== fetchSeqRef.current) return;
        if (!Array.isArray(data.shops) || !Array.isArray(data.products)) {
          return;
        }
        if (data.revision) {
          lastRevisionRef.current = data.revision;
          setCurrentRevision(data.revision);
        }
        setShops(data.shops.length > 0 ? data.shops : INITIAL_SHOPS);
        setProducts(data.products);
        setRawMaterials(Array.isArray(data.rawMaterials) ? data.rawMaterials : []);
        setOrders(Array.isArray(data.orders) ? data.orders : []);
        setProductionTasks(
          Array.isArray(data.productionTasks) ? data.productionTasks : []
        );
      } catch {
        // Keep current visible UI snapshot if a transient network glitch occurs
      }
    },
    [authHeaders, handleSessionExpired]
  );

  // Hydrate whenever authentication context changes (initial load, login, logout)
  useEffect(() => {
    void fetchFullState(authToken);
  }, [authToken, fetchFullState]);

  // Lightweight revision polling so MCP-driven changes sync into Products, Inventory, Orders & storefront
  useEffect(() => {
    let active = true;

    const checkForUpdates = async () => {
      if (!active || document.visibilityState !== 'visible') return;
      try {
        const res = await fetch('/api/marketplace/revision', {
          method: 'GET',
          cache: 'no-store',
        });
        if (!res.ok) return;
        const data = (await res.json()) as { revision?: string };
        if (
          active &&
          data.revision &&
          data.revision !== lastRevisionRef.current
        ) {
          await fetchFullState();
        }
      } catch {
        // Silently retry on next polling interval
      }
    };

    const intervalId = window.setInterval(() => {
      void checkForUpdates();
    }, POLL_INTERVAL_MS);

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdates();
      }
    };

    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    return () => {
      active = false;
      window.clearInterval(intervalId);
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
  }, [fetchFullState]);

  const navigate = useCallback(
    (path: string, userOverride?: AuthUser | null) => {
      const effectiveUser =
        userOverride !== undefined ? userOverride : currentUser;
      if (path !== '/login' && path !== '/checkout') {
        setPostLoginRedirect(null);
      }

      const guarded = enforceRouteGuard(path, effectiveUser);
      if (!effectiveUser && isProtectedCustomerPath(path)) {
        showToast('Please log in or sign up to continue.');
      } else if (!effectiveUser && isAdminPath(path)) {
        showToast('Please sign in with your Shop Admin account.');
      } else if (effectiveUser?.role === 'customer' && isAdminPath(path)) {
        showToast('Seller administration pages require a Shop Admin account.');
      } else if (
        effectiveUser?.role === 'admin' &&
        (isPublicMarketplacePath(path) || isProtectedCustomerPath(path))
      ) {
        showToast('Shop Admin accounts only access seller workspace pages.');
      }

      if (window.location.pathname !== guarded) {
        window.history.pushState({}, '', guarded);
      }
      setCurrentPath(guarded);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [currentUser, showToast]
  );

  const requestLoginForCheckout = useCallback(
    (draft?: CheckoutDraft) => {
      if (draft) {
        setCheckoutDraft(draft);
      }
      setPostLoginRedirect('/checkout');
      showToast('Please sign in or create an account to place your order.');
      if (window.location.pathname !== '/login') {
        window.history.pushState({}, '', '/login');
      }
      setCurrentPath('/login');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [showToast]
  );

  // Sync URL on mount and browser back/forward
  useEffect(() => {
    const guarded = enforceRouteGuard(window.location.pathname, currentUser);
    if (window.location.pathname !== guarded) {
      window.history.replaceState({}, '', guarded);
    }
    setCurrentPath(guarded);

    const onPopState = () => {
      const next = enforceRouteGuard(window.location.pathname, currentUser);
      if (window.location.pathname !== next) {
        window.history.replaceState({}, '', next);
      }
      setCurrentPath(next);
    };

    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [currentUser]);

  const login = async (
    role: UserRole,
    email: string,
    password: string,
    options?: { stayOnCurrentPage?: boolean }
  ): Promise<AuthResult> => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role, email, password }),
      });
      const data = (await res.json()) as {
        user?: AuthUser;
        token?: string;
        shopName?: string;
        error?: string;
      };
      if (!res.ok || !data.user || !data.token) {
        return { ok: false, error: data.error || 'Unable to sign in.' };
      }

      authTokenRef.current = data.token;
      setAuthToken(data.token);
      setCurrentUser(data.user);
      setPostLoginRedirect(null);

      await fetchFullState(data.token);

      if (data.user.role === 'admin') {
        window.history.pushState({}, '', '/admin');
        setCurrentPath('/admin');
        showToast(
          `Signed in as ${data.user.name}${data.shopName ? ` (${data.shopName})` : ''}`
        );
      } else {
        if (!options?.stayOnCurrentPage) {
          const destination = postLoginRedirect || '/marketplace';
          window.history.pushState({}, '', destination);
          setCurrentPath(destination);
        }
        showToast(`Signed in as ${data.user.name}`);
      }

      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'Unable to reach the server. Please try again.',
      };
    }
  };

  const signupCustomer = async (
    name: string,
    email: string,
    password: string,
    options?: { stayOnCurrentPage?: boolean }
  ): Promise<AuthResult> => {
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      });
      const data = (await res.json()) as {
        user?: AuthUser;
        token?: string;
        error?: string;
      };
      if (!res.ok || !data.user || !data.token) {
        return { ok: false, error: data.error || 'Could not create account.' };
      }

      authTokenRef.current = data.token;
      setAuthToken(data.token);
      setCurrentUser(data.user);
      setPostLoginRedirect(null);

      await fetchFullState(data.token);

      if (!options?.stayOnCurrentPage) {
        const destination = postLoginRedirect || '/marketplace';
        window.history.pushState({}, '', destination);
        setCurrentPath(destination);
      }
      showToast(`Welcome to Geteasily, ${data.user.name}`);
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'Unable to reach the server. Please try again.',
      };
    }
  };

  const logout = () => {
    authTokenRef.current = null;
    lastRevisionRef.current = null;
    setCurrentRevision(null);
    setAdminMutationSeq(0);
    setAuthToken(null);
    setPostLoginRedirect(null);
    setCurrentUser(null);
    setRawMaterials([]);
    setOrders([]);
    setProductionTasks([]);
    window.history.pushState({}, '', '/marketplace');
    setCurrentPath('/marketplace');
    showToast('Signed out of Geteasily');
  };

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () =>
      cart.reduce((sum, item) => {
        const prod = products.find((p) => p.id === item.productId);
        return sum + (prod ? prod.price * item.quantity : 0);
      }, 0),
    [cart, products]
  );

  const addToCart = (
    productId: string,
    quantity = 1,
    customNote?: string
  ) => {
    const prod = products.find((p) => p.id === productId);
    if (!prod || !prod.isAvailable) return;

    setCart((prev) => {
      const existing = prev.find(
        (c) =>
          c.productId === productId &&
          (c.customNote || '') === (customNote || '')
      );
      if (existing) {
        return prev.map((c) =>
          c.id === existing.id ? { ...c, quantity: c.quantity + quantity } : c
        );
      }
      return [
        ...prev,
        {
          id: `cart-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId,
          shopId: prod.shopId,
          quantity,
          customNote: customNote?.trim() || undefined,
        },
      ];
    });

    showToast(`Added ${prod.name} to cart`);
  };

  const updateCartQuantity = (cartItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === cartItemId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (cartItemId: string) => {
    setCart((prev) => prev.filter((item) => item.id !== cartItemId));
  };

  const startDirectCheckout = (
    productId: string,
    quantity = 1,
    customNote?: string
  ) => {
    const prod = products.find((p) => p.id === productId);
    if (!prod || !prod.isAvailable) return;

    setDirectCheckoutItem({
      id: `direct-${Date.now()}`,
      productId,
      shopId: prod.shopId,
      quantity,
      customNote: customNote?.trim() || undefined,
    });
    window.history.pushState({}, '', '/checkout');
    setCurrentPath('/checkout');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const clearDirectCheckout = () => {
    setDirectCheckoutItem(null);
  };

  const apiMutate = useCallback(
    async <T,>(
      url: string,
      method: 'POST' | 'PATCH' | 'DELETE',
      body?: unknown
    ): Promise<{ ok: true; data: T } | { ok: false; error: string }> => {
      try {
        const res = await fetch(url, {
          method,
          headers: {
            ...authHeaders(),
            ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          },
          ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        });
        if (res.status === 401 && authTokenRef.current) {
          handleSessionExpired();
          return { ok: false, error: 'Session expired. Please sign in again.' };
        }
        const payload = (await res.json()) as T & { error?: string };
        if (!res.ok) {
          return { ok: false, error: payload.error || 'Request failed.' };
        }
        return { ok: true, data: payload };
      } catch {
        return { ok: false, error: 'Unable to reach the server.' };
      }
    },
    [authHeaders, handleSessionExpired]
  );

  const placeCartOrder = async (
    details: NewOrderCheckoutDetails,
    overrideItems?: CartItem[]
  ): Promise<Order[]> => {
    const isDirect = Boolean(overrideItems && overrideItems.length > 0);
    const itemsToCheckout = isDirect ? overrideItems! : cart;
    if (itemsToCheckout.length === 0) return [];

    const result = await apiMutate<{ orders: Order[] }>(
      '/api/marketplace/orders',
      'POST',
      {
        details,
        items: itemsToCheckout.map((i) => ({
          productId: i.productId,
          quantity: i.quantity,
          customNote: i.customNote,
        })),
      }
    );

    if (!result.ok) {
      showToast(result.error);
      return [];
    }

    if (isDirect) {
      setDirectCheckoutItem(null);
    } else {
      setCart([]);
    }
    await fetchFullState();
    showToast(
      `Confirmed ${result.data.orders.length} pickup ${
        result.data.orders.length === 1 ? 'order' : 'orders'
      }`
    );
    return result.data.orders;
  };

  const updateOrderStatus = async (orderId: string, status: OrderStatus) => {
    const result = await apiMutate(
      `/api/marketplace/orders/${encodeURIComponent(orderId)}/status`,
      'PATCH',
      { status }
    );
    if (!result.ok) {
      showToast(result.error);
      return;
    }
    setAdminMutationSeq((n) => n + 1);
    await fetchFullState();
    showToast(`Order updated to ${status}`);
  };

  const adjustProductStock = async (productId: string, delta: number) => {
    const target = products.find((p) => p.id === productId);
    const result = await apiMutate<{ deductedRawMaterials: boolean }>(
      `/api/marketplace/products/${encodeURIComponent(productId)}/stock`,
      'POST',
      { delta }
    );
    if (!result.ok) {
      showToast(result.error);
      return;
    }
    setAdminMutationSeq((n) => n + 1);
    await fetchFullState();
    if (delta > 0 && result.data.deductedRawMaterials && target) {
      showToast(`Produced +${delta} ${target.name} · Raw materials deducted`);
    }
  };

  const toggleProductAvailability = async (productId: string) => {
    const result = await apiMutate(
      `/api/marketplace/products/${encodeURIComponent(productId)}/toggle-availability`,
      'POST'
    );
    if (!result.ok) {
      showToast(result.error);
      return;
    }
    setAdminMutationSeq((n) => n + 1);
    await fetchFullState();
  };

  const activeAdminShopId =
    currentUser?.role === 'admin' && currentUser.shopId
      ? currentUser.shopId
      : PRIMARY_SELLER_SHOP_ID;

  const addBakeryProduct = async (payload: NewProductPayload) => {
    const activeShop = shops.find((s) => s.id === activeAdminShopId);
    const result = await apiMutate<{ product: Product; stockCappedFrom?: number }>(
      '/api/marketplace/products',
      'POST',
      payload
    );
    if (!result.ok) {
      showToast(result.error);
      return;
    }
    setAdminMutationSeq((n) => n + 1);
    await fetchFullState();
    if (result.data.stockCappedFrom !== undefined) {
      showToast(
        `Added ${result.data.product.name} with ${result.data.product.stockCount ?? 0} units (capped by raw materials)`
      );
    } else {
      showToast(
        `Added ${result.data.product.name} to ${activeShop?.name || 'your shop'} & synced to storefront`
      );
    }
  };

  const updateProduct = async (productId: string, patch: Partial<Product>) => {
    const result = await apiMutate(
      `/api/marketplace/products/${encodeURIComponent(productId)}`,
      'PATCH',
      patch
    );
    if (!result.ok) {
      showToast(result.error);
      return;
    }
    setAdminMutationSeq((n) => n + 1);
    await fetchFullState();
    showToast('Product updated & synced to storefront');
  };

  const deleteProduct = async (productId: string) => {
    const result = await apiMutate<{ deletedName: string }>(
      `/api/marketplace/products/${encodeURIComponent(productId)}`,
      'DELETE'
    );
    if (!result.ok) {
      showToast(result.error);
      return;
    }
    setCart((prev) => prev.filter((c) => c.productId !== productId));
    setAdminMutationSeq((n) => n + 1);
    await fetchFullState();
    showToast(`Removed ${result.data.deletedName} from storefront`);
  };

  const updateProductRecipe = async (
    productId: string,
    recipe: RecipeIngredient[]
  ) => {
    const result = await apiMutate(
      `/api/marketplace/products/${encodeURIComponent(productId)}`,
      'PATCH',
      { recipe }
    );
    if (!result.ok) {
      showToast(result.error);
      return;
    }
    setAdminMutationSeq((n) => n + 1);
    await fetchFullState();
    showToast('Recipe ingredients updated');
  };

  const adjustRawMaterial = async (materialId: string, delta: number) => {
    const result = await apiMutate(
      `/api/marketplace/raw-materials/${encodeURIComponent(materialId)}/adjust`,
      'POST',
      { delta }
    );
    if (!result.ok) {
      showToast(result.error);
      return;
    }
    setAdminMutationSeq((n) => n + 1);
    await fetchFullState();
  };

  const updateProductionTaskStatus = async (
    taskId: string,
    status: ProductionStatus
  ) => {
    const result = await apiMutate<{
      task: ProductionTask;
      transitionedToCompleted: boolean;
    }>(
      `/api/marketplace/production-tasks/${encodeURIComponent(taskId)}/status`,
      'PATCH',
      { status }
    );
    if (!result.ok) {
      showToast(result.error);
      return;
    }
    setAdminMutationSeq((n) => n + 1);
    await fetchFullState();
    if (
      result.data.transitionedToCompleted &&
      result.data.task.productType === 'Ready-Made'
    ) {
      showToast(
        `Batch completed · +${result.data.task.quantity} counter stock & raw materials deducted`
      );
    } else if (result.data.transitionedToCompleted) {
      showToast('Task completed · Raw materials deducted');
    } else {
      showToast(`Production task marked ${status}`);
    }
  };

  const updateShopSettings = async (shopId: string, patch: Partial<Shop>) => {
    const result = await apiMutate(
      `/api/marketplace/shops/${encodeURIComponent(shopId)}`,
      'PATCH',
      patch
    );
    if (!result.ok) {
      showToast(result.error);
      return;
    }
    setAdminMutationSeq((n) => n + 1);
    await fetchFullState();
    showToast('Shop settings saved');
  };

  const value: MarketplaceContextValue = {
    currentUser,
    login,
    signupCustomer,
    logout,
    postLoginRedirect,
    requestLoginForCheckout,
    checkoutDraft,
    setCheckoutDraft,
    currentPath,
    navigate: (path: string) => navigate(path),
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    shops,
    products,
    rawMaterials,
    orders,
    productionTasks,
    currentRevision,
    adminMutationSeq,
    refreshState: () => fetchFullState(),
    cart,
    cartCount,
    cartSubtotal,
    directCheckoutItem,
    startDirectCheckout,
    clearDirectCheckout,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    placeCartOrder,
    toastMessage,
    showToast,
    primaryShopId: activeAdminShopId,
    updateOrderStatus,
    adjustProductStock,
    toggleProductAvailability,
    addBakeryProduct,
    updateProduct,
    deleteProduct,
    updateProductRecipe,
    adjustRawMaterial,
    updateProductionTaskStatus,
    updateShopSettings,
    authToken,
  };

  return (
    <MarketplaceContext.Provider value={value}>
      {children}
    </MarketplaceContext.Provider>
  );
}

export function useMarketplace() {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) {
    throw new Error('useMarketplace must be used inside MarketplaceProvider');
  }
  return ctx;
}
