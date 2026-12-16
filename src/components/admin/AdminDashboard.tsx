import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  DollarSign,
} from 'lucide-react';
import {
  calculateProducibleCapacity,
  useMarketplace,
} from '../../context/MarketplaceContext';

export function AdminDashboard() {
  const {
    primaryShopId,
    shops,
    orders,
    products,
    rawMaterials,
    productionTasks,
    navigate,
  } = useMarketplace();

  const shop = shops.find((s) => s.id === primaryShopId);
  const bakeryOrders = orders.filter((o) => o.shopId === primaryShopId);
  const bakeryProducts = products.filter((p) => p.shopId === primaryShopId);
  const bakeryMaterials = rawMaterials.filter(
    (m) => m.shopId === primaryShopId
  );
  const bakeryTasks = productionTasks.filter(
    (t) => t.shopId === primaryShopId
  );

  const totalRevenue = bakeryOrders.reduce((s, o) => s + o.totalAmount, 0);
  const activeOrders = bakeryOrders.filter((o) => o.status !== 'Picked Up');
  const lowFinishedProducts = bakeryProducts.filter(
    (p) =>
      p.productType === 'Ready-Made' &&
      (p.stockCount ?? 0) <= (p.lowStockThreshold ?? 5)
  );
  const lowRawMaterials = bakeryMaterials.filter(
    (m) => m.quantity <= m.parLevel
  );
  const openTasks = bakeryTasks.filter((t) => t.status !== 'Completed');
  const upcomingPickups = bakeryOrders
    .filter((o) => o.status !== 'Picked Up')
    .slice(0, 4);

  const rawConstrainedGoods = bakeryProducts.filter((p) => {
    if (p.productType !== 'Ready-Made') return false;
    const cap = calculateProducibleCapacity(p, bakeryMaterials);
    return cap.hasRecipe && cap.maxUnits <= 5;
  });

  const alertRows = [
    ...lowFinishedProducts.map((p) => {
      const cap = calculateProducibleCapacity(p, bakeryMaterials);
      return {
        id: `fg-${p.id}`,
        title: p.name,
        detail: cap.hasRecipe
          ? `Counter · Can bake ${cap.maxUnits} from raw stock`
          : `Counter · Par ${p.lowStockThreshold}`,
        value: `${p.stockCount} left`,
        tone: 'text-[#A37200]',
      };
    }),
    ...lowRawMaterials.map((m) => ({
      id: `rm-${m.id}`,
      title: m.name,
      detail: `Raw Ingredient · Par ${m.parLevel} ${m.unit}`,
      value: `${m.quantity} ${m.unit}`,
      tone: 'text-[#B91C1C]',
    })),
    ...rawConstrainedGoods
      .filter((p) => !lowFinishedProducts.some((l) => l.id === p.id))
      .map((p) => {
        const cap = calculateProducibleCapacity(p, bakeryMaterials);
        return {
          id: `cap-${p.id}`,
          title: p.name,
          detail: `Limited by ${cap.limitingMaterial?.name || 'raw stock'}`,
          value: `${cap.maxUnits} buildable`,
          tone: 'text-[#B91C1C]',
        };
      }),
  ].slice(0, 4);

  const totalAlertCount = lowFinishedProducts.length + lowRawMaterials.length;

  return (
    <div className="space-y-6">
      {/* Compact Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171625]">
            {shop?.name || 'The Daily Crumb Bakery'}
          </h1>
          <p className="mt-0.5 text-sm text-[#57566B]">
            Geteasily Seller overview — orders, raw-material-backed stock, and pickups.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/admin/orders')}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#584AB7] px-4 py-2 text-xs font-medium text-white hover:bg-[#473A9E] self-start cursor-pointer"
        >
          <span>Manage Orders</span>
          <ArrowRight className="h-3.5 w-3.5 text-[#F9D448]" />
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <div className="rounded-xl border border-[#E2E3EE] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#6E6D82]">
            <span>Active Orders</span>
            <ClipboardCheck className="h-4 w-4 text-[#584AB7]" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#171625] tabular-nums">
            {activeOrders.length}
          </p>
          <p className="mt-1 text-xs text-[#6E6D82] tabular-nums">
            {bakeryOrders.length} total orders
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E3EE] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#6E6D82]">
            <span>Order Volume</span>
            <DollarSign className="h-4 w-4 text-[#1F7A4D]" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#171625] tabular-nums">
            ${totalRevenue.toFixed(2)}
          </p>
          <p className="mt-1 text-xs text-[#6E6D82]">
            Counter &amp; custom
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E3EE] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#6E6D82]">
            <span>Low-Stock Alerts</span>
            <AlertTriangle className="h-4 w-4 text-[#D99B00]" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#171625] tabular-nums">
            {totalAlertCount}
          </p>
          <p className="mt-1 text-xs text-[#6E6D82] tabular-nums">
            {lowFinishedProducts.length} counter · {lowRawMaterials.length} raw
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E3EE] bg-white p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[#6E6D82]">
            <span>Production Queue</span>
            <CalendarClock className="h-4 w-4 text-[#584AB7]" />
          </div>
          <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#171625] tabular-nums">
            {openTasks.length}
          </p>
          <p className="mt-1 text-xs text-[#6E6D82]">
            Active bake tasks
          </p>
        </div>
      </div>

      {/* Main Operational Grid — Zero Horizontal Scroll */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-xl border border-[#E2E3EE] bg-white lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#ECEDF4] px-5 py-3.5">
            <h2 className="text-base font-semibold text-[#171625]">
              Recent Shop Orders
            </h2>
            <button
              type="button"
              onClick={() => navigate('/admin/orders')}
              className="text-xs font-semibold text-[#584AB7] hover:underline cursor-pointer"
            >
              View all
            </button>
          </div>
          <div className="divide-y divide-[#F0F1F7]">
            {bakeryOrders.slice(0, 4).map((order) => (
              <div
                key={order.id}
                className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-[#F8F8FB]/70"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono-tabular text-xs font-semibold text-[#584AB7]">
                      {order.orderNumber}
                    </span>
                    <span className="text-sm font-medium text-[#171625] truncate">
                      {order.customerName}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[#6E6D82]">
                    {order.pickupDate} · {order.pickupSlot}
                  </p>
                </div>

                <div className="flex items-center gap-4 shrink-0 text-right">
                  <span
                    className={`hidden sm:inline text-xs font-semibold ${
                      order.status === 'Ready for Pickup'
                        ? 'text-[#1F7A4D]'
                        : order.status === 'Picked Up'
                        ? 'text-[#6E6D82]'
                        : 'text-[#A37200]'
                    }`}
                  >
                    {order.status}
                  </span>
                  <span className="text-sm font-semibold text-[#171625] tabular-nums w-16 text-right">
                    ${order.totalAmount.toFixed(2)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-[#E2E3EE] bg-white lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#ECEDF4] px-5 py-3.5">
            <h2 className="text-base font-semibold text-[#171625]">
              Inventory Alerts
            </h2>
            <button
              type="button"
              onClick={() => navigate('/admin/inventory')}
              className="text-xs font-semibold text-[#584AB7] hover:underline cursor-pointer"
            >
              Open inventory
            </button>
          </div>
          <div className="divide-y divide-[#F0F1F7] px-5">
            {alertRows.length === 0 ? (
              <div className="py-10 text-center text-sm text-[#57566B]">
                <CheckCircle2 className="mx-auto h-6 w-6 text-[#1F7A4D]" />
                <p className="mt-2 font-medium text-[#171625]">
                  All counter goods and raw materials are healthy
                </p>
              </div>
            ) : (
              alertRows.map((row) => (
                <div
                  key={row.id}
                  className="flex items-center justify-between gap-3 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#171625] truncate">
                      {row.title}
                    </p>
                    <p className="text-xs text-[#6E6D82] truncate">
                      {row.detail}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 ${row.tone}`}
                  >
                    {row.value}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Bottom Operational Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#E2E3EE] bg-white">
          <div className="flex items-center justify-between border-b border-[#ECEDF4] px-5 py-3.5">
            <h2 className="text-base font-semibold text-[#171625]">
              Production Activity
            </h2>
            <button
              type="button"
              onClick={() => navigate('/admin/production')}
              className="text-xs font-semibold text-[#584AB7] hover:underline cursor-pointer"
            >
              Production board
            </button>
          </div>
          <div className="divide-y divide-[#F0F1F7] px-5">
            {bakeryTasks.slice(0, 3).map((task) => (
              <div
                key={task.id}
                className="flex items-center justify-between gap-3 py-3.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#171625] truncate">
                    <span className="font-mono-tabular text-xs font-semibold text-[#584AB7] mr-2">
                      {task.taskCode}
                    </span>
                    {task.quantity}× {task.productName}
                  </p>
                  <p className="mt-0.5 text-xs text-[#6E6D82] truncate">
                    {task.scheduledWindow}
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                    task.status === 'Completed'
                      ? 'text-[#1F7A4D]'
                      : task.status === 'In Progress'
                      ? 'text-[#A37200]'
                      : 'text-[#57566B]'
                  }`}
                >
                  {task.status}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-[#E2E3EE] bg-white">
          <div className="flex items-center justify-between border-b border-[#ECEDF4] px-5 py-3.5">
            <h2 className="text-base font-semibold text-[#171625]">
              Upcoming Pickups
            </h2>
            <button
              type="button"
              onClick={() => navigate('/admin/pickup')}
              className="text-xs font-semibold text-[#584AB7] hover:underline cursor-pointer"
            >
              Full schedule
            </button>
          </div>
          <div className="divide-y divide-[#F0F1F7] px-5">
            {upcomingPickups.length === 0 ? (
              <p className="py-8 text-center text-sm text-[#57566B]">
                No pending pickups scheduled.
              </p>
            ) : (
              upcomingPickups.map((order) => (
                <div
                  key={order.id}
                  className="flex items-center justify-between gap-3 py-3.5"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#171625] truncate">
                      {order.customerName}{' '}
                      <span className="font-mono-tabular text-xs text-[#6E6D82]">
                        ({order.orderNumber})
                      </span>
                    </p>
                    <p className="text-xs text-[#6E6D82]">
                      {order.pickupDate} · {order.pickupSlot}
                    </p>
                  </div>
                  <span
                    className={`text-xs font-semibold whitespace-nowrap shrink-0 ${
                      order.status === 'Ready for Pickup'
                        ? 'text-[#1F7A4D]'
                        : 'text-[#A37200]'
                    }`}
                  >
                    {order.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
