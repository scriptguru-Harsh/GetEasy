import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { Order } from '../../types/marketplace';
import { AuthPromptModal } from '../auth/AuthPromptModal';
import { ProductVisual } from '../common/ProductVisual';

export function CartPage() {
  const {
    cart,
    products,
    shops,
    cartSubtotal,
    updateCartQuantity,
    removeFromCart,
    clearDirectCheckout,
    navigate,
  } = useMarketplace();

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#171625]">
            Shopping Cart
          </h1>
          <p className="mt-1 text-sm text-[#57566B]">
            Review items from participating local shops before choosing your pickup window.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/marketplace')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#584AB7] hover:underline cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Continue shopping</span>
        </button>
      </div>

      {cart.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-[#E2E3EE] bg-white p-12 text-center">
          <ShoppingBag className="mx-auto h-9 w-9 text-[#7A798E]" />
          <h2 className="mt-4 text-lg font-semibold text-[#171625]">
            Your cart is empty
          </h2>
          <p className="mt-1.5 text-sm text-[#57566B]">
            Explore independent shops on Geteasily to add Ready-Made items or Made-to-Order pieces.
          </p>
          <button
            type="button"
            onClick={() => navigate('/shops')}
            className="mt-6 rounded-lg bg-[#584AB7] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#473A9E] cursor-pointer"
          >
            Browse Shops
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            {cart.map((item) => {
              const product = products.find((p) => p.id === item.productId);
              const shop = shops.find((s) => s.id === item.shopId);
              if (!product) return null;

              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-4 rounded-xl border border-[#E2E3EE] bg-white p-4 sm:flex-row sm:items-center"
                >
                  <button
                    type="button"
                    onClick={() => navigate(`/product/${product.id}`)}
                    className="h-24 w-full sm:w-32 shrink-0 overflow-hidden rounded-lg cursor-pointer"
                  >
                    <ProductVisual
                      imageUrl={product.imageUrl}
                      motif={product.visualMotif}
                      alt={product.name}
                      aspectClass="h-full w-full"
                    />
                  </button>

                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#6E6D82]">
                          {shop?.name} · {product.productType}
                        </p>
                        <button
                          type="button"
                          onClick={() => navigate(`/product/${product.id}`)}
                          className="mt-0.5 text-left text-base font-semibold text-[#171625] hover:text-[#584AB7] hover:underline cursor-pointer"
                        >
                          {product.name}
                        </button>
                        {item.customNote && (
                          <p className="mt-1 text-xs text-[#8C5222] bg-[#FAF6F0] rounded px-2 py-1 inline-block">
                            Note: {item.customNote}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.id)}
                        aria-label={`Remove ${product.name}`}
                        className="rounded-md p-1.5 text-[#7A798E] hover:bg-[#FDF2F2] hover:text-[#B42318] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-4 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-lg border border-[#D4D5E2]">
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.id, -1)}
                          aria-label="Decrease quantity"
                          className="px-2.5 py-1.5 text-[#3D3C4E] hover:bg-[#F3F2FC] cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center text-xs font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQuantity(item.id, 1)}
                          aria-label="Increase quantity"
                          className="px-2.5 py-1.5 text-[#3D3C4E] hover:bg-[#F3F2FC] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <p className="text-base font-semibold text-[#171625] tabular-nums">
                        ${(product.price * item.quantity).toFixed(2)}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <aside className="rounded-xl border border-[#E2E3EE] bg-white p-6 h-fit lg:col-span-4">
            <h2 className="text-lg font-semibold text-[#171625]">
              Order Summary
            </h2>
            <div className="mt-4 space-y-2 border-b border-[#ECEDF4] pb-4 text-sm">
              <div className="flex justify-between text-[#57566B]">
                <span>Items Subtotal</span>
                <span className="tabular-nums font-medium text-[#171625]">
                  ${cartSubtotal.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-[#57566B]">
                <span>Local Pickup Fee</span>
                <span className="font-medium text-[#1F7A4D]">Free</span>
              </div>
            </div>
            <div className="mt-4 flex justify-between text-base font-bold text-[#171625]">
              <span>Estimated Total</span>
              <span className="tabular-nums">${cartSubtotal.toFixed(2)}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                clearDirectCheckout();
                navigate('/checkout');
              }}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#584AB7] px-5 py-3 text-sm font-medium text-white hover:bg-[#473A9E] cursor-pointer"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="h-4 w-4 text-[#F9D448]" />
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}

export function CheckoutPage() {
  const {
    cart,
    directCheckoutItem,
    products,
    shops,
    currentUser,
    placeCartOrder,
    checkoutDraft,
    setCheckoutDraft,
    navigate,
  } = useMarketplace();

  const checkoutItems = directCheckoutItem ? [directCheckoutItem] : cart;
  const checkoutSubtotal = checkoutItems.reduce((sum, item) => {
    const prod = products.find((p) => p.id === item.productId);
    return sum + (prod ? prod.price * item.quantity : 0);
  }, 0);

  const [customerName, setCustomerName] = useState(currentUser?.name || '');
  const [customerEmail, setCustomerEmail] = useState(currentUser?.email || '');
  const [customerPhone, setCustomerPhone] = useState(
    checkoutDraft.customerPhone || (currentUser ? '(555) 234-8910' : '')
  );
  const [pickupDate, setPickupDate] = useState(checkoutDraft.pickupDate);
  const [pickupSlot, setPickupSlot] = useState(checkoutDraft.pickupSlot);
  const [notes, setNotes] = useState(checkoutDraft.notes);
  const [formError, setFormError] = useState<string | null>(null);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [confirmedOrders, setConfirmedOrders] = useState<Order[] | null>(null);

  useEffect(() => {
    if (currentUser) {
      setCustomerName((prev) => prev || currentUser.name);
      setCustomerEmail((prev) => prev || currentUser.email);
      setCustomerPhone((prev) => prev || '(555) 234-8910');
    }
  }, [currentUser]);

  useEffect(() => {
    if (directCheckoutItem) {
      setConfirmedOrders(null);
    }
  }, [directCheckoutItem]);

  if (confirmedOrders && confirmedOrders.length > 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="rounded-2xl border border-[#E2E3EE] bg-white p-6 sm:p-10">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EDF7F1] text-[#1F7A4D]">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#171625]">
                Pickup Order Confirmed
              </h1>
              <p className="text-sm text-[#57566B]">
                Your order details and pickup schedule have been sent to the shop.
              </p>
            </div>
          </div>

          <div className="mt-6 space-y-4">
            {confirmedOrders.map((order) => {
              const shop = shops.find((s) => s.id === order.shopId);
              return (
                <div
                  key={order.id}
                  className="rounded-xl border border-[#E5E6F0] bg-[#F8F8FB] p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E6F0] pb-3">
                    <div>
                      <p className="text-xs font-mono font-semibold text-[#584AB7]">
                        {order.orderNumber}
                      </p>
                      <h2 className="text-base font-semibold text-[#171625]">
                        {order.shopName}
                      </h2>
                    </div>
                    <span className="text-base font-bold text-[#171625] tabular-nums">
                      ${order.totalAmount.toFixed(2)}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-2 text-xs text-[#444358] sm:grid-cols-2">
                    <div className="inline-flex items-center gap-1.5">
                      <CalendarClock className="h-3.5 w-3.5 text-[#584AB7]" />
                      <span>
                        {order.pickupDate} · {order.pickupSlot}
                      </span>
                    </div>
                    {shop && (
                      <div className="inline-flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#584AB7]" />
                        <span>{shop.address}</span>
                      </div>
                    )}
                  </div>

                  <ul className="mt-3 space-y-1.5 border-t border-[#E5E6F0] pt-3 text-sm">
                    {order.items.map((oi) => (
                      <li
                        key={`${order.id}-${oi.productId}`}
                        className="flex justify-between gap-3"
                      >
                        <span className="text-[#171625]">
                          <span className="font-semibold tabular-nums">
                            {oi.quantity}×
                          </span>{' '}
                          {oi.productName}
                        </span>
                        <span className="font-medium tabular-nums text-[#3D3C4E]">
                          ${(oi.unitPrice * oi.quantity).toFixed(2)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[#ECEDF4] pt-6">
            <button
              type="button"
              onClick={() => navigate('/marketplace')}
              className="rounded-lg bg-[#584AB7] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#473A9E] cursor-pointer"
            >
              Continue Shopping
            </button>
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="rounded-lg border border-[#D4D5E2] bg-white px-5 py-2.5 text-sm font-medium text-[#171625] hover:border-[#584AB7] hover:text-[#584AB7] cursor-pointer"
            >
              Sign in / Create Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (checkoutItems.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-[#171625]">
          No items selected for checkout
        </h1>
        <p className="mt-2 text-sm text-[#57566B]">
          Select an item from a local shop to choose your pickup details and timing.
        </p>
        <button
          type="button"
          onClick={() => navigate('/marketplace')}
          className="mt-5 rounded-lg bg-[#584AB7] px-5 py-2.5 text-sm font-medium text-white cursor-pointer"
        >
          Return to Marketplace
        </button>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!currentUser) {
      setCheckoutDraft({
        customerPhone,
        pickupDate,
        pickupSlot,
        notes,
      });
      setShowLoginModal(true);
      return;
    }

    if (!customerName.trim() || !customerEmail.trim() || !customerPhone.trim()) {
      setFormError('Please fill in your full name, email address, and phone number.');
      return;
    }

    const created = await placeCartOrder(
      {
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        pickupDate,
        pickupSlot,
        notes: notes.trim() || undefined,
      },
      directCheckoutItem ? [directCheckoutItem] : undefined
    );

    if (created.length > 0) {
      setCheckoutDraft({
        customerPhone: '',
        pickupDate: 'Dec 10, 2026',
        pickupSlot: '10:00 – 11:00',
        notes: '',
      });
      navigate('/my-orders');
    } else {
      setFormError('Could not place your order. Please try again.');
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-12">
      <button
        type="button"
        onClick={() => {
          if (directCheckoutItem) {
            navigate(`/product/${directCheckoutItem.productId}`);
          } else if (currentUser) {
            navigate('/cart');
          } else {
            navigate('/marketplace');
          }
        }}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57566B] hover:text-[#171625] cursor-pointer"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>
          {directCheckoutItem
            ? 'Back to Product Details'
            : currentUser
              ? 'Back to Cart'
              : 'Back to Marketplace'}
        </span>
      </button>

      <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#171625]">
        Pickup Checkout
      </h1>
      <p className="mt-1 text-sm text-[#57566B]">
        Confirm your contact details and preferred local pickup window.
      </p>

      <form
        noValidate
        onSubmit={handleSubmit}
        className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12"
      >
        <div className="space-y-5 rounded-xl border border-[#E2E3EE] bg-white p-6 lg:col-span-7">
          <h2 className="text-lg font-semibold text-[#171625]">
            Customer &amp; Pickup Details
          </h2>

          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-[#F0C6C6] bg-[#FDF4F4] px-3.5 py-2.5 text-xs text-[#991B1B]"
            >
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#3D3C4E]">
              Full Name
            </label>
            <input
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Enter your full name"
              className="mt-1 w-full rounded-lg border border-[#D4D5E2] px-3 py-2 text-sm focus:border-[#584AB7] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#3D3C4E]">
                Email Address
              </label>
              <input
                type="email"
                required
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="you@example.com"
                className="mt-1 w-full rounded-lg border border-[#D4D5E2] px-3 py-2 text-sm focus:border-[#584AB7] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3D3C4E]">
                Phone Number
              </label>
              <input
                type="tel"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="(555) 234-8910"
                className="mt-1 w-full rounded-lg border border-[#D4D5E2] px-3 py-2 text-sm focus:border-[#584AB7] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-[#3D3C4E]">
                Pickup Date
              </label>
              <select
                value={pickupDate}
                onChange={(e) => setPickupDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D4D5E2] bg-white px-3 py-2 text-sm focus:border-[#584AB7] focus:outline-none"
              >
                <option value="Dec 9, 2026">Today (Dec 9)</option>
                <option value="Dec 10, 2026">Tomorrow (Dec 10)</option>
                <option value="Dec 11, 2026">Friday (Dec 11)</option>
                <option value="Dec 12, 2026">Saturday (Dec 12)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#3D3C4E]">
                Pickup Window
              </label>
              <select
                value={pickupSlot}
                onChange={(e) => setPickupSlot(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#D4D5E2] bg-white px-3 py-2 text-sm focus:border-[#584AB7] focus:outline-none"
              >
                <option value="08:00 – 09:00">08:00 – 09:00</option>
                <option value="10:00 – 11:00">10:00 – 11:00</option>
                <option value="13:00 – 14:00">13:00 – 14:00</option>
                <option value="15:30 – 17:00">15:30 – 17:00</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#3D3C4E]">
              Pickup Instructions (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional pickup notes for the shop..."
              className="mt-1 w-full rounded-lg border border-[#D4D5E2] px-3 py-2 text-sm focus:border-[#584AB7] focus:outline-none"
            />
          </div>
        </div>

        <aside className="rounded-xl border border-[#E2E3EE] bg-white p-6 h-fit lg:col-span-5">
          <h2 className="text-lg font-semibold text-[#171625]">
            Items in Order ({checkoutItems.length})
          </h2>

          <ul className="mt-4 divide-y divide-[#ECEDF4]">
            {checkoutItems.map((item) => {
              const product = products.find((p) => p.id === item.productId);
              const shop = shops.find((s) => s.id === item.shopId);
              if (!product) return null;
              return (
                <li key={item.id} className="py-3 flex justify-between gap-3 text-sm">
                  <div>
                    <p className="font-medium text-[#171625]">
                      <span className="tabular-nums font-semibold">
                        {item.quantity}×
                      </span>{' '}
                      {product.name}
                    </p>
                    <p className="text-xs text-[#6E6D82]">
                      {shop?.name} · {product.productType}
                    </p>
                    {item.customNote && (
                      <p className="mt-1 text-xs text-[#8C5222]">
                        Note: {item.customNote}
                      </p>
                    )}
                  </div>
                  <span className="font-medium tabular-nums">
                    ${(product.price * item.quantity).toFixed(2)}
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="mt-4 flex justify-between border-t border-[#ECEDF4] pt-4 text-base font-bold text-[#171625]">
            <span>Order Total</span>
            <span className="tabular-nums">${checkoutSubtotal.toFixed(2)}</span>
          </div>

          <button
            type="submit"
            className="mt-6 w-full rounded-lg bg-[#584AB7] px-5 py-3 text-sm font-medium text-white hover:bg-[#473A9E] cursor-pointer"
          >
            Place Order
          </button>
        </aside>
      </form>
      <AuthPromptModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
      />
    </div>
  );
}
