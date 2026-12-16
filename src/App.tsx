import React from 'react';
import { CheckCircle2 } from 'lucide-react';
import {
  MarketplaceProvider,
  useMarketplace,
} from './context/MarketplaceContext';
import { LoginView } from './components/auth/LoginView';
import { MarketplaceNavbar } from './components/marketplace/MarketplaceNavbar';
import { MarketplaceFooter } from './components/marketplace/MarketplaceFooter';
import { HomeView } from './components/marketplace/HomeView';
import { ExploreShopsView } from './components/marketplace/ExploreShopsView';
import { ShopStorefrontView } from './components/marketplace/ShopStorefrontView';
import { ProductDetailPage } from './components/marketplace/ProductDetailPage';
import {
  CartPage,
  CheckoutPage,
} from './components/marketplace/CartCheckoutPages';
import { MyOrdersView } from './components/marketplace/MyOrdersView';
import { AdminLayout } from './components/admin/AdminLayout';

function AppShell() {
  const { currentUser, currentPath, toastMessage } = useMarketplace();

  let content: React.ReactNode = null;

  if (currentPath === '/login') {
    content = <LoginView />;
  } else if (currentUser?.role === 'admin') {
    content = <AdminLayout />;
  } else {
    // Public & Customer views
    let page: React.ReactNode = <HomeView />;
    if (currentPath === '/shops') {
      page = <ExploreShopsView />;
    } else if (currentPath.startsWith('/shops/')) {
      const shopId = currentPath.replace('/shops/', '');
      page = <ShopStorefrontView shopId={shopId} />;
    } else if (currentPath.startsWith('/product/')) {
      const productId = currentPath.replace('/product/', '');
      page = <ProductDetailPage productId={productId} />;
    } else if (currentPath === '/cart') {
      page = <CartPage />;
    } else if (currentPath === '/checkout') {
      page = <CheckoutPage />;
    } else if (currentPath === '/my-orders') {
      page = <MyOrdersView />;
    }

    content = (
      <>
        <MarketplaceNavbar />
        <main className="flex-1 bg-[#F8F8FB]">{page}</main>
        <MarketplaceFooter />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {content}

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-lg bg-[#171625] px-4 py-2.5 text-xs font-medium text-white shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 text-[#F2BE2C] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <MarketplaceProvider>
      <AppShell />
    </MarketplaceProvider>
  );
}
