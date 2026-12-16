import React, { useRef } from 'react';
import {
  Armchair,
  ArrowRight,
  Baby,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Cookie,
  Croissant,
  Flower2,
  Gem,
  Gift,
  Heart,
  Home,
  MapPin,
  PawPrint,
  Search,
  Shirt,
  Star,
} from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { IMAGES } from '../../data/seedData';
import { MarketplaceCategory } from '../../types/marketplace';
import { ShopVisual } from '../common/ShopVisual';
import { ProductCard } from './ProductCard';

const CATEGORY_CARDS: {
  id: Exclude<MarketplaceCategory, 'All'>;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'Beauty & Cosmetic', subtitle: 'Skincare & colour', icon: Heart },
  { id: 'Jewelry & Accessories', subtitle: '18k vermeil & sets', icon: Gem },
  { id: 'Clothing & Accessories', subtitle: 'Handloom khadi', icon: Shirt },
  { id: 'Pets & Products', subtitle: 'Treats & gear', icon: PawPrint },
  { id: 'Furniture & Decor', subtitle: 'Brass & ironwork', icon: Armchair },
  { id: 'Baby Fashion & Products', subtitle: 'Organic baby wear', icon: Baby },
  { id: 'Bakery', subtitle: 'Loaves & pastries', icon: Croissant },
  { id: 'Coffee & Beverages', subtitle: 'Roasts & tea', icon: Coffee },
  { id: 'Flowers', subtitle: 'Seasonal bouquets', icon: Flower2 },
  { id: 'Desserts', subtitle: 'Cakes & tarts', icon: Cookie },
  { id: 'Gifts & Handmade', subtitle: 'Ceramics & wax', icon: Gift },
  { id: 'Home & Lifestyle', subtitle: 'Linens & pantry', icon: Home },
];

