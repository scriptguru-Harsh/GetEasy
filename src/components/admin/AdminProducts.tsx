import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { IMAGES } from '../../data/seedData';
import {
  MarketplaceCategory,
  Product,
  ProductType,
  RecipeIngredient,
  VisualMotif,
} from '../../types/marketplace';
import { compressImageFileToDataUrl } from '../../utils/imageUpload';
import { ProductVisual } from '../common/ProductVisual';

const PRODUCT_CATEGORIES: Exclude<MarketplaceCategory, 'All'>[] = [
  'Bakery',
  'Desserts',
  'Coffee & Beverages',
  'Flowers',
  'Gifts & Handmade',
  'Home & Lifestyle',
  'Beauty & Cosmetic',
  'Jewelry & Accessories',
  'Clothing & Accessories',
  'Pets & Products',
  'Furniture & Decor',
  'Baby Fashion & Products',
];

const VISUAL_MOTIFS: { value: VisualMotif; label: string }[] = [
  { value: 'sourdough', label: 'Artisan Loaf' },
  { value: 'croissant', label: 'Croissant & Pastry' },
  { value: 'cardamom', label: 'Spiced Brioche' },
  { value: 'cake', label: 'Celebration Cake' },
  { value: 'tart', label: 'Chocolate Tart' },
  { value: 'focaccia', label: 'Herb Focaccia' },
  { value: 'espresso', label: 'Espresso & Roast' },
  { value: 'pourover', label: 'Pour-Over Coffee' },
  { value: 'matcha', label: 'Tea & Matcha' },
  { value: 'bouquet', label: 'Floral Bouquet' },
  { value: 'wreath', label: 'Botanical Wreath' },
  { value: 'vase', label: 'Ceramic Vase' },
  { value: 'mug', label: 'Handcrafted Mug' },
  { value: 'candle', label: 'Beeswax Candle' },
  { value: 'giftbox', label: 'Gift Parcel' },
  { value: 'linen', label: 'Home Linen' },
  { value: 'cosmetics', label: 'Beauty & Skincare' },
  { value: 'jewelry', label: 'Fine Jewelry' },
  { value: 'clothing', label: 'Handloom Apparel' },
  { value: 'pets', label: 'Pet Treats & Gear' },
  { value: 'metalart', label: 'Metal Decor' },
  { value: 'baby', label: 'Baby Care & Wear' },
];

const IMAGE_PRESETS: { label: string; url: string }[] = [
  { label: 'Country Sourdough', url: IMAGES.sourdoughLoaf },
  { label: 'Celebration Cake', url: IMAGES.celebrationCake },
  { label: 'Bakery Counter', url: IMAGES.heroBakery },
  { label: 'Roastery Coffee', url: IMAGES.beanTheory },
  { label: 'Botanical Stems', url: IMAGES.petalStem },
  { label: 'Handmade Gifts', url: IMAGES.littleThings },
  { label: 'Home & Pantry', url: IMAGES.homeLifestyle },
  { label: 'Tea Atelier', url: IMAGES.sunlitTea },
  { label: 'Olive & Hearth', url: IMAGES.hearthOlive },
];

