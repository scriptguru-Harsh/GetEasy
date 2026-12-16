import React, { useState } from 'react';
import { LogIn, Menu, ShoppingBag, X } from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { GeteasilyLogo } from '../common/GeteasilyLogo';

export function MarketplaceNavbar() {
  const {
    currentUser,
    currentPath,
    navigate,
    cartCount,
    logout,
  } = useMarketplace();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = currentUser
    ? [
        {
          label: 'Marketplace',
          active: currentPath === '/marketplace',
          onClick: () => {
            navigate('/marketplace');
            setMobileOpen(false);
          },
        },
        {
          label: 'Shops',
          active:
            currentPath === '/shops' || currentPath.startsWith('/shops/'),
          onClick: () => {
            navigate('/shops');
            setMobileOpen(false);
          },
        },
        {
          label: 'My Orders',
          active: currentPath === '/my-orders',
          onClick: () => {
            navigate('/my-orders');
            setMobileOpen(false);
          },
        },
        {
          label: 'Logout',
          active: false,
          onClick: () => {
            setMobileOpen(false);
            logout();
          },
        },
      ]
    : [
        {
          label: 'Marketplace',
          active: currentPath === '/marketplace',
          onClick: () => {
            navigate('/marketplace');
            setMobileOpen(false);
          },
        },
        {
          label: 'Shops',
          active:
            currentPath === '/shops' || currentPath.startsWith('/shops/'),
          onClick: () => {
            navigate('/shops');
            setMobileOpen(false);
          },
        },
      ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5E6F0] bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-2 sm:px-6">
        {/* Zone 1: Geteasily Logo */}
        <button
          type="button"
          onClick={() => navigate('/marketplace')}
          aria-label="Geteasily Home"
          className="inline-flex items-center whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#584AB7] rounded"
        >
          <GeteasilyLogo size="sm" />
        </button>

        {/* Zone 2: Concise single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#57566B]"
        >
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors cursor-pointer border-b-2 ${
                item.active
                  ? 'border-[#584AB7] text-[#171625] font-semibold'
                  : 'border-transparent hover:text-[#171625] hover:border-[#D4D2EC]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Primary CTA button (Login when not logged in, Cart when logged in) */}
        <div className="flex items-center gap-3 shrink-0">
          {currentUser ? (
            <button
              type="button"
              onClick={() => navigate('/cart')}
              aria-label={`Open cart with ${cartCount} items`}
              className="inline-flex items-center gap-2 rounded-lg bg-[#584AB7] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#473A9E] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#584AB7] focus-visible:ring-offset-2"
            >
              <ShoppingBag className="h-4 w-4 text-[#F9D448]" />
              <span>Cart</span>
              <span className="tabular-nums font-semibold">({cartCount})</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate('/login')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#584AB7] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#473A9E] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#584AB7] focus-visible:ring-offset-2"
            >
              <LogIn className="h-4 w-4 text-[#F9D448]" />
              <span>Login</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="inline-flex md:hidden items-center justify-center rounded-lg border border-[#DCDDE8] p-2 text-[#171625] hover:bg-[#F3F2FC] cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#E5E6F0] bg-white px-4 py-3">
          <nav className="flex flex-col gap-1">
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={item.onClick}
                className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  item.active
                    ? 'bg-[#F3F2FC] text-[#584AB7] font-semibold'
                    : 'text-[#57566B] hover:bg-[#F7F7FC]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </div>
      )}
    </header>
  );
}
