import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Check, Clock, ImagePlus, MapPin } from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { IMAGES, INITIAL_SHOPS } from '../../data/seedData';
import { ProductionStatus } from '../../types/marketplace';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';
import { ShopVisual } from '../common/ShopVisual';

export function AdminProductionTasks() {
  const { primaryShopId, productionTasks, updateProductionTaskStatus } =
    useMarketplace();
  const [filter, setFilter] = useState<'All' | ProductionStatus>('All');

  const tasks = productionTasks.filter(
    (t) =>
      t.shopId === primaryShopId &&
      (filter === 'All' || t.status === filter)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171625]">
            Production Tasks
          </h1>
          <p className="mt-1 text-sm text-[#57566B]">
            Preparation queue for custom Made-to-Order recipes and daily Ready-Made replenishment.
          </p>
        </div>

        <div className="inline-flex items-center rounded-lg bg-[#EAEBF5] p-1 self-start">
          {(['All', 'Queued', 'In Progress', 'Completed'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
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

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {tasks.map((task) => (
          <article
            key={task.id}
            className="flex flex-col justify-between rounded-xl border border-[#E2E3EE] bg-white p-5"
          >
            <div>
              <div className="flex items-center justify-between gap-2 text-xs text-[#6E6D82]">
                <span className="font-mono-tabular font-semibold text-[#584AB7]">
                  {task.taskCode}
                  {task.orderNumber ? ` · Order ${task.orderNumber}` : ''}
                </span>
                <span
                  className={`font-semibold ${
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

              <h2 className="mt-2 text-lg font-semibold text-[#171625]">
                {task.quantity}× {task.productName}
              </h2>

              <p className="mt-1 text-xs text-[#6E6D82]">
                {task.productType} · {task.scheduledWindow}
              </p>

              {task.bakerNotes && (
                <p className="mt-3 rounded-lg bg-[#F3F2FC] px-3 py-2 text-xs text-[#3D3C4E]">
                  {task.bakerNotes}
                </p>
              )}

              {task.recipeBreakdown.length > 0 && (
                <div className="mt-4 border-t border-[#ECEDF4] pt-3">
                  <p className="text-xs font-medium text-[#6E6D82]">
                    Allocated Raw Materials:
                  </p>
                  <ul className="mt-1.5 space-y-1 text-xs text-[#3D3C4E]">
                    {task.recipeBreakdown.map((ing) => (
                      <li
                        key={ing.materialId}
                        className="flex justify-between gap-2"
                      >
                        <span>{ing.materialName}</span>
                        <span className="tabular-nums font-medium">
                          {(ing.quantityPerUnit * task.quantity).toFixed(2)}{' '}
                          {ing.unit}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2 border-t border-[#ECEDF4] pt-4">
              {task.status === 'Queued' && (
                <button
                  type="button"
                  onClick={() =>
                    updateProductionTaskStatus(task.id, 'In Progress')
                  }
                  className="rounded-lg bg-[#584AB7] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#473A9E] cursor-pointer"
                >
                  Start Prep
                </button>
              )}
              {task.status === 'In Progress' && (
                <button
                  type="button"
                  onClick={() =>
                    updateProductionTaskStatus(task.id, 'Completed')
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#1F7A4D] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#18603C] cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Mark Completed</span>
                </button>
              )}
              {task.status === 'Completed' && (
                <span className="text-xs font-medium text-[#1F7A4D]">
                  Finished
                </span>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

const TIME_SLOTS = [
  '08:00 – 09:00',
  '10:00 – 11:00',
  '13:00 – 14:00',
  '15:30 – 17:00',
];

export function AdminPickupSchedule() {
  const { primaryShopId, orders, updateOrderStatus } = useMarketplace();
  const [selectedDay, setSelectedDay] = useState<'All' | 'Dec 9, 2026' | 'Dec 10, 2026'>('All');

  const bakeryOrders = orders.filter(
    (o) =>
      o.shopId === primaryShopId &&
      (selectedDay === 'All' || o.pickupDate === selectedDay)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171625]">
            Pickup Schedule
          </h1>
          <p className="mt-1 text-sm text-[#57566B]">
            Counter handoff windows for Geteasily pre-orders and custom items.
          </p>
        </div>

        <div className="inline-flex items-center rounded-lg bg-[#EAEBF5] p-1 self-start">
          {(
            [
              { value: 'All', label: 'All Dates' },
              { value: 'Dec 9, 2026', label: 'Today (Dec 9)' },
              { value: 'Dec 10, 2026', label: 'Tomorrow (Dec 10)' },
            ] as const
          ).map((d) => (
            <button
              key={d.value}
              type="button"
              onClick={() => setSelectedDay(d.value)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                selectedDay === d.value
                  ? 'bg-white text-[#171625] shadow-sm'
                  : 'text-[#57566B] hover:text-[#171625]'
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {TIME_SLOTS.map((slot) => {
          const slotOrders = bakeryOrders.filter((o) => o.pickupSlot === slot);
          return (
            <section
              key={slot}
              className="rounded-xl border border-[#E2E3EE] bg-white"
            >
              <div className="flex items-center justify-between border-b border-[#ECEDF4] bg-[#F8F8FB] px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-[#584AB7]" />
                  <h2 className="font-mono-tabular text-sm font-semibold text-[#171625]">
                    {slot}
                  </h2>
                </div>
                <span className="text-xs text-[#6E6D82] tabular-nums">
                  {slotOrders.length}{' '}
                  {slotOrders.length === 1 ? 'pickup' : 'pickups'}
                </span>
              </div>

              <div className="divide-y divide-[#F0F1F7] px-5">
                {slotOrders.length === 0 ? (
                  <p className="py-8 text-center text-xs text-[#6E6D82]">
                    No pickups scheduled in this window.
                  </p>
                ) : (
                  slotOrders.map((order) => (
                    <div
                      key={order.id}
                      className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <div className="flex items-center gap-2 text-xs text-[#6E6D82]">
                          <span className="font-mono-tabular font-semibold text-[#584AB7]">
                            {order.orderNumber}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            {order.pickupDate}
                          </span>
                        </div>
                        <p className="mt-1 text-sm font-semibold text-[#171625]">
                          {order.customerName}
                        </p>
                        <p className="text-xs text-[#57566B]">
                          {order.items
                            .map((i) => `${i.quantity}× ${i.productName}`)
                            .join(', ')}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {order.status === 'Ready for Pickup' ? (
                          <button
                            type="button"
                            onClick={() =>
                              updateOrderStatus(order.id, 'Picked Up')
                            }
                            className="rounded-lg bg-[#1F7A4D] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#18603C] cursor-pointer"
                          >
                            Complete Pickup
                          </button>
                        ) : order.status !== 'Picked Up' ? (
                          <button
                            type="button"
                            onClick={() =>
                              updateOrderStatus(order.id, 'Ready for Pickup')
                            }
                            className="rounded-lg border border-[#584AB7] px-3 py-1.5 text-xs font-medium text-[#584AB7] hover:bg-[#F3F2FC] cursor-pointer"
                          >
                            Mark Ready
                          </button>
                        ) : (
                          <span className="text-xs font-medium text-[#6E6D82]">
                            Picked Up
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export function AdminShopSettings() {
  const { primaryShopId, shops, updateShopSettings, showToast } = useMarketplace();
  const shop =
    shops.find((s) => s.id === primaryShopId) ?? shops[0] ?? INITIAL_SHOPS[0];

  const cardFileRef = useRef<HTMLInputElement | null>(null);
  const heroFileRef = useRef<HTMLInputElement | null>(null);

  const [name, setName] = useState(shop.name);
  const [tagline, setTagline] = useState(shop.tagline);
  const [story, setStory] = useState(shop.story);
  const [address, setAddress] = useState(shop.address);
  const [hours, setHours] = useState(shop.hours);
  const [sameDayCutoff, setSameDayCutoff] = useState(shop.sameDayCutoff);
  const [customOrderLeadHours, setCustomOrderLeadHours] = useState(
    String(shop.customOrderLeadHours)
  );
  const [isAcceptingOrders, setIsAcceptingOrders] = useState(
    shop.isAcceptingOrders
  );
  const [cardImageUrl, setCardImageUrl] = useState(shop.cardImageUrl);
  const [heroImageUrl, setHeroImageUrl] = useState(shop.heroImageUrl);

  useEffect(() => {
    setName(shop.name);
    setTagline(shop.tagline);
    setStory(shop.story);
    setAddress(shop.address);
    setHours(shop.hours);
    setSameDayCutoff(shop.sameDayCutoff);
    setCustomOrderLeadHours(String(shop.customOrderLeadHours));
    setIsAcceptingOrders(shop.isAcceptingOrders);
    setCardImageUrl(shop.cardImageUrl);
    setHeroImageUrl(shop.heroImageUrl);
  }, [shop]);

  const handleImagePick = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'card' | 'hero'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(
        file,
        target === 'hero' ? 1200 : 900,
        0.82
      );
      if (target === 'card') {
        setCardImageUrl(dataUrl);
      } else {
        setHeroImageUrl(dataUrl);
      }
      showToast('Shop photo updated — click Save Settings to publish');
    } catch {
      showToast('Could not read that image file. Try a JPG or PNG.');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateShopSettings(primaryShopId, {
      name: name.trim() || shop.name,
      tagline: tagline.trim() || shop.tagline,
      story: story.trim() || shop.story,
      address: address.trim() || shop.address,
      hours: hours.trim() || shop.hours,
      sameDayCutoff: sameDayCutoff.trim() || shop.sameDayCutoff,
      customOrderLeadHours: parseInt(customOrderLeadHours, 10) || 48,
      isAcceptingOrders,
      cardImageUrl: cardImageUrl.trim() || shop.cardImageUrl,
      heroImageUrl: heroImageUrl.trim() || shop.heroImageUrl,
    });
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[#171625]">
          Shop Settings
        </h1>
        <p className="mt-1 text-sm text-[#57566B]">
          Configure your Geteasily storefront profile, landing page imagery, pickup address, and order cutoff windows for {shop.name}.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-xl border border-[#E2E3EE] bg-white p-6"
      >
        <div className="flex items-center justify-between border-b border-[#ECEDF4] pb-4">
          <div>
            <p className="text-sm font-semibold text-[#171625]">
              Accepting Customer Orders
            </p>
            <p className="text-xs text-[#6E6D82]">
              Pause or resume storefront ordering on Geteasily.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isAcceptingOrders}
            onClick={() => setIsAcceptingOrders((v) => !v)}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer ${
              isAcceptingOrders ? 'bg-[#584AB7]' : 'bg-[#D4D5E2]'
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                isAcceptingOrders ? 'translate-x-6' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {/* Storefront Card & Hero Images */}
        <div className="grid grid-cols-1 gap-4 rounded-xl border border-[#ECEDF4] bg-[#F8F8FB] p-4 sm:grid-cols-2">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#171625]">
                Landing Page Shop Photo
              </p>
              <button
                type="button"
                onClick={() => cardFileRef.current?.click()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#584AB7] hover:underline cursor-pointer"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Upload</span>
              </button>
            </div>
            <input
              ref={cardFileRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleImagePick(e, 'card')}
              className="hidden"
            />
            <div className="aspect-[4/3] overflow-hidden rounded-lg border border-[#E2E3EE] bg-white">
              <ShopVisual
                shop={{ ...shop, cardImageUrl }}
                variant="square"
              />
            </div>
            <input
              type="text"
              value={cardImageUrl}
              onChange={(e) => setCardImageUrl(e.target.value)}
              placeholder="Card image URL"
              className="w-full rounded-lg border border-[#D4D5E2] bg-white px-2.5 py-1.5 text-xs focus:border-[#584AB7] focus:outline-none"
            />
            {primaryShopId === 'daily-crumb' && (
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'Bakery Logo', url: 'emblem:daily-crumb' },
                  { label: 'Sourdough', url: IMAGES.sourdoughLoaf },
                  { label: 'Bakery Spread', url: IMAGES.heroBakery },
                  { label: 'Cake', url: IMAGES.celebrationCake },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setCardImageUrl(p.url)}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                      cardImageUrl === p.url
                        ? 'border-[#584AB7] bg-[#F3F2FC] text-[#584AB7]'
                        : 'border-[#D4D5E2] bg-white text-[#57566B]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold text-[#171625]">
                Storefront Banner Photo
              </p>
              <button
                type="button"
                onClick={() => heroFileRef.current?.click()}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#584AB7] hover:underline cursor-pointer"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>Upload</span>
              </button>
            </div>
            <input
              ref={heroFileRef}
              type="file"
              accept="image/*"
              onChange={(e) => handleImagePick(e, 'hero')}
              className="hidden"
            />
            <div className="aspect-[4/3] overflow-hidden rounded-lg border border-[#E2E3EE] bg-white">
              <ShopVisual
                shop={{ ...shop, heroImageUrl }}
                variant="hero"
              />
            </div>
            <input
              type="text"
              value={heroImageUrl}
              onChange={(e) => setHeroImageUrl(e.target.value)}
              placeholder="Banner image URL"
              className="w-full rounded-lg border border-[#D4D5E2] bg-white px-2.5 py-1.5 text-xs focus:border-[#584AB7] focus:outline-none"
            />
            {primaryShopId === 'daily-crumb' && (
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'Bakery Spread', url: IMAGES.heroBakery },
                  { label: 'Sourdough', url: IMAGES.sourdoughLoaf },
                  { label: 'Cake', url: IMAGES.celebrationCake },
                ].map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => setHeroImageUrl(p.url)}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                      heroImageUrl === p.url
                        ? 'border-[#584AB7] bg-[#F3F2FC] text-[#584AB7]'
                        : 'border-[#D4D5E2] bg-white text-[#57566B]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-[#3D3C4E]">
              Shop Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#D4D5E2] px-3 py-2 text-sm focus:border-[#584AB7] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3D3C4E]">
              Pickup Address
            </label>
            <div className="relative mt-1">
              <MapPin className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#6E6D82]" />
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-lg border border-[#D4D5E2] py-2 pl-9 pr-3 text-sm focus:border-[#584AB7] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-[#3D3C4E]">
            Tagline
          </label>
          <input
            type="text"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#D4D5E2] px-3 py-2 text-sm focus:border-[#584AB7] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-[#3D3C4E]">
            Shop Story
          </label>
          <textarea
            rows={3}
            value={story}
            onChange={(e) => setStory(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[#D4D5E2] px-3 py-2 text-sm focus:border-[#584AB7] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-medium text-[#3D3C4E]">
              Operating Hours
            </label>
            <input
              type="text"
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#D4D5E2] px-3 py-2 text-sm focus:border-[#584AB7] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3D3C4E]">
              Same-Day Order Cutoff
            </label>
            <input
              type="text"
              value={sameDayCutoff}
              onChange={(e) => setSameDayCutoff(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#D4D5E2] px-3 py-2 text-sm focus:border-[#584AB7] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3D3C4E]">
              Custom Order Lead (Hours)
            </label>
            <input
              type="number"
              min="1"
              value={customOrderLeadHours}
              onChange={(e) => setCustomOrderLeadHours(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#D4D5E2] px-3 py-2 text-sm tabular-nums focus:border-[#584AB7] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex justify-end border-t border-[#ECEDF4] pt-4">
          <button
            type="submit"
            className="rounded-lg bg-[#584AB7] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#473A9E] cursor-pointer"
          >
            Save Settings
          </button>
        </div>
      </form>
    </div>
  );
}
