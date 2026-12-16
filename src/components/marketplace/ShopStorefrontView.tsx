import React, { useState } from 'react';
import { ArrowLeft, Clock, MapPin } from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { ProductType } from '../../types/marketplace';
import { ShopVisual } from '../common/ShopVisual';
import { ProductCard, StorefrontTheme } from './ProductCard';

interface ShopThemePalette {
  theme: StorefrontTheme;
  pageBg: string;
  bandBg: string;
  bandBorder: string;
  cardBg: string;
  cardBorder: string;
  textPrimary: string;
  textMuted: string;
  accentText: string;
  tabBg: string;
  tabActive: string;
  headingFont: string;
}

const SHOP_PALETTES: Record<string, ShopThemePalette> = {
  'daily-crumb': {
    theme: 'bakery',
    pageBg: 'bg-[#FAF4EA]',
    bandBg: 'bg-[#F3E9DA]',
    bandBorder: 'border-[#E3D3BE]',
    cardBg: 'bg-[#FBF7F0]',
    cardBorder: 'border-[#DFCEB9]',
    textPrimary: 'text-[#3D2518]',
    textMuted: 'text-[#5E4636]',
    accentText: 'text-[#B46B2A]',
    tabBg: 'bg-[#EAE0D0]',
    tabActive: 'bg-[#3D2518] text-[#FBF7F0]',
    headingFont: 'font-bakery',
  },
  'bean-theory': {
    theme: 'coffee',
    pageBg: 'bg-[#F6F4F0]',
    bandBg: 'bg-[#ECE8E0]',
    bandBorder: 'border-[#DDD7CB]',
    cardBg: 'bg-[#FAF9F7]',
    cardBorder: 'border-[#DDD7CB]',
    textPrimary: 'text-[#26201B]',
    textMuted: 'text-[#5A524A]',
    accentText: 'text-[#7C583A]',
    tabBg: 'bg-[#E3DED5]',
    tabActive: 'bg-[#3A2E25] text-white',
    headingFont: 'font-display',
  },
  'petal-stem': {
    theme: 'floral',
    pageBg: 'bg-[#F5F7F5]',
    bandBg: 'bg-[#EAF0EB]',
    bandBorder: 'border-[#D7E2D9]',
    cardBg: 'bg-[#FCFDFC]',
    cardBorder: 'border-[#D7E2D9]',
    textPrimary: 'text-[#233329]',
    textMuted: 'text-[#536258]',
    accentText: 'text-[#8B6770]',
    tabBg: 'bg-[#DFE8E1]',
    tabActive: 'bg-[#345944] text-white',
    headingFont: 'font-bakery',
  },
  'little-things': {
    theme: 'studio',
    pageBg: 'bg-[#F8F7F4]',
    bandBg: 'bg-[#EFECE6]',
    bandBorder: 'border-[#E1DDD4]',
    cardBg: 'bg-white',
    cardBorder: 'border-[#E1DDD4]',
    textPrimary: 'text-[#292A28]',
    textMuted: 'text-[#5E5F5B]',
    accentText: 'text-[#62735E]',
    tabBg: 'bg-[#E6E3DC]',
    tabActive: 'bg-[#2F352E] text-white',
    headingFont: 'font-display',
  },
  'sunlit-tea': {
    theme: 'floral',
    pageBg: 'bg-[#F5F7F3]',
    bandBg: 'bg-[#E9EFE5]',
    bandBorder: 'border-[#D4DFCD]',
    cardBg: 'bg-[#FCFDFB]',
    cardBorder: 'border-[#D4DFCD]',
    textPrimary: 'text-[#203024]',
    textMuted: 'text-[#4F6154]',
    accentText: 'text-[#4B7554]',
    tabBg: 'bg-[#DDE6D8]',
    tabActive: 'bg-[#31543A] text-white',
    headingFont: 'font-display',
  },
  'hearth-olive': {
    theme: 'studio',
    pageBg: 'bg-[#F8F6F1]',
    bandBg: 'bg-[#EEE9DE]',
    bandBorder: 'border-[#DFD8C8]',
    cardBg: 'bg-[#FCFBF8]',
    cardBorder: 'border-[#DFD8C8]',
    textPrimary: 'text-[#2D2A22]',
    textMuted: 'text-[#615B4C]',
    accentText: 'text-[#687344]',
    tabBg: 'bg-[#E5DFD0]',
    tabActive: 'bg-[#464F2C] text-white',
    headingFont: 'font-bakery',
  },
  'khurana-cosmetics': {
    theme: 'neutral',
    pageBg: 'bg-[#FDF8F6]',
    bandBg: 'bg-[#F9EDE9]',
    bandBorder: 'border-[#EED8D2]',
    cardBg: 'bg-white',
    cardBorder: 'border-[#EED8D2]',
    textPrimary: 'text-[#2D181E]',
    textMuted: 'text-[#6A4A53]',
    accentText: 'text-[#B84B59]',
    tabBg: 'bg-[#F3E2DD]',
    tabActive: 'bg-[#9E3B49] text-white',
    headingFont: 'font-bakery',
  },
  'eva-18': {
    theme: 'studio',
    pageBg: 'bg-[#FCFBF7]',
    bandBg: 'bg-[#F5F1E6]',
    bandBorder: 'border-[#E6DEC8]',
    cardBg: 'bg-white',
    cardBorder: 'border-[#E6DEC8]',
    textPrimary: 'text-[#2D2614]',
    textMuted: 'text-[#695C3A]',
    accentText: 'text-[#9F853B]',
    tabBg: 'bg-[#EDE6D4]',
    tabActive: 'bg-[#7A652A] text-white',
    headingFont: 'font-bakery',
  },
  'khadi-bhawan': {
    theme: 'studio',
    pageBg: 'bg-[#FAF8F5]',
    bandBg: 'bg-[#F1ECE6]',
    bandBorder: 'border-[#E1D9CF]',
    cardBg: 'bg-white',
    cardBorder: 'border-[#E1D9CF]',
    textPrimary: 'text-[#242220]',
    textMuted: 'text-[#625B54]',
    accentText: 'text-[#6D5D4B]',
    tabBg: 'bg-[#E6DFD6]',
    tabActive: 'bg-[#242220] text-white',
    headingFont: 'font-bakery',
  },
  'i-love-pets': {
    theme: 'neutral',
    pageBg: 'bg-[#FFFBF7]',
    bandBg: 'bg-[#FFF2E7]',
    bandBorder: 'border-[#F3DCCB]',
    cardBg: 'bg-white',
    cardBorder: 'border-[#F3DCCB]',
    textPrimary: 'text-[#29201B]',
    textMuted: 'text-[#6B5449]',
    accentText: 'text-[#D9386A]',
    tabBg: 'bg-[#FAE6D7]',
    tabActive: 'bg-[#D9386A] text-white',
    headingFont: 'font-display',
  },
  'metal-art': {
    theme: 'studio',
    pageBg: 'bg-[#F9F7F7]',
    bandBg: 'bg-[#F1ECEC]',
    bandBorder: 'border-[#E2D8D8]',
    cardBg: 'bg-white',
    cardBorder: 'border-[#E2D8D8]',
    textPrimary: 'text-[#2A1415]',
    textMuted: 'text-[#644B4C]',
    accentText: 'text-[#6F1519]',
    tabBg: 'bg-[#E7DDDD]',
    tabActive: 'bg-[#6F1519] text-white',
    headingFont: 'font-display',
  },
  'oyee-baby': {
    theme: 'neutral',
    pageBg: 'bg-[#F5FAFE]',
    bandBg: 'bg-[#E6F4FC]',
    bandBorder: 'border-[#CEE7F7]',
    cardBg: 'bg-white',
    cardBorder: 'border-[#CEE7F7]',
    textPrimary: 'text-[#152B3B]',
    textMuted: 'text-[#48667B]',
    accentText: 'text-[#0086C3]',
    tabBg: 'bg-[#D8ECF9]',
    tabActive: 'bg-[#0086C3] text-white',
    headingFont: 'font-display',
  },
};