export function HomeView() {
  const {
    shops,
    products,
    searchQuery,
    setSearchQuery,
    selectedCategory,
    setSelectedCategory,
    navigate,
  } = useMarketplace();

  const carouselRef = useRef<HTMLDivElement | null>(null);
  const q = searchQuery.trim().toLowerCase();

  const NEWLY_ADDED_FEATURED_IDS = [
    'khurana-cosmetics',
    'eva-18',
    'khadi-bhawan',
    'i-love-pets',
    'metal-art',
    'oyee-baby',
  ];

  const getFeaturedOrder = (id: string) => {
    if (id === 'daily-crumb') return 0;
    const newIdx = NEWLY_ADDED_FEATURED_IDS.indexOf(id);
    if (newIdx !== -1) return 1 + newIdx;
    return 100;
  };

  const popularCarouselShops = [...shops]
    .filter((s) => s.popularCarousel)
    .sort((a, b) => getFeaturedOrder(a.id) - getFeaturedOrder(b.id));

  const scrollPopular = (dir: -1 | 1) => {
    const el = carouselRef.current;
    if (!el) return;
    const step = Math.max(320, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  const matchingShops = shops
    .filter((shop) => {
      const matchesCat =
        selectedCategory === 'All' ||
        shop.category === selectedCategory ||
        shop.secondaryCategories?.includes(selectedCategory);
      const matchesQuery =
        !q ||
        shop.name.toLowerCase().includes(q) ||
        shop.tagline.toLowerCase().includes(q) ||
        shop.category.toLowerCase().includes(q) ||
        shop.neighborhood.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    })
    .sort((a, b) => getFeaturedOrder(a.id) - getFeaturedOrder(b.id));

  const popularProducts = products
    .filter((p) => {
      if (!p.isAvailable) return false;
      const matchesCat =
        selectedCategory === 'All' || p.category === selectedCategory;
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.shortDescription.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    })
    .sort((a, b) => {
      const popDiff = Number(Boolean(b.popular)) - Number(Boolean(a.popular));
      if (popDiff !== 0) return popDiff;
      return getFeaturedOrder(a.shopId) - getFeaturedOrder(b.shopId);
    })
    .slice(0, 9);

  const recentlyAddedShops = shops.filter((s) => s.recentlyAdded);

  return (
    <div className="bg-[#F8F8FB] pb-16 space-y-14">
      {/* Geteasily Category-Neutral Multi-Vendor Hero & Search */}
      <section className="border-b border-[#E5E6F0] bg-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
          <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12">
            <div className="flex flex-col justify-center lg:col-span-6">
              <div className="inline-flex items-center gap-2">
                <span className="h-1.5 w-6 rounded-full bg-[#F2BE2C]" />
                <p className="text-xs font-semibold tracking-wide text-[#584AB7]">
                  Geteasily Local Marketplace
                </p>
              </div>
              <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#171625] sm:text-4xl lg:text-[42px] leading-[1.12] [text-wrap:balance]">
                Discover local shops. Find things you&apos;ll love.
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-[#57566B] sm:text-base">
                Explore independent businesses, discover unique products and order directly from your favourite shops.
              </p>

              {/* Search shops and products */}
              <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6E6D82]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search shops, cosmetics, jewellery, clothing, coffee..."
                    aria-label="Search shops and products"
                    className="w-full rounded-lg border border-[#D4D5E2] bg-[#F8F8FB] py-2.5 pl-10 pr-4 text-sm text-[#171625] placeholder:text-[#8E8DA0] focus:border-[#584AB7] focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/shops')}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#584AB7] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#473A9E] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Browse All Shops</span>
                  <ArrowRight className="h-4 w-4 text-[#F9D448]" />
                </button>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-[#E2E3EE] bg-[#F3F2FC] min-h-[260px] lg:col-span-6">
              <img
                src={IMAGES.marketplaceHero}
                alt="Curated selection of coffee, flowers, ceramics, candles, and gifts from independent shops"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Most Popular Shops Carousel (matching neighborhood retail showcase) */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="rounded-2xl border border-[#E2E3EE] bg-white p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[#171625] sm:text-2xl">
                Most Popular Shops
              </h2>
              <p className="mt-0.5 text-xs text-[#6E6D82] sm:text-sm">
                Local retail favorites across beauty, jewellery, khadi clothing, pets, decor, and baby care.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => scrollPopular(-1)}
                aria-label="Scroll popular shops left"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E3EE] bg-[#F8F8FB] text-[#57566B] transition-colors hover:border-[#584AB7] hover:text-[#584AB7] cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollPopular(1)}
                aria-label="Scroll popular shops right"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E2E3EE] bg-[#F8F8FB] text-[#57566B] transition-colors hover:border-[#584AB7] hover:text-[#584AB7] cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div
            ref={carouselRef}
            className="mt-5 flex gap-4 overflow-x-auto pb-2 scroll-smooth"
            style={{ scrollbarWidth: 'none' }}
          >
            {popularCarouselShops.map((shop) => (
              <button
                key={shop.id}
                type="button"
                onClick={() => navigate(`/shops/${shop.id}`)}
                className="group w-[170px] sm:w-[178px] shrink-0 text-left cursor-pointer focus-visible:outline-none"
              >
                <div className="aspect-square w-full overflow-hidden rounded-xl border border-[#E2E3EE] bg-[#FAFAFC] transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:border-[#584AB7]">
                  <ShopVisual shop={shop} variant="square" />
                </div>
                <p className="mt-2.5 truncate text-sm font-semibold text-[#171625] group-hover:text-[#584AB7]">
                  {shop.name}
                </p>
                <p className="truncate text-xs text-[#6E6D82]">{shop.category}</p>
                <div className="mt-1 flex items-center gap-1 text-xs text-[#57566B] tabular-nums">
                  <Star className="h-3.5 w-3.5 fill-[#7364D2] text-[#7364D2]" />
                  <span>{shop.rating !== undefined ? shop.rating : 0}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Browse Categories */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#171625]">
              Browse Categories
            </h2>
            <p className="mt-1 text-sm text-[#57566B]">
              Filter shops and products across 12 local retail categories.
            </p>
          </div>
          {selectedCategory !== 'All' && (
            <button
              type="button"
              onClick={() => setSelectedCategory('All')}
              className="text-xs font-semibold text-[#584AB7] hover:underline cursor-pointer"
            >
              Show all categories
            </button>
          )}
        </div>

        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {CATEGORY_CARDS.map((cat) => {
            const Icon = cat.icon;
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() =>
                  setSelectedCategory(active ? 'All' : cat.id)
                }
                className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[#584AB7] bg-[#F3F2FC]'
                    : 'border-[#E2E3EE] bg-white hover:border-[#C5C3E0]'
                }`}
              >
                <Icon
                  className={`h-4.5 w-4.5 ${
                    active ? 'text-[#584AB7]' : 'text-[#57566B]'
                  }`}
                />
                <p className="mt-2.5 text-sm font-semibold leading-snug text-[#171625]">
                  {cat.id}
                </p>
                <p className="mt-0.5 text-xs text-[#6E6D82]">{cat.subtitle}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Featured Shops */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#171625]">
              Featured Shops
            </h2>
            <p className="mt-1 text-sm text-[#57566B]">
              Independent neighborhood businesses open for direct local orders.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/shops')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#584AB7] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Shop directory ({shops.length})</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>

        {matchingShops.length === 0 ? (
          <div className="mt-6 rounded-xl border border-[#E2E3EE] bg-white p-8 text-center">
            <p className="text-sm font-medium text-[#171625]">
              No shops match your current search or category filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('All');
              }}
              className="mt-3 rounded-lg bg-[#584AB7] px-4 py-2 text-xs font-medium text-white cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {matchingShops.map((shop) => {
              const count = products.filter(
                (p) => p.shopId === shop.id && p.isAvailable
              ).length;
              return (
                <button
                  key={shop.id}
                  type="button"
                  onClick={() => navigate(`/shops/${shop.id}`)}
                  className="group flex flex-col overflow-hidden rounded-xl border border-[#E2E3EE] bg-white text-left transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#F1F1F7]">
                    <ShopVisual
                      shop={shop}
                      variant="square"
                      className="transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col justify-between p-4">
                    <div>
                      <p className="text-xs text-[#6E6D82]">
                        {shop.category} · {count} items
                      </p>
                      <h3 className="mt-1 text-base font-semibold text-[#171625]">
                        {shop.name}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#57566B] line-clamp-2">
                        {shop.tagline}
                      </p>
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#F0F0F7] pt-3 text-xs font-medium text-[#584AB7]">
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{shop.neighborhood}</span>
                      </span>
                      {shop.rating !== undefined && (
                        <span className="inline-flex items-center gap-1 text-[#57566B] tabular-nums shrink-0">
                          <Star className="h-3 w-3 fill-[#7364D2] text-[#7364D2]" />
                          <span>{shop.rating}</span>
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Popular Products */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#171625]">
              Popular Products
            </h2>
            <p className="mt-1 text-sm text-[#57566B]">
              Shelf-ready favorites and made-to-order pieces across all categories.
            </p>
          </div>
          <span className="text-xs text-[#6E6D82] tabular-nums">
            Showing {popularProducts.length} items
          </span>
        </div>

        {popularProducts.length === 0 ? (
          <div className="mt-6 rounded-xl border border-[#E2E3EE] bg-white p-10 text-center">
            <p className="text-base font-semibold text-[#171625]">
              No products found
            </p>
            <p className="mt-1 text-sm text-[#57566B]">
              Try clearing your search or selecting another category.
            </p>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {popularProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Recently Added Shops */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="rounded-2xl border border-[#E2E3EE] bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-[#171625]">
                Recently Added Shops
              </h2>
              <p className="mt-1 text-sm text-[#57566B]">
                New neighborhood studios and boutiques that joined Geteasily this season.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/shops')}
              className="text-xs font-semibold text-[#584AB7] hover:underline cursor-pointer"
            >
              View all participating shops
            </button>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
            {recentlyAddedShops.map((shop) => (
              <div
                key={shop.id}
                className="flex flex-col gap-4 rounded-xl border border-[#EAEAF3] bg-[#F8F8FB] p-4 sm:flex-row sm:items-center"
              >
                <div className="aspect-[4/3] w-full sm:w-36 shrink-0 overflow-hidden rounded-lg bg-[#EFEFF7]">
                  <ShopVisual shop={shop} variant="card" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-[#6E6D82]">
                    {shop.category} · {shop.joinedLabel}
                  </p>
                  <h3 className="mt-1 text-base font-semibold text-[#171625]">
                    {shop.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#57566B] line-clamp-2">
                    {shop.tagline}
                  </p>
                  <button
                    type="button"
                    onClick={() => navigate(`/shops/${shop.id}`)}
                    className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#584AB7] hover:underline cursor-pointer"
                  >
                    <span>Visit storefront</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
