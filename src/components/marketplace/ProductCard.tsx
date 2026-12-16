import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { Product } from '../../types/marketplace';
import { ProductVisual } from '../common/ProductVisual';

export type StorefrontTheme =
  | 'neutral'
  | 'bakery'
  | 'coffee'
  | 'floral'
  | 'studio';

interface ProductCardProps {
  product: Product;
  showShopName?: boolean;
  theme?: StorefrontTheme;
}

const THEME_CLASSES: Record<
  StorefrontTheme,
  { card: string; title: string; button: string }
> = {
  neutral: {
    card: 'bg-white border-[#E2E3EE]',
    title: 'text-[#171625]',
    button: 'bg-[#584AB7] text-white hover:bg-[#473A9E]',
  },
  bakery: {
    card: 'bg-[#FBF7F0] border-[#E4D7C5]',
    title: 'text-[#3D2518]',
    button: 'bg-[#3D2518] text-[#FBF7F0] hover:bg-[#2A1910]',
  },
  coffee: {
    card: 'bg-[#FAF9F7] border-[#E0DCD5]',
    title: 'text-[#26201B]',
    button: 'bg-[#3A2E25] text-white hover:bg-[#26201B]',
  },
  floral: {
    card: 'bg-[#FCFDFC] border-[#DCE4DD]',
    title: 'text-[#233329]',
    button: 'bg-[#345944] text-white hover:bg-[#274434]',
  },
  studio: {
    card: 'bg-white border-[#E3E1DC]',
    title: 'text-[#292A28]',
    button: 'bg-[#2F352E] text-white hover:bg-[#1E221D]',
  },
};

export function ProductCard({
  product,
  showShopName = true,
  theme = 'neutral',
}: ProductCardProps) {
  const { shops, navigate } = useMarketplace();
  const shop = shops.find((s) => s.id === product.shopId);

  const isOutOfStock =
    product.productType === 'Ready-Made' &&
    (product.stockCount === undefined || product.stockCount <= 0);

  const unavailable = !product.isAvailable || isOutOfStock;
  const styles = THEME_CLASSES[theme];

  return (
    <article
      className={`group flex flex-col justify-between overflow-hidden rounded-xl border transition-transform duration-200 hover:-translate-y-0.5 ${styles.card}`}
    >
      <div>
        <button
          type="button"
          onClick={() => navigate(`/product/${product.id}`)}
          className="block w-full text-left cursor-pointer focus-visible:outline-none"
        >
          <ProductVisual
            imageUrl={product.imageUrl}
            motif={product.visualMotif}
            alt={product.name}
          />
        </button>

        <div className="p-4 sm:p-5">
          <div className="flex items-center flex-wrap gap-1.5 text-xs text-[#6E6D82]">
            {showShopName && shop && (
              <>
                <button
                  type="button"
                  onClick={() => navigate(`/shops/${shop.id}`)}
                  className="font-medium text-[#444358] hover:text-[#584AB7] hover:underline cursor-pointer"
                >
                  {shop.name}
                </button>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span
              className={
                product.productType === 'Made-to-Order'
                  ? 'font-medium text-[#A37200]'
                  : 'font-medium text-[#1F7A4D]'
              }
            >
              {product.productType}
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigate(`/product/${product.id}`)}
            className="mt-1.5 block text-left cursor-pointer"
          >
            <h3 className={`text-base font-semibold leading-snug ${styles.title}`}>
              {product.name}
            </h3>
          </button>

          <p className="mt-1.5 text-sm leading-relaxed text-[#57566B] line-clamp-2">
            {product.shortDescription}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-black/[0.06] px-4 py-3.5 sm:px-5">
        <div>
          <p className={`text-base font-semibold tabular-nums ${styles.title}`}>
            ${product.price.toFixed(2)}
          </p>
          <p className="text-xs text-[#6E6D82]">
            {product.productType === 'Ready-Made'
              ? isOutOfStock
                ? 'Sold out today'
                : `${product.stockCount} in stock · ${product.unitLabel}`
              : `${product.leadTimeHours}h lead · ${product.unitLabel}`}
          </p>
        </div>

        {unavailable ? (
          <button
            type="button"
            disabled
            className="rounded-lg border border-[#D4D5E2] px-3.5 py-2 text-xs font-medium text-[#8E8DA0] cursor-not-allowed whitespace-nowrap shrink-0"
          >
            Unavailable
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate(`/product/${product.id}`)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${styles.button}`}
          >
            <span>Order Now</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </article>
  );
}
