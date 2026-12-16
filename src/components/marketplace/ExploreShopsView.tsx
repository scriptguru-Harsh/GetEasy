import React, { useMemo, useState } from 'react';
import { ArrowRight, Clock, MapPin, Search, Star, X } from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { MarketplaceCategory } from '../../types/marketplace';
import { ShopVisual } from '../common/ShopVisual';

const CATEGORIES: MarketplaceCategory[] = [
  'All',
  'Beauty & Cosmetic',
  'Jewelry & Accessories',
  'Clothing & Accessories',
  'Pets & Products',
  'Furniture & Decor',
  'Baby Fashion & Products',
  'Bakery',
  'Coffee & Beverages',
  'Flowers',
  'Desserts',
  'Gifts & Handmade',
  'Home & Lifestyle',
];

const FEATURED_SHOP_ORDER = [
  'daily-crumb',
  'khurana-cosmetics',
  'eva-18',
  'khadi-bhawan',
  'i-love-pets',
  'metal-art',
  'oyee-baby',
];

function getFeaturedRank(id: string) {
  const idx = FEATURED_SHOP_ORDER.indexOf(id);
  return idx === -1 ? 100 : idx;
}

export function ExploreShopsView() {
  const { shops, products, navigate } = useMarketplace();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<MarketplaceCategory>('All');

  const filteredShops = useMemo(() => {
    const q = query.trim().toLowerCase();

    return shops
      .filter((shop) => {
        const matchesCat =
          category === 'All' ||
          shop.category === category ||
          shop.secondaryCategories?.includes(category);
        if (!matchesCat) return false;
        if (!q) return true;

        const hasMatchingProduct = products.some(
          (p) =>
            p.shopId === shop.id &&
            p.isAvailable &&
            p.name.toLowerCase().includes(q)
        );

        return (
          shop.name.toLowerCase().includes(q) ||
          shop.category.toLowerCase().includes(q) ||
          shop.neighborhood.toLowerCase().includes(q) ||
          shop.tagline.toLowerCase().includes(q) ||
          hasMatchingProduct
        );
      })
      .sort((a, b) => getFeaturedRank(a.id) - getFeaturedRank(b.id));
  }, [shops, products, category, query]);

  const isFiltered = query.trim() !== '' || category !== 'All';

  const resetFilters = () => {
    setQuery('');
    setCategory('All');
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="max-w-2xl">
        <div className="inline-flex items-center gap-2">
          <span className="h-1.5 w-5 rounded-full bg-[#F2BE2C]" />
          <p className="text-xs font-semibold tracking-wide text-[#584AB7]">
            Geteasily Directory
          </p>
        </div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#171625] sm:text-4xl [text-wrap:balance]">
          Shop Directory
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#57566B] sm:text-base">
          Browse independent neighborhood shops across bakery, beauty, jewellery, handloom apparel, coffee, flowers, and home goods.
        </p>
      </div>

      {/* Simple single-row search + category filter */}
      <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative w-full sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6E6D82]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search shops or items..."
              aria-label="Search shops or items"
              className="h-10 w-full rounded-lg border border-[#D4D5E2] bg-white pl-10 pr-9 text-sm text-[#171625] placeholder:text-[#8E8DA0] focus:border-[#584AB7] focus:outline-none"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#6E6D82] hover:text-[#171625] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as MarketplaceCategory)}
            aria-label="Filter by category"
            className="h-10 w-full sm:w-56 rounded-lg border border-[#D4D5E2] bg-white px-3 text-sm text-[#171625] focus:border-[#584AB7] focus:outline-none cursor-pointer"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat === 'All' ? 'All Categories' : cat}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3 text-xs text-[#6E6D82] shrink-0">
          <span className="tabular-nums">
            {filteredShops.length} {filteredShops.length === 1 ? 'shop' : 'shops'}
          </span>
          {isFiltered && (
            <button
              type="button"
              onClick={resetFilters}
              className="font-semibold text-[#584AB7] hover:underline cursor-pointer"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Equal-treatment Shop Directory Cards */}
      {filteredShops.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-[#E2E3EE] bg-white px-6 py-12 text-center">
          <p className="text-base font-semibold text-[#171625]">
            No matching shops found
          </p>
          <p className="mt-1 text-sm text-[#57566B]">
            Try a different search term or switch back to all categories.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 rounded-lg bg-[#584AB7] px-4 py-2 text-xs font-medium text-white hover:bg-[#473A9E] cursor-pointer"
          >
            Show All Shops
          </button>
        </div>
      ) : (
        <div className="mt-7 grid grid-cols-1 gap-6 md:grid-cols-2">
          {filteredShops.map((shop) => {
            const shopProds = products.filter(
              (p) => p.shopId === shop.id && p.isAvailable
            );
            const readyCount = shopProds.filter(
              (p) => p.productType === 'Ready-Made'
            ).length;
            const customCount = shopProds.filter(
              (p) => p.productType === 'Made-to-Order'
            ).length;

            return (
              <article
                key={shop.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#E2E3EE] bg-white"
              >
                <div className="aspect-[16/9] w-full overflow-hidden bg-[#F1F1F7]">
                  <ShopVisual shop={shop} variant="hero" />
                </div>

                <div className="flex flex-1 flex-col justify-between p-6">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-[#6E6D82]">
                      <span>
                        {shop.category} · {shop.neighborhood}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums">
                        {shop.rating !== undefined && (
                          <>
                            <Star className="h-3.5 w-3.5 fill-[#7364D2] text-[#7364D2]" />
                            <span>{shop.rating}</span>
                            <span aria-hidden="true">·</span>
                          </>
                        )}
                        <span>{shop.joinedLabel}</span>
                      </span>
                    </div>

                    <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#171625]">
                      {shop.name}
                    </h2>

                    <p className="mt-2 text-sm leading-relaxed text-[#57566B]">
                      {shop.story}
                    </p>

                    <div className="mt-4 space-y-1.5 border-t border-[#F0F0F7] pt-4 text-xs text-[#57566B]">
                      <div className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 text-[#584AB7] shrink-0" />
                        <span>{shop.address}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="h-3.5 w-3.5 text-[#584AB7] shrink-0" />
                        <span>{shop.hours}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 flex items-center justify-between gap-4 border-t border-[#F0F0F7] pt-4">
                    <p className="text-xs text-[#6E6D82] tabular-nums">
                      {readyCount} Ready-Made · {customCount} Made-to-Order
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate(`/shops/${shop.id}`)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#584AB7] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#473A9E] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Visit Storefront</span>
                      <ArrowRight className="h-3.5 w-3.5 text-[#F9D448]" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