export function AdminProducts() {
  const {
    primaryShopId,
    shops,
    products,
    rawMaterials,
    toggleProductAvailability,
    addBakeryProduct,
    updateProduct,
    deleteProduct,
    updateProductRecipe,
    showToast,
  } = useMarketplace();

  const activeShop = shops.find((s) => s.id === primaryShopId);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [typeFilter, setTypeFilter] = useState<'All' | ProductType>('All');
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Recipe-only quick modal
  const [editingRecipeProduct, setEditingRecipeProduct] =
    useState<Product | null>(null);
  const [recipeDraft, setRecipeDraft] = useState<RecipeIngredient[]>([]);

  // Unified Create / Edit Product Modal state
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProductId, setEditingProductId] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<Exclude<MarketplaceCategory, 'All'>>(
    activeShop?.category || 'Bakery'
  );
  const [productType, setProductType] = useState<ProductType>('Ready-Made');
  const [price, setPrice] = useState('14.00');
  const [unitLabel, setUnitLabel] = useState('Per loaf');
  const [shortDescription, setShortDescription] = useState('');
  const [fullDescription, setFullDescription] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [visualMotif, setVisualMotif] = useState<VisualMotif>('sourdough');
  const [isAvailable, setIsAvailable] = useState(true);
  const [popular, setPopular] = useState(true);
  const [stockCount, setStockCount] = useState('12');
  const [lowStockThreshold, setLowStockThreshold] = useState('4');
  const [batchBakedAt, setBatchBakedAt] = useState('Today · Fresh Batch');
  const [leadTimeHours, setLeadTimeHours] = useState('24');
  const [customizablePrompt, setCustomizablePrompt] = useState(
    'Inscription note, filling flavor, or dietary preference'
  );
  const [productRecipe, setProductRecipe] = useState<RecipeIngredient[]>([]);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [showMoreOptions, setShowMoreOptions] = useState(false);

  const bakeryMaterials = rawMaterials.filter(
    (m) => m.shopId === primaryShopId
  );

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return products.filter((p) => {
      if (p.shopId !== primaryShopId) return false;
      if (typeFilter !== 'All' && p.productType !== typeFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.shortDescription.toLowerCase().includes(q)
      );
    });
  }, [products, primaryShopId, typeFilter, searchTerm]);

  const orderedPresets = useMemo(() => {
    if (primaryShopId === 'daily-crumb') return IMAGE_PRESETS;
    return [
      ...IMAGE_PRESETS.slice(3),
      ...IMAGE_PRESETS.slice(0, 3),
    ];
  }, [primaryShopId]);

  const openAddProductModal = () => {
    setEditingProductId(null);
    setName('');
    setCategory(activeShop?.category || 'Bakery');
    setProductType('Ready-Made');
    setPrice('14.00');
    setUnitLabel(primaryShopId === 'daily-crumb' ? 'Per loaf' : 'Per item');
    setShortDescription('');
    setFullDescription('');
    setImageUrl('');
    setVisualMotif(primaryShopId === 'bean-theory' ? 'pourover' : 'sourdough');
    setIsAvailable(true);
    setPopular(true);
    setStockCount('12');
    setLowStockThreshold('4');
    setBatchBakedAt('Today · Fresh Batch');
    setLeadTimeHours('24');
    setCustomizablePrompt('Inscription note, flavor choice, or special request');

    const firstMat = bakeryMaterials[0];
    if (firstMat) {
      setProductRecipe([
        {
          materialId: firstMat.id,
          materialName: firstMat.name,
          quantityPerUnit: 0.5,
          unit: firstMat.unit,
        },
      ]);
    } else {
      setProductRecipe([]);
    }
    setShowMoreOptions(false);
    setIsProductModalOpen(true);
  };

  const openEditProductModal = (product: Product) => {
    setEditingProductId(product.id);
    setName(product.name);
    setCategory(product.category);
    setProductType(product.productType);
    setPrice(product.price.toFixed(2));
    setUnitLabel(product.unitLabel);
    setShortDescription(product.shortDescription);
    setFullDescription(
      product.fullDescription &&
        product.fullDescription !== product.shortDescription
        ? product.fullDescription
        : ''
    );
    setImageUrl(product.imageUrl || '');
    setVisualMotif(product.visualMotif);
    setIsAvailable(product.isAvailable);
    setPopular(Boolean(product.popular));
    setStockCount(String(product.stockCount ?? 10));
    setLowStockThreshold(String(product.lowStockThreshold ?? 4));
    setBatchBakedAt(product.batchBakedAt || 'Today · Fresh Batch');
    setLeadTimeHours(String(product.leadTimeHours ?? 24));
    setCustomizablePrompt(
      product.customizablePrompt || 'Custom preparation notes'
    );
    setProductRecipe(product.recipe ? [...product.recipe] : []);
    setShowMoreOptions(false);
    setIsProductModalOpen(true);
  };

  const openRecipeBuilder = (product: Product) => {
    setEditingRecipeProduct(product);
    setRecipeDraft(product.recipe ? [...product.recipe] : []);
  };

  const addIngredientRow = (
    list: RecipeIngredient[],
    setter: (next: RecipeIngredient[]) => void
  ) => {
    const unused =
      bakeryMaterials.find(
        (m) => !list.some((item) => item.materialId === m.id)
      ) || bakeryMaterials[0];
    if (!unused) return;
    setter([
      ...list,
      {
        materialId: unused.id,
        materialName: unused.name,
        quantityPerUnit: 0.5,
        unit: unused.unit,
      },
    ]);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsUploadingImage(true);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 900, 0.82);
      setImageUrl(dataUrl);
      showToast('Product photo ready — click Save to publish');
    } catch {
      showToast('Could not process that image file. Try a JPG or PNG.');
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleSaveEditedRecipe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecipeProduct) return;
    updateProductRecipe(editingRecipeProduct.id, recipeDraft);
    setEditingRecipeProduct(null);
  };

  const handleSubmitProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    const parsedPrice = Math.max(0.5, parseFloat(price) || 10);
    const parsedStock = Math.max(0, parseInt(stockCount, 10) || 0);
    const parsedLowStock = Math.max(0, parseInt(lowStockThreshold, 10) || 4);
    const parsedLeadHours = Math.max(1, parseInt(leadTimeHours, 10) || 24);
    const cleanShort =
      shortDescription.trim() || 'Small-batch neighborhood offering.';
    const cleanFull =
      fullDescription.trim() ||
      shortDescription.trim() ||
      `Crafted in-house at ${activeShop?.name || 'our shop'}.`;

    if (editingProductId) {
      updateProduct(editingProductId, {
        name: name.trim(),
        category,
        productType,
        price: parsedPrice,
        unitLabel: unitLabel.trim() || '1 item',
        shortDescription: cleanShort,
        fullDescription: cleanFull,
        imageUrl: imageUrl.trim() || undefined,
        visualMotif,
        isAvailable,
        popular,
        recipe: productRecipe,
        ...(productType === 'Ready-Made'
          ? {
              stockCount: parsedStock,
              lowStockThreshold: parsedLowStock,
              batchBakedAt: batchBakedAt.trim() || 'Today · Fresh Batch',
              leadTimeHours: undefined,
              customizablePrompt: undefined,
            }
          : {
              leadTimeHours: parsedLeadHours,
              customizablePrompt:
                customizablePrompt.trim() || 'Custom preparation notes',
              stockCount: undefined,
              lowStockThreshold: undefined,
              batchBakedAt: undefined,
            }),
      });
    } else {
      addBakeryProduct({
        name: name.trim(),
        category,
        productType,
        price: parsedPrice,
        unitLabel: unitLabel.trim() || '1 item',
        shortDescription: cleanShort,
        fullDescription: cleanFull,
        imageUrl: imageUrl.trim() || undefined,
        visualMotif,
        popular,
        isAvailable,
        stockCount: productType === 'Ready-Made' ? parsedStock : undefined,
        lowStockThreshold:
          productType === 'Ready-Made' ? parsedLowStock : undefined,
        batchBakedAt:
          productType === 'Ready-Made'
            ? batchBakedAt.trim() || 'Today · Fresh Batch'
            : undefined,
        leadTimeHours:
          productType === 'Made-to-Order' ? parsedLeadHours : undefined,
        customizablePrompt:
          productType === 'Made-to-Order'
            ? customizablePrompt.trim() || 'Custom preparation notes'
            : undefined,
        recipe: productRecipe,
      });
    }

    setIsProductModalOpen(false);
    setEditingProductId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171625]">
            Products &amp; Storefront Catalog
          </h1>
          <p className="mt-1 text-sm text-[#57566B]">
            Manage photos, prices, descriptions, landing page placement, and recipes synced to your Geteasily website.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddProductModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#584AB7] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#473A9E] self-start cursor-pointer"
        >
          <Plus className="h-4 w-4 text-[#F9D448]" />
          <span>Add Product</span>
        </button>
      </div>

      {/* Storefront Sync Note */}
      <div className="flex flex-col gap-2 rounded-xl border border-[#DFDCEF] bg-[#F3F2FC] px-4 py-3 text-xs text-[#3D3C4E] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#584AB7] shrink-0" />
          <span>
            {primaryShopId === 'daily-crumb' ? (
              <>
                <strong className="font-semibold text-[#171625]">
                  Bakery Landing Page Sync:
                </strong>{' '}
                Every product photo, price, and description update syncs live with{' '}
                <strong className="font-semibold text-[#171625]">
                  The Daily Crumb Bakery
                </strong>{' '}
                storefront and the Geteasily Landing Page.
              </>
            ) : (
              <>
                <strong className="font-semibold text-[#171625]">
                  Live Storefront Sync:
                </strong>{' '}
                Updates here immediately reflect on{' '}
                <strong className="font-semibold text-[#171625]">
                  {activeShop?.name}
                </strong>{' '}
                across Geteasily.
              </>
            )}
          </span>
        </div>
        <span className="font-medium text-[#584AB7] tabular-nums shrink-0">
          {filteredProducts.filter((p) => p.popular && p.isAvailable).length}{' '}
          featured on landing page
        </span>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex items-center rounded-lg bg-[#EAEBF5] p-1 self-start">
          {(['All', 'Ready-Made', 'Made-to-Order'] as const).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setTypeFilter(type)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                typeFilter === type
                  ? 'bg-white text-[#171625] shadow-sm'
                  : 'text-[#57566B] hover:text-[#171625]'
              }`}
            >
              {type === 'All' ? 'All Products' : type}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#6E6D82]" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter products..."
            aria-label="Filter products"
            className="w-full rounded-lg border border-[#D4D5E2] bg-white py-2 pl-8.5 pr-3 text-xs text-[#171625] placeholder:text-[#8E8DA0] focus:border-[#584AB7] focus:outline-none"
          />
        </div>
      </div>

      {/* Products Table */}
      <div className="overflow-hidden rounded-xl border border-[#E2E3EE] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#ECEDF4] bg-[#F8F8FB] text-xs font-medium text-[#6E6D82]">
              <tr>
                <th className="px-5 py-3.5">Product</th>
                <th className="px-4 py-3.5">Type</th>
                <th className="px-4 py-3.5">Fulfillment &amp; Recipe</th>
                <th className="px-4 py-3.5">Landing Page</th>
                <th className="px-4 py-3.5 text-right">Price</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F1F7]">
              {filteredProducts.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-10 text-center text-xs text-[#6E6D82]"
                  >
                    No products match your current filter. Click &ldquo;Add Product&rdquo; to publish a new item.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((product) => (
                  <tr key={product.id} className="hover:bg-[#F8F8FB]/70">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <ProductVisual
                          imageUrl={product.imageUrl}
                          motif={product.visualMotif}
                          alt={product.name}
                          aspectClass="aspect-square"
                          compact
                          className="h-11 w-11 rounded-lg border border-[#E2E3EE] shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-medium text-[#171625] truncate max-w-[210px]">
                            {product.name}
                          </p>
                          <p className="text-xs text-[#6E6D82] truncate">
                            {product.category} · {product.unitLabel}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold whitespace-nowrap">
                      <span
                        className={
                          product.productType === 'Made-to-Order'
                            ? 'text-[#A37200]'
                            : 'text-[#1F7A4D]'
                        }
                      >
                        {product.productType}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#57566B]">
                      {product.productType === 'Ready-Made' ? (
                        <span className="tabular-nums">
                          {product.stockCount ?? 0} in stock ·{' '}
                          {product.recipe?.length || 0} ingredients
                        </span>
                      ) : (
                        <span className="tabular-nums">
                          {product.leadTimeHours ?? 24}h lead ·{' '}
                          {product.recipe?.length || 0} ingredients
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-xs whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          updateProduct(product.id, {
                            popular: !product.popular,
                          })
                        }
                        className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                          product.popular
                            ? 'border-[#584AB7]/30 bg-[#F3F2FC] text-[#584AB7] hover:bg-[#EAE7FA]'
                            : 'border-[#E2E3EE] bg-white text-[#6E6D82] hover:text-[#171625]'
                        }`}
                      >
                        {product.popular ? 'Featured' : 'Standard'}
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-[#171625] tabular-nums">
                      ${product.price.toFixed(2)}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium whitespace-nowrap">
                      <span
                        className={
                          product.isAvailable
                            ? 'text-[#1F7A4D]'
                            : 'text-[#6E6D82]'
                        }
                      >
                        {product.isAvailable ? 'Published' : 'Paused'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditProductModal(product)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#584AB7]/30 bg-[#F3F2FC] px-2.5 py-1.5 text-xs font-medium text-[#584AB7] hover:bg-[#E7E4FA] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openRecipeBuilder(product)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#D4D5E2] bg-[#F8F8FB] px-2.5 py-1.5 text-xs font-medium text-[#3D3C4E] hover:bg-[#F0EFF9] cursor-pointer"
                        >
                          <BookOpen className="h-3.5 w-3.5" />
                          <span>Recipe</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleProductAvailability(product.id)}
                          className="rounded-lg border border-[#D4D5E2] px-2.5 py-1.5 text-xs font-medium text-[#171625] hover:bg-[#F3F2FC] cursor-pointer"
                        >
                          {product.isAvailable ? 'Pause' : 'Publish'}
                        </button>
                        {confirmDeleteId === product.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              deleteProduct(product.id);
                              setConfirmDeleteId(null);
                            }}
                            className="rounded-lg bg-[#B91C1C] px-2.5 py-1.5 text-xs font-medium text-white hover:bg-[#991B1B] cursor-pointer"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(product.id)}
                            aria-label={`Delete ${product.name}`}
                            className="rounded-lg border border-[#E2E3EE] p-1.5 text-[#6E6D82] hover:border-[#FCA5A5] hover:text-[#B91C1C] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Quick Recipe Builder Modal */}
      {editingRecipeProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-xl rounded-2xl border border-[#E2E3EE] bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-[#ECEDF4] pb-4">
              <div>
                <p className="text-xs font-semibold text-[#584AB7]">
                  Recipe Builder
                </p>
                <h2 className="text-xl font-bold text-[#171625]">
                  {editingRecipeProduct.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setEditingRecipeProduct(null)}
                className="rounded-lg p-1 text-[#6E6D82] hover:bg-[#F3F2FC] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedRecipe} className="mt-5 space-y-4">
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {recipeDraft.map((ing, idx) => (
                  <div
                    key={`${ing.materialId}-${idx}`}
                    className="grid grid-cols-12 gap-2 items-center"
                  >
                    <select
                      value={ing.materialId}
                      onChange={(e) => {
                        const mat = bakeryMaterials.find(
                          (m) => m.id === e.target.value
                        );
                        if (!mat) return;
                        setRecipeDraft((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? {
                                  ...row,
                                  materialId: mat.id,
                                  materialName: mat.name,
                                  unit: mat.unit,
                                }
                              : row
                          )
                        );
                      }}
                      className="col-span-7 rounded-lg border border-[#D4D5E2] px-2.5 py-2 text-xs focus:border-[#584AB7] focus:outline-none"
                    >
                      {bakeryMaterials.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.unit})
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="0.05"
                      min="0.05"
                      value={ing.quantityPerUnit}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value) || 0.1;
                        setRecipeDraft((prev) =>
                          prev.map((row, i) =>
                            i === idx ? { ...row, quantityPerUnit: val } : row
                          )
                        );
                      }}
                      className="col-span-3 rounded-lg border border-[#D4D5E2] px-2.5 py-2 text-xs tabular-nums focus:border-[#584AB7] focus:outline-none"
                    />
                    <span className="col-span-1 text-xs text-[#6E6D82]">
                      {ing.unit}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setRecipeDraft((prev) =>
                          prev.filter((_, i) => i !== idx)
                        )
                      }
                      aria-label="Remove ingredient"
                      className="col-span-1 flex justify-center text-[#6E6D82] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={() => addIngredientRow(recipeDraft, setRecipeDraft)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#584AB7] hover:underline cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Ingredient</span>
              </button>

              <div className="flex justify-end gap-2 border-t border-[#ECEDF4] pt-4">
                <button
                  type="button"
                  onClick={() => setEditingRecipeProduct(null)}
                  className="rounded-lg border border-[#D4D5E2] px-4 py-2 text-xs font-medium text-[#444358] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#584AB7] px-4 py-2 text-xs font-medium text-white hover:bg-[#473A9E] cursor-pointer"
                >
                  Save Recipe
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Simplified Create / Edit Product Modal */}
      {isProductModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
          <div className="w-full max-w-xl rounded-2xl border border-[#E2E3EE] bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#ECEDF4] pb-4">
              <div>
                <h2 className="text-lg font-bold text-[#171625]">
                  {editingProductId ? 'Edit Product' : 'Add Product'}
                </h2>
                <p className="mt-0.5 text-xs text-[#6E6D82]">
                  {activeShop?.name} · Syncs directly to website
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsProductModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-[#6E6D82] hover:bg-[#F3F2FC] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitProduct} className="mt-5 space-y-4">
              {/* Compact Photo Upload / URL Row */}
              <div className="flex items-center gap-4">
                <ProductVisual
                  imageUrl={imageUrl.trim() || undefined}
                  motif={visualMotif}
                  alt={name || 'Product preview'}
                  aspectClass="aspect-square"
                  compact
                  className="h-20 w-20 rounded-xl border border-[#E2E3EE] shrink-0"
                />
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-center gap-3">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isUploadingImage}
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D5E2] bg-[#F8F8FB] px-3 py-1.5 text-xs font-medium text-[#171625] hover:border-[#584AB7] hover:text-[#584AB7] cursor-pointer disabled:opacity-60"
                    >
                      <ImagePlus className="h-3.5 w-3.5 text-[#584AB7]" />
                      <span>
                        {isUploadingImage ? 'Uploading...' : 'Upload Photo'}
                      </span>
                    </button>
                    {imageUrl && (
                      <button
                        type="button"
                        onClick={() => setImageUrl('')}
                        className="text-xs font-medium text-[#6E6D82] hover:text-[#B91C1C] cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="Or paste an image URL..."
                    aria-label="Product image URL"
                    className="w-full rounded-lg border border-[#D4D5E2] px-3 py-1.5 text-xs text-[#171625] placeholder:text-[#8E8DA0] focus:border-[#584AB7] focus:outline-none"
                  />
                </div>
              </div>

              {/* Name & Category */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#3D3C4E]">
                    Product Name
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g., Cinnamon Brioche Babka"
                    className="mt-1 w-full rounded-lg border border-[#D4D5E2] px-3 py-2 text-sm focus:border-[#584AB7] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3D3C4E]">
                    Category
                  </label>
                  <select
                    value={category}
                    onChange={(e) =>
                      setCategory(
                        e.target.value as Exclude<MarketplaceCategory, 'All'>
                      )
                    }
                    className="mt-1 w-full rounded-lg border border-[#D4D5E2] bg-white px-3 py-2 text-sm focus:border-[#584AB7] focus:outline-none"
                  >
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Price, Unit & Fulfillment Type */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="block text-xs font-medium text-[#3D3C4E]">
                    Price ($)
                  </label>
                  <input
                    type="number"
                    step="0.50"
                    min="0.50"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-[#D4D5E2] px-3 py-2 text-sm tabular-nums focus:border-[#584AB7] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3D3C4E]">
                    Unit
                  </label>
                  <input
                    type="text"
                    value={unitLabel}
                    onChange={(e) => setUnitLabel(e.target.value)}
                    placeholder="e.g., 750g loaf"
                    className="mt-1 w-full rounded-lg border border-[#D4D5E2] px-3 py-2 text-sm focus:border-[#584AB7] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#3D3C4E]">
                    Type
                  </label>
                  <select
                    value={productType}
                    onChange={(e) =>
                      setProductType(e.target.value as ProductType)
                    }
                    className="mt-1 w-full rounded-lg border border-[#D4D5E2] bg-white px-2.5 py-2 text-sm focus:border-[#584AB7] focus:outline-none"
                  >
                    <option value="Ready-Made">Ready-Made</option>
                    <option value="Made-to-Order">Made-to-Order</option>
                  </select>
                </div>
                <div>
                  {productType === 'Ready-Made' ? (
                    <>
                      <label className="block text-xs font-medium text-[#3D3C4E]">
                        Stock
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={stockCount}
                        onChange={(e) => setStockCount(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#D4D5E2] px-3 py-2 text-sm tabular-nums focus:border-[#584AB7] focus:outline-none"
                      />
                    </>
                  ) : (
                    <>
                      <label className="block text-xs font-medium text-[#3D3C4E]">
                        Lead (hrs)
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={leadTimeHours}
                        onChange={(e) => setLeadTimeHours(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#D4D5E2] px-3 py-2 text-sm tabular-nums focus:border-[#584AB7] focus:outline-none"
                      />
                    </>
                  )}
                </div>
              </div>

              {/* Description */}
              <div>
                <label className="block text-xs font-medium text-[#3D3C4E]">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  placeholder="Short product summary shown on storefront and landing page..."
                  className="mt-1 w-full rounded-lg border border-[#D4D5E2] px-3 py-2 text-sm focus:border-[#584AB7] focus:outline-none"
                />
              </div>

              {/* Clean Visibility Row */}
              <div className="flex flex-wrap items-center gap-6 pt-1 text-xs text-[#171625]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAvailable}
                    onChange={(e) => setIsAvailable(e.target.checked)}
                    className="h-4 w-4 rounded border-[#D4D5E2] text-[#584AB7] focus:ring-[#584AB7]"
                  />
                  <span className="font-medium">Published on website</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={popular}
                    onChange={(e) => setPopular(e.target.checked)}
                    className="h-4 w-4 rounded border-[#D4D5E2] text-[#584AB7] focus:ring-[#584AB7]"
                  />
                  <span className="font-medium">Feature on landing page</span>
                </label>
              </div>

              {/* Progressive Disclosure for Advanced Options */}
              <div className="border-t border-[#ECEDF4] pt-3">
                <button
                  type="button"
                  onClick={() => setShowMoreOptions((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#584AB7] hover:underline cursor-pointer"
                >
                  {showMoreOptions ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {showMoreOptions
                      ? 'Hide extra details'
                      : 'More details (gallery, batch, recipe)'}
                  </span>
                </button>

                {showMoreOptions && (
                  <div className="mt-4 space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-[#3D3C4E]">
                        Extended Product Story (optional)
                      </label>
                      <textarea
                        rows={2}
                        value={fullDescription}
                        onChange={(e) => setFullDescription(e.target.value)}
                        placeholder="Shown on the product detail page..."
                        className="mt-1 w-full rounded-lg border border-[#D4D5E2] px-3 py-2 text-xs focus:border-[#584AB7] focus:outline-none"
                      />
                    </div>

                    {productType === 'Ready-Made' ? (
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-[#3D3C4E]">
                            Low-Stock Alert Par
                          </label>
                          <input
                            type="number"
                            min="0"
                            value={lowStockThreshold}
                            onChange={(e) =>
                              setLowStockThreshold(e.target.value)
                            }
                            className="mt-1 w-full rounded-lg border border-[#D4D5E2] px-3 py-1.5 text-xs tabular-nums focus:border-[#584AB7] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-[#3D3C4E]">
                            Fresh Batch Label
                          </label>
                          <input
                            type="text"
                            value={batchBakedAt}
                            onChange={(e) => setBatchBakedAt(e.target.value)}
                            className="mt-1 w-full rounded-lg border border-[#D4D5E2] px-3 py-1.5 text-xs focus:border-[#584AB7] focus:outline-none"
                          />
                        </div>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-medium text-[#3D3C4E]">
                          Customer Note Prompt
                        </label>
                        <input
                          type="text"
                          value={customizablePrompt}
                          onChange={(e) =>
                            setCustomizablePrompt(e.target.value)
                          }
                          className="mt-1 w-full rounded-lg border border-[#D4D5E2] px-3 py-1.5 text-xs focus:border-[#584AB7] focus:outline-none"
                        />
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-[#3D3C4E]">
                          Studio Photo Presets
                        </label>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {orderedPresets.slice(0, 6).map((preset) => (
                            <button
                              key={preset.url}
                              type="button"
                              onClick={() => setImageUrl(preset.url)}
                              title={preset.label}
                              className={`h-9 w-11 overflow-hidden rounded border cursor-pointer ${
                                imageUrl === preset.url
                                  ? 'border-[#584AB7] ring-2 ring-[#584AB7]/30'
                                  : 'border-[#D4D5E2]'
                              }`}
                            >
                              <img
                                src={preset.url}
                                alt={preset.label}
                                className="h-full w-full object-cover"
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#3D3C4E]">
                          Fallback Icon (if no photo)
                        </label>
                        <select
                          value={visualMotif}
                          onChange={(e) =>
                            setVisualMotif(e.target.value as VisualMotif)
                          }
                          className="mt-1.5 w-full rounded-lg border border-[#D4D5E2] bg-white px-2.5 py-1.5 text-xs focus:border-[#584AB7] focus:outline-none"
                        >
                          {VISUAL_MOTIFS.map((m) => (
                            <option key={m.value} value={m.value}>
                              {m.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-medium text-[#3D3C4E]">
                          Recipe Ingredients
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            addIngredientRow(productRecipe, setProductRecipe)
                          }
                          className="text-xs font-semibold text-[#584AB7] hover:underline cursor-pointer"
                        >
                          + Add ingredient
                        </button>
                      </div>
                      {productRecipe.length > 0 && (
                        <div className="mt-2 space-y-2">
                          {productRecipe.map((ing, idx) => (
                            <div key={idx} className="flex items-center gap-2">
                              <select
                                value={ing.materialId}
                                onChange={(e) => {
                                  const mat = bakeryMaterials.find(
                                    (m) => m.id === e.target.value
                                  );
                                  if (!mat) return;
                                  setProductRecipe((prev) =>
                                    prev.map((r, i) =>
                                      i === idx
                                        ? {
                                            ...r,
                                            materialId: mat.id,
                                            materialName: mat.name,
                                            unit: mat.unit,
                                          }
                                        : r
                                    )
                                  );
                                }}
                                className="flex-1 rounded-md border border-[#D4D5E2] bg-white px-2 py-1.5 text-xs"
                              >
                                {bakeryMaterials.map((m) => (
                                  <option key={m.id} value={m.id}>
                                    {m.name}
                                  </option>
                                ))}
                              </select>
                              <input
                                type="number"
                                step="0.05"
                                min="0.05"
                                value={ing.quantityPerUnit}
                                onChange={(e) => {
                                  const val =
                                    parseFloat(e.target.value) || 0.1;
                                  setProductRecipe((prev) =>
                                    prev.map((r, i) =>
                                      i === idx
                                        ? { ...r, quantityPerUnit: val }
                                        : r
                                    )
                                  );
                                }}
                                className="w-16 rounded-md border border-[#D4D5E2] bg-white px-2 py-1.5 text-xs tabular-nums"
                              />
                              <span className="w-8 text-xs text-[#6E6D82]">
                                {ing.unit}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setProductRecipe((prev) =>
                                    prev.filter((_, i) => i !== idx)
                                  )
                                }
                                aria-label="Remove ingredient row"
                                className="text-[#6E6D82] hover:text-[#B91C1C] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 border-t border-[#ECEDF4] pt-4">
                <button
                  type="button"
                  onClick={() => setIsProductModalOpen(false)}
                  className="rounded-lg border border-[#D4D5E2] px-4 py-2 text-xs font-medium text-[#444358] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#584AB7] px-5 py-2 text-xs font-medium text-white hover:bg-[#473A9E] cursor-pointer"
                >
                  {editingProductId ? 'Save Changes' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
