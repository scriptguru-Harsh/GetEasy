import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Package,
  RotateCcw,
  Search,
  Store,
} from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { Order, OrderStatus } from '../../types/marketplace';
import { ProductVisual } from '../common/ProductVisual';

const STATUS_TABS: ('All' | OrderStatus)[] = [
  'All',
  'Pending',
  'In Production',
  'Ready for Pickup',
  'Picked Up',
];

const STATUS_TEXT_COLOR: Record<OrderStatus, string> = {
  Pending: 'text-[#A37200]',
  'In Production': 'text-[#584AB7]',
  'Ready for Pickup': 'text-[#1F7A4D]',
  'Picked Up': 'text-[#6E6D82]',
};

export function MyOrdersView() {
  const { orders, products, addToCart, showToast, navigate } = useMarketplace();

  const [statusFilter, setStatusFilter] = useState<'All' | OrderStatus>('All');
  const [shopFilter, setShopFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const statusCounts = useMemo(() => {
    const counts: Record<'All' | OrderStatus, number> = {
      All: orders.length,
      Pending: 0,
      'In Production': 0,
      'Ready for Pickup': 0,
      'Picked Up': 0,
    };
    orders.forEach((o) => {
      counts[o.status] += 1;
    });
    return counts;
  }, [orders]);

  const orderShops = useMemo(() => {
    const map = new Map<string, string>();
    orders.forEach((o) => {
      if (!map.has(o.shopId)) map.set(o.shopId, o.shopName);
    });
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [orders]);

  const visibleOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (statusFilter !== 'All' && order.status !== statusFilter) {
        return false;
      }
      if (shopFilter !== 'All' && order.shopId !== shopFilter) {
        return false;
      }
      if (q) {
        const matches =
          order.orderNumber.toLowerCase().includes(q) ||
          order.shopName.toLowerCase().includes(q) ||
          order.items.some((i) => i.productName.toLowerCase().includes(q));
        if (!matches) return false;
      }
      return true;
    });
  }, [orders, statusFilter, shopFilter, searchQuery]);

  const hasActiveFilters =
    statusFilter !== 'All' ||
    shopFilter !== 'All' ||
    searchQuery.trim() !== '';

  const resetFilters = () => {
    setStatusFilter('All');
    setShopFilter('All');
    setSearchQuery('');
  };

  const handleReorder = (order: Order) => {
    let added = 0;
    order.items.forEach((item) => {
      const prod = products.find((p) => p.id === item.productId);
      if (prod && prod.isAvailable) {
        addToCart(prod.id, item.quantity, item.customNote);
        added += 1;
      }
    });
    if (added > 0) {
      showToast(`Added items from ${order.orderNumber} to cart`);
      navigate('/cart');
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-12">
      {/* Simple Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-[#171625]">
          My Orders
        </h1>
        <p className="mt-1 text-sm text-[#57566B]">
          See your recent orders, current status, and pickup times.
        </p>
      </div>

      {/* Simple Filters */}
      <div className="mt-6 space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6E6D82]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by item, shop, or order #..."
              aria-label="Search orders"
              className="w-full rounded-lg border border-[#D4D5E2] bg-white py-2 pl-9 pr-3 text-sm text-[#171625] placeholder:text-[#8E8DA0] focus:border-[#584AB7] focus:outline-none"
            />
          </div>

          <select
            aria-label="Filter by shop"
            value={shopFilter}
            onChange={(e) => setShopFilter(e.target.value)}
            className="rounded-lg border border-[#D4D5E2] bg-white px-3 py-2 text-sm text-[#171625] focus:border-[#584AB7] focus:outline-none cursor-pointer sm:w-52"
          >
            <option value="All">All Shops</option>
            {orderShops.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#EFEFF7] p-1">
            {STATUS_TABS.map((st) => {
              const active = statusFilter === st;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-[#584AB7] font-semibold shadow-sm'
                      : 'text-[#57566B] hover:text-[#171625]'
                  }`}
                >
                  <span>{st}</span>
                  <span className="tabular-nums text-[11px] opacity-75">
                    {statusCounts[st]}
                  </span>
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#584AB7] hover:underline cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Simple Orders List */}
      {visibleOrders.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-[#E2E3EE] bg-white p-12 text-center">
          <Package className="mx-auto h-8 w-8 text-[#7A798E]" />
          <p className="mt-3 text-base font-semibold text-[#171625]">
            No orders found
          </p>
          <p className="mt-1 text-sm text-[#57566B]">
            {hasActiveFilters
              ? 'Try clearing your filters to see all orders.'
              : 'Browse local shops to place your first order.'}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="rounded-lg border border-[#D4D5E2] px-4 py-2 text-xs font-medium text-[#171625] hover:border-[#584AB7] cursor-pointer"
              >
                Clear Filters
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/shops')}
              className="rounded-lg bg-[#584AB7] px-5 py-2 text-xs font-medium text-white hover:bg-[#473A9E] cursor-pointer"
            >
              Browse Shops
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-3.5">
          {visibleOrders.map((order) => {
            const firstItem = order.items[0];
            const firstProd = firstItem
              ? products.find((p) => p.id === firstItem.productId)
              : undefined;
            const extraCount = order.items.length - 1;

            return (
              <article
                key={order.id}
                className="flex flex-col gap-4 rounded-xl border border-[#E2E3EE] bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                {/* Left: Item Image + Essential Details */}
                <div className="flex items-start gap-4 min-w-0">
                  <button
                    type="button"
                    onClick={() =>
                      firstProd
                        ? navigate(`/product/${firstProd.id}`)
                        : navigate(`/shops/${order.shopId}`)
                    }
                    className="h-20 w-24 shrink-0 overflow-hidden rounded-lg border border-[#ECECF4] bg-[#F8F8FB] cursor-pointer"
                  >
                    {firstProd ? (
                      <ProductVisual
                        imageUrl={firstProd.imageUrl}
                        motif={firstProd.visualMotif}
                        alt={firstItem.productName}
                        aspectClass="h-full w-full"
                        compact
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[#8E8DA0]">
                        <Package className="h-5 w-5" />
                      </div>
                    )}
                  </button>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`font-semibold ${STATUS_TEXT_COLOR[order.status]}`}
                      >
                        {order.status}
                      </span>
                      <span className="text-[#B6B5C6]" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono-tabular text-[#6E6D82]">
                        {order.orderNumber}
                      </span>
                    </div>

                    <h2 className="mt-1 text-base font-semibold text-[#171625] leading-snug">
                      {firstItem ? (
                        <button
                          type="button"
                          onClick={() =>
                            firstProd && navigate(`/product/${firstProd.id}`)
                          }
                          className="text-left hover:text-[#584AB7] hover:underline cursor-pointer"
                        >
                          <span className="tabular-nums">
                            {firstItem.quantity}×
                          </span>{' '}
                          {firstItem.productName}
                          {extraCount > 0 && (
                            <span className="ml-1.5 font-normal text-sm text-[#6E6D82]">
                              +{extraCount} more
                            </span>
                          )}
                        </button>
                      ) : (
                        order.orderNumber
                      )}
                    </h2>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#57566B]">
                      <button
                        type="button"
                        onClick={() => navigate(`/shops/${order.shopId}`)}
                        className="inline-flex items-center gap-1 font-medium text-[#444358] hover:text-[#584AB7] hover:underline cursor-pointer"
                      >
                        <Store className="h-3.5 w-3.5 text-[#584AB7]" />
                        <span>{order.shopName}</span>
                      </button>

                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3.5 w-3.5 text-[#6E6D82]" />
                        <span>
                          {order.pickupDate} · {order.pickupSlot}
                        </span>
                      </span>
                    </div>

                    {firstItem?.customNote && (
                      <p className="mt-1 text-xs text-[#6E6D82] truncate max-w-md">
                        Note: {firstItem.customNote}
                      </p>
                    )}
                  </div>
                </div>

                {/* Right: Price & Quick Action */}
                <div className="flex items-center justify-between gap-4 border-t border-[#F0F0F7] pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0 shrink-0">
                  <p className="text-base font-bold text-[#171625] tabular-nums">
                    ${order.totalAmount.toFixed(2)}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleReorder(order)}
                    className="text-xs font-semibold text-[#584AB7] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Order again
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
