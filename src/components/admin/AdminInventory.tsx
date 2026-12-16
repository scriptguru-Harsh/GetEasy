import React, { useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import {
  calculateProducibleCapacity,
  useMarketplace,
} from '../../context/MarketplaceContext';

export function AdminInventory() {
  const {
    primaryShopId,
    products,
    rawMaterials,
    adjustProductStock,
    adjustRawMaterial,
  } = useMarketplace();

  const [tab, setTab] = useState<'finished' | 'raw'>('finished');

  const readyMadeProducts = products.filter(
    (p) => p.shopId === primaryShopId && p.productType === 'Ready-Made'
  );
  const bakeryMaterials = rawMaterials.filter(
    (m) => m.shopId === primaryShopId
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171625]">
            Inventory Control
          </h1>
          <p className="mt-1 text-sm text-[#57566B]">
            Finished goods production is directly backed by raw-material inventory. Baking a batch deducts recipe ingredients automatically.
          </p>
        </div>

        <div className="inline-flex items-center rounded-lg bg-[#EAEBF5] p-1 self-start">
          <button
            type="button"
            onClick={() => setTab('finished')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'finished'
                ? 'bg-white text-[#171625] shadow-sm'
                : 'text-[#57566B] hover:text-[#171625]'
            }`}
          >
            Finished Goods ({readyMadeProducts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('raw')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'raw'
                ? 'bg-white text-[#171625] shadow-sm'
                : 'text-[#57566B] hover:text-[#171625]'
            }`}
          >
            Raw Materials ({bakeryMaterials.length})
          </button>
        </div>
      </div>

      {tab === 'finished' ? (
        <div className="overflow-hidden rounded-xl border border-[#E2E3EE] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ECEDF4] bg-[#F8F8FB] text-xs font-medium text-[#6E6D82]">
                <tr>
                  <th className="px-5 py-3.5">Finished Good</th>
                  <th className="px-4 py-3.5">From Raw Materials</th>
                  <th className="px-4 py-3.5 text-right">Par</th>
                  <th className="px-4 py-3.5 text-right">On Counter</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Produce / Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F1F7]">
                {readyMadeProducts.map((p) => {
                  const stock = p.stockCount ?? 0;
                  const threshold = p.lowStockThreshold ?? 5;
                  const isLow = stock <= threshold;
                  const cap = calculateProducibleCapacity(p, bakeryMaterials);
                  const canBakeOne = !cap.hasRecipe || cap.maxUnits >= 1;
                  const canBakeFive = !cap.hasRecipe || cap.maxUnits >= 5;

                  return (
                    <tr key={p.id} className="hover:bg-[#F8F8FB]/70">
                      <td className="px-5 py-4">
                        <p className="font-medium text-[#171625]">{p.name}</p>
                        <p className="text-xs text-[#6E6D82]">
                          {p.unitLabel} · {p.batchBakedAt}
                        </p>
                      </td>
                      <td className="px-4 py-4">
                        {cap.hasRecipe ? (
                          <div>
                            <p
                              className={`text-xs font-semibold tabular-nums ${
                                cap.maxUnits === 0
                                  ? 'text-[#B91C1C]'
                                  : cap.maxUnits <= 5
                                  ? 'text-[#A37200]'
                                  : 'text-[#1F7A4D]'
                              }`}
                            >
                              {cap.maxUnits} buildable now
                            </p>
                            {cap.limitingMaterial && (
                              <p className="text-[11px] text-[#6E6D82]">
                                Limited by {cap.limitingMaterial.name} (
                                {cap.limitingMaterial.quantity}{' '}
                                {cap.limitingMaterial.unit})
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-[#6E6D82]">
                            No recipe linked
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums text-[#57566B]">
                        {threshold}
                      </td>
                      <td className="px-4 py-4 text-right font-semibold text-[#171625] tabular-nums">
                        {stock}
                      </td>
                      <td className="px-4 py-4 text-xs font-semibold">
                        <span
                          className={
                            stock === 0
                              ? 'text-[#B91C1C]'
                              : isLow
                              ? 'text-[#A37200]'
                              : 'text-[#1F7A4D]'
                          }
                        >
                          {stock === 0
                            ? 'Sold Out'
                            : isLow
                            ? 'Low Stock'
                            : 'Healthy'}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => adjustProductStock(p.id, -1)}
                            disabled={stock <= 0}
                            aria-label={`Remove 1 ${p.name} from counter`}
                            className="rounded-md border border-[#D4D5E2] p-1.5 text-[#444358] hover:bg-[#F3F2FC] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => adjustProductStock(p.id, 1)}
                            disabled={!canBakeOne}
                            title={
                              canBakeOne
                                ? 'Produce +1 from raw materials'
                                : 'Insufficient raw materials'
                            }
                            className="rounded-md border border-[#D4D5E2] px-2 py-1 text-xs font-medium text-[#171625] hover:bg-[#F3F2FC] hover:border-[#584AB7] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            +1
                          </button>
                          <button
                            type="button"
                            onClick={() => adjustProductStock(p.id, 5)}
                            disabled={!canBakeFive}
                            title={
                              canBakeFive
                                ? 'Produce +5 batch from raw materials'
                                : `Need raw materials for 5 (max ${cap.maxUnits})`
                            }
                            className="rounded-md border border-[#D4D5E2] px-2.5 py-1 text-xs font-medium text-[#171625] hover:bg-[#F3F2FC] hover:border-[#584AB7] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            +5 Batch
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#E2E3EE] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#ECEDF4] bg-[#F8F8FB] text-xs font-medium text-[#6E6D82]">
                <tr>
                  <th className="px-5 py-3.5">Ingredient</th>
                  <th className="px-4 py-3.5">Supplier</th>
                  <th className="px-4 py-3.5 text-right">Par Level</th>
                  <th className="px-4 py-3.5 text-right">On Hand</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Restock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0F1F7]">
                {bakeryMaterials.map((mat) => {
                  const isLow = mat.quantity <= mat.parLevel;
                  const step =
                    mat.unit === 'g' ? 250 : mat.unit === 'pods' ? 10 : 5;
                  return (
                    <tr key={mat.id} className="hover:bg-[#F8F8FB]/70">
                      <td className="px-5 py-4">
                        <p className="font-medium text-[#171625]">{mat.name}</p>
                        <p className="text-xs text-[#6E6D82]">
                          {mat.category} · Restocked {mat.lastRestocked}
                        </p>
                      </td>
                      <td className="px-4 py-4 text-xs text-[#57566B]">
                        {mat.supplier}
                      </td>
                      <td className="px-4 py-4 text-right tabular-nums text-[#57566B]">
                        {mat.parLevel} {mat.unit}
                      </td>
                      <td className="px-4 py-4 text-right font-semibold text-[#171625] tabular-nums">
                        {mat.quantity} {mat.unit}
                      </td>
                      <td className="px-4 py-4 text-xs font-semibold">
                        <span
                          className={
                            isLow ? 'text-[#B91C1C]' : 'text-[#1F7A4D]'
                          }
                        >
                          {isLow ? 'Reorder Needed' : 'In Par'}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => adjustRawMaterial(mat.id, -1)}
                            aria-label={`Use 1 ${mat.unit} of ${mat.name}`}
                            className="rounded-md border border-[#D4D5E2] p-1.5 text-[#444358] hover:bg-[#F3F2FC] cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => adjustRawMaterial(mat.id, step)}
                            className="inline-flex items-center gap-1 rounded-md border border-[#D4D5E2] px-2.5 py-1 text-xs font-medium text-[#171625] hover:bg-[#F3F2FC] hover:border-[#584AB7] cursor-pointer"
                          >
                            <Plus className="h-3 w-3 text-[#584AB7]" />
                            <span>
                              {step} {mat.unit}
                            </span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
