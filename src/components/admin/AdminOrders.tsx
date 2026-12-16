import React, { useState } from 'react';
import { Search } from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { OrderStatus } from '../../types/marketplace';

const STATUSES: ('All' | OrderStatus)[] = [
  'All',
  'Pending',
  'In Production',
  'Ready for Pickup',
  'Picked Up',
];

export function AdminOrders() {
  const { primaryShopId, orders, updateOrderStatus } = useMarketplace();
  const [filter, setFilter] = useState<'All' | OrderStatus>('All');
  const [query, setQuery] = useState('');

  const bakeryOrders = orders.filter((o) => {
    if (o.shopId !== primaryShopId) return false;
    const matchesStatus = filter === 'All' || o.status === filter;
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      o.orderNumber.toLowerCase().includes(q) ||
      o.customerName.toLowerCase().includes(q) ||
      o.items.some((i) => i.productName.toLowerCase().includes(q));
    return matchesStatus && matchesQuery;
  });

  const getNextAction = (
    status: OrderStatus
  ): { label: string; next: OrderStatus } | null => {
    if (status === 'Pending')
      return { label: 'Start Production', next: 'In Production' };
    if (status === 'In Production')
      return { label: 'Mark Ready', next: 'Ready for Pickup' };
    if (status === 'Ready for Pickup')
      return { label: 'Complete Pickup', next: 'Picked Up' };
    return null;
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#171625]">
          Orders Management
        </h1>
        <p className="mt-1 text-sm text-[#57566B]">
          Advance Geteasily customer orders through production and counter pickup. Status changes sync immediately to Customer Orders.
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6E6D82]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search order # or customer..."
            className="w-full rounded-lg border border-[#D4D5E2] bg-white py-2 pl-9 pr-3 text-sm text-[#171625] focus:border-[#584AB7] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#EAEBF5] p-1">
          {STATUSES.map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === st
                  ? 'bg-white text-[#171625] shadow-sm'
                  : 'text-[#57566B] hover:text-[#171625]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-[#E2E3EE] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#ECEDF4] bg-[#F8F8FB] text-xs font-medium text-[#6E6D82]">
              <tr>
                <th className="px-5 py-3.5">Order</th>
                <th className="px-4 py-3.5">Customer</th>
                <th className="px-4 py-3.5">Items &amp; Type</th>
                <th className="px-4 py-3.5">Pickup Slot</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Total</th>
                <th className="px-5 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F1F7]">
              {bakeryOrders.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-12 text-center text-sm text-[#57566B]"
                  >
                    No orders match the current filter.
                  </td>
                </tr>
              ) : (
                bakeryOrders.map((order) => {
                  const action = getNextAction(order.status);
                  return (
                    <tr key={order.id} className="align-top hover:bg-[#F8F8FB]/70">
                      <td className="px-5 py-4 font-mono-tabular text-xs font-semibold text-[#584AB7]">
                        {order.orderNumber}
                        <p className="mt-0.5 font-sans font-normal text-[#6E6D82]">
                          {order.createdAt}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        <p className="font-medium text-[#171625]">
                          {order.customerName}
                        </p>
                        <p className="text-xs text-[#6E6D82]">
                          {order.customerPhone}
                        </p>
                      </td>
                      <td className="px-4 py-4 space-y-1.5 min-w-[240px]">
                        {order.items.map((item, idx) => (
                          <div key={idx}>
                            <p className="text-sm text-[#171625]">
                              <span className="font-semibold tabular-nums">
                                {item.quantity}×
                              </span>{' '}
                              {item.productName}
                            </p>
                            <p className="text-xs text-[#6E6D82]">
                              {item.productType}
                              {item.customNote ? ` · "${item.customNote}"` : ''}
                            </p>
                          </div>
                        ))}
                      </td>
                      <td className="px-4 py-4 text-xs text-[#444358] whitespace-nowrap">
                        <p className="font-medium">{order.pickupDate}</p>
                        <p className="text-[#6E6D82]">{order.pickupSlot}</p>
                      </td>
                      <td className="px-4 py-4 text-xs font-semibold whitespace-nowrap">
                        <span
                          className={
                            order.status === 'Ready for Pickup'
                              ? 'text-[#1F7A4D]'
                              : order.status === 'Picked Up'
                              ? 'text-[#6E6D82]'
                              : 'text-[#A37200]'
                          }
                        >
                          {order.status}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-right font-semibold text-[#171625] tabular-nums">
                        ${order.totalAmount.toFixed(2)}
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        {action ? (
                          <button
                            type="button"
                            onClick={() =>
                              updateOrderStatus(order.id, action.next)
                            }
                            className={`rounded-lg px-3 py-1.5 text-xs font-medium text-white cursor-pointer ${
                              action.next === 'Picked Up'
                                ? 'bg-[#1F7A4D] hover:bg-[#18603C]'
                                : 'bg-[#584AB7] hover:bg-[#473A9E]'
                            }`}
                          >
                            {action.label}
                          </button>
                        ) : (
                          <span className="text-xs text-[#6E6D82]">
                            Completed
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
