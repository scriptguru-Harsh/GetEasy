import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Minus,
  PackageCheck,
  Plus,
  ShoppingBag,
} from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { AuthPromptModal } from '../auth/AuthPromptModal';
import { ProductVisual } from '../common/ProductVisual';

export function ProductDetailPage({ productId }: { productId: string }) {
  const {
    products,
    shops,
    addToCart,
    startDirectCheckout,
    currentUser,
    navigate,
  } = useMarketplace();
  const [quantity, setQuantity] = useState(1);
  const [customNote, setCustomNote] = useState('');
  const [addedToCart, setAddedToCart] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);

  const product = products.find((p) => p.id === productId);
  if (!product) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-[#171625]">Product not found</h1>
        <button
          type="button"
          onClick={() => navigate('/marketplace')}
          className="mt-4 rounded-lg bg-[#584AB7] px-4 py-2 text-sm font-medium text-white cursor-pointer"
        >
          Back to Marketplace
        </button>
      </div>
    );
  }

  const shop = shops.find((s) => s.id === product.shopId);
  const isOutOfStock =
    product.productType === 'Ready-Made' &&
    (product.stockCount === undefined || product.stockCount <= 0);
  const unavailable = !product.isAvailable || isOutOfStock;

  const handlePlaceOrderClick = () => {
    if (unavailable) return;
    if (!currentUser) {
      setShowLoginModal(true);
      return;
    }
    startDirectCheckout(product.id, quantity, customNote);
  };

  const handleAddToCart = () => {
    if (unavailable) return;
    addToCart(product.id, quantity, customNote);
    setAddedToCart(true);
  };

  const lineTotal = (product.price * quantity).toFixed(2);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <div className="flex flex-wrap items-center gap-2 text-xs text-[#6E6D82]">
        <button
          type="button"
          onClick={() => navigate('/marketplace')}
          className="hover:text-[#584AB7] hover:underline cursor-pointer"
        >
          Geteasily
        </button>
        <span aria-hidden="true">/</span>
        {shop && (
          <>
            <button
              type="button"
              onClick={() => navigate(`/shops/${shop.id}`)}
              className="hover:text-[#584AB7] hover:underline cursor-pointer"
            >
              {shop.name}
            </button>
            <span aria-hidden="true">/</span>
          </>
        )}
        <span className="font-medium text-[#171625]">{product.name}</span>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        <div className="overflow-hidden rounded-2xl border border-[#E2E3EE] bg-white lg:col-span-7">
          <ProductVisual
            imageUrl={product.imageUrl}
            motif={product.visualMotif}
            alt={product.name}
            aspectClass="aspect-[4/3]"
          />
        </div>

        <div className="rounded-2xl border border-[#E2E3EE] bg-white p-6 sm:p-8 lg:col-span-5 lg:sticky lg:top-24">
          <div className="flex items-center gap-2 text-xs text-[#6E6D82]">
            {shop && (
              <>
                <button
                  type="button"
                  onClick={() => navigate(`/shops/${shop.id}`)}
                  className="font-semibold text-[#171625] hover:text-[#584AB7] hover:underline cursor-pointer"
                >
                  {shop.name}
                </button>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span
              className={
                product.productType === 'Made-to-Order'
                  ? 'font-semibold text-[#A37200]'
                  : 'font-semibold text-[#1F7A4D]'
              }
            >
              {product.productType}
            </span>
          </div>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#171625] sm:text-3xl">
            {product.name}
          </h1>

          <div className="mt-3 flex items-baseline gap-2.5">
            <span className="text-2xl font-bold text-[#171625] tabular-nums">
              ${product.price.toFixed(2)}
            </span>
            <span className="text-xs text-[#6E6D82]">
              / {product.unitLabel}
            </span>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[#57566B]">
            {product.fullDescription}
          </p>

          {product.productType === 'Ready-Made' ? (
            <div className="mt-6 rounded-xl border border-[#E5E6F0] bg-[#F8F8FB] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1F7A4D]">
                <PackageCheck className="h-4 w-4" />
                <span>Ready-Made Shelf Availability</span>
              </div>
              <p className="mt-1.5 text-sm text-[#3D3C4E] tabular-nums">
                {isOutOfStock
                  ? 'Sold out for today.'
                  : `${product.stockCount} available · ${product.batchBakedAt}`}
              </p>
            </div>
          ) : (
            <div className="mt-6 space-y-4">
              <div className="rounded-xl border border-[#E5E6F0] bg-[#F8F8FB] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#A37200]">
                  <Clock className="h-4 w-4" />
                  <span>
                    Made-to-Order · {product.leadTimeHours}h preparation
                  </span>
                </div>
                {product.recipe && product.recipe.length > 0 && (
                  <div className="mt-2.5 border-t border-[#E5E6F0] pt-2.5">
                    <p className="text-xs font-medium text-[#57566B]">
                      Prepared using:
                    </p>
                    <ul className="mt-1.5 space-y-1 text-xs text-[#3D3C4E]">
                      {product.recipe.map((ing) => (
                        <li
                          key={ing.materialId}
                          className="flex justify-between gap-2"
                        >
                          <span>{ing.materialName}</span>
                          <span className="tabular-nums text-[#6E6D82]">
                            {ing.quantityPerUnit} {ing.unit}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="pdp-custom-note"
                  className="block text-xs font-medium text-[#3D3C4E]"
                >
                  {product.customizablePrompt || 'Custom preparation note'}
                </label>
                <textarea
                  id="pdp-custom-note"
                  rows={2}
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="Enter preferences, message, or preparation instructions..."
                  className="mt-1.5 w-full rounded-lg border border-[#D4D5E2] bg-white px-3 py-2 text-sm text-[#171625] focus:border-[#584AB7] focus:outline-none"
                />
              </div>
            </div>
          )}

          <div className="mt-6 space-y-3 border-t border-[#ECEDF4] pt-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#3D3C4E]">
                Quantity
              </span>
              <div className="inline-flex items-center rounded-lg border border-[#D4D5E2] bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="px-3 py-2 text-[#3D3C4E] hover:bg-[#F3F2FC] cursor-pointer"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-10 text-center text-sm font-semibold tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) =>
                      product.productType === 'Ready-Made' &&
                      product.stockCount !== undefined
                        ? Math.min(product.stockCount, q + 1)
                        : q + 1
                    )
                  }
                  aria-label="Increase quantity"
                  className="px-3 py-2 text-[#3D3C4E] hover:bg-[#F3F2FC] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                disabled={unavailable}
                onClick={handlePlaceOrderClick}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#584AB7] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#473A9E] whitespace-nowrap cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span>
                  {unavailable ? 'Unavailable' : `Place Order · $${lineTotal}`}
                </span>
                {!unavailable && (
                  <ArrowRight className="h-4 w-4 text-[#F9D448] shrink-0" />
                )}
              </button>

              <button
                type="button"
                disabled={unavailable}
                onClick={handleAddToCart}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#D4D5E2] bg-white px-4 py-2.5 text-sm font-medium text-[#171625] transition-colors hover:border-[#584AB7] hover:bg-[#F7F6FE] hover:text-[#584AB7] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {addedToCart ? (
                  <Check className="h-4 w-4 text-[#1F7A4D]" />
                ) : (
                  <ShoppingBag className="h-4 w-4 text-[#584AB7]" />
                )}
                <span>{addedToCart ? 'Added to Cart' : 'Add to Cart'}</span>
              </button>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between text-xs">
            {shop && (
              <button
                type="button"
                onClick={() => navigate(`/shops/${shop.id}`)}
                className="inline-flex items-center gap-1 text-[#57566B] hover:text-[#171625] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to {shop.name}</span>
              </button>
            )}

            {currentUser ? (
              <button
                type="button"
                onClick={() => navigate('/cart')}
                className="font-semibold text-[#584AB7] hover:underline cursor-pointer"
              >
                View Cart
              </button>
            ) : (
              addedToCart && (
                <button
                  type="button"
                  onClick={() => navigate('/cart')}
                  className="font-semibold text-[#584AB7] hover:underline cursor-pointer"
                >
                  Open Cart
                </button>
              )
            )}
          </div>
        </div>
      </div>
      <AuthPromptModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        onSuccess={() => startDirectCheckout(product.id, quantity, customNote)}
      />
    </div>
  );
}