export function ShopStorefrontView({ shopId }: { shopId: string }) {
  const { shops, products, navigate } = useMarketplace();
  const [typeFilter, setTypeFilter] = useState<'All' | ProductType>('All');

  const shop = shops.find((s) => s.id === shopId);
  if (!shop) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <p className="text-2xl font-bold text-[#181B19]">Shop not found</p>
        <button
          type="button"
          onClick={() => navigate('/shops')}
          className="mt-4 rounded-lg bg-[#2F5D46] px-4 py-2 text-sm font-medium text-white cursor-pointer"
        >
          Back to Shop Directory
        </button>
      </div>
    );
  }

  const palette = SHOP_PALETTES[shop.id] || SHOP_PALETTES['little-things'];

  const shopProducts = products.filter((p) => {
    const belongs = p.shopId === shop.id;
    const matchesType =
      typeFilter === 'All' || p.productType === typeFilter;
    return belongs && matchesType;
  });

  return (
    <div className={`${palette.pageBg} ${palette.textPrimary} pb-16`}>
      {/* Storefront Branded Header Section (Header/Footer remain global Geteasily) */}
      <section className={`border-b ${palette.bandBorder} ${palette.bandBg}`}>
        <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
          <button
            type="button"
            onClick={() => navigate('/shops')}
            className={`inline-flex items-center gap-1.5 text-xs font-medium ${palette.textMuted} hover:underline cursor-pointer`}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>All Geteasily Shops</span>
          </button>

          <div
            className={`mt-5 grid grid-cols-1 items-stretch overflow-hidden rounded-2xl border ${palette.cardBorder} ${palette.cardBg} lg:grid-cols-12`}
          >
            <div className="flex flex-col justify-between p-7 sm:p-10 lg:col-span-6">
              <div>
                <p className={`text-xs font-semibold tracking-wide ${palette.accentText}`}>
                  {shop.category} · {shop.neighborhood}
                </p>
                <h1
                  className={`mt-2 ${palette.headingFont} text-3xl font-semibold leading-tight sm:text-4xl [text-wrap:balance]`}
                >
                  {shop.name}
                </h1>
                <p className={`mt-3 text-sm leading-relaxed ${palette.textMuted} sm:text-base`}>
                  {shop.story}
                </p>
              </div>

              <div
                className={`mt-7 grid grid-cols-1 gap-4 border-t ${palette.bandBorder} pt-5 sm:grid-cols-2 text-xs ${palette.textMuted}`}
              >
                <div>
                  <p className={`font-semibold ${palette.textPrimary}`}>
                    Location &amp; Hours
                  </p>
                  <p className="mt-1 flex items-start gap-1.5">
                    <MapPin className={`h-3.5 w-3.5 mt-0.5 shrink-0 ${palette.accentText}`} />
                    <span>{shop.address}</span>
                  </p>
                  <p className="mt-1">{shop.hours}</p>
                </div>
                <div>
                  <p className={`font-semibold ${palette.textPrimary}`}>
                    Pickup &amp; Lead Times
                  </p>
                  <p className="mt-1 flex items-start gap-1.5">
                    <Clock className={`h-3.5 w-3.5 mt-0.5 shrink-0 ${palette.accentText}`} />
                    <span>Same-day cutoff {shop.sameDayCutoff}</span>
                  </p>
                  <p className="mt-1">
                    Custom orders: {shop.customOrderLeadHours}h notice
                  </p>
                </div>
              </div>
            </div>

            <div className="min-h-[260px] lg:col-span-6">
              <ShopVisual shop={shop} variant="hero" />
            </div>
          </div>

          {shop.schedule && shop.schedule.length > 0 && (
            <div
              className={`mt-6 grid grid-cols-1 gap-4 ${
                shop.schedule.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3'
              }`}
            >
              {shop.schedule.map((slot) => (
                <div
                  key={slot.window}
                  className={`rounded-xl border ${palette.cardBorder} ${palette.cardBg} p-4`}
                >
                  <p className={`font-mono-tabular text-xs font-semibold ${palette.accentText}`}>
                    {slot.window}
                  </p>
                  <h2 className={`mt-1 ${palette.headingFont} text-base font-semibold`}>
                    {slot.title}
                  </h2>
                  <p className={`mt-1 text-xs leading-relaxed ${palette.textMuted}`}>
                    {slot.notes}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Storefront Catalog */}
      <section className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 sm:pt-12">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className={`${palette.headingFont} text-2xl font-semibold sm:text-3xl`}>
              Shop Offerings
            </h2>
            <p className={`mt-1 text-sm ${palette.textMuted}`}>
              {shop.accentNote} · Browse Ready-Made stock and Made-to-Order options.
            </p>
          </div>

          <div className={`inline-flex items-center rounded-lg ${palette.tabBg} p-1 self-start`}>
            {(['All', 'Ready-Made', 'Made-to-Order'] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setTypeFilter(type)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  typeFilter === type
                    ? palette.tabActive
                    : `${palette.textMuted} hover:opacity-80`
                }`}
              >
                {type === 'All' ? 'All Items' : type}
              </button>
            ))}
          </div>
        </div>

        {!shop.isAcceptingOrders && (
          <div className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            This shop has temporarily paused new online orders.
          </div>
        )}

        <div className="mt-7 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {shopProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              showShopName={false}
              theme={palette.theme}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
