import React from 'react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { GeteasilyLogo } from '../common/GeteasilyLogo';

export function MarketplaceFooter() {
  const { shops, navigate, currentUser, logout } = useMarketplace();

  return (
    <footer className="border-t border-[#E5E6F0] bg-white">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <GeteasilyLogo size="md" />
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#57566B]">
              A local multi-category marketplace connecting shoppers directly with independent roasters, florists, bakeries, and craft studios.
            </p>
          </div>

          <div className="md:col-span-5">
            <p className="text-xs font-semibold text-[#171625]">
              Participating Shops
            </p>
            <ul className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm text-[#57566B]">
              {shops.map((s) => (
                <li key={s.id} className="truncate">
                  <button
                    type="button"
                    onClick={() => navigate(`/shops/${s.id}`)}
                    className="hover:text-[#584AB7] hover:underline cursor-pointer text-left truncate"
                  >
                    {s.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-2">
            <p className="text-xs font-semibold text-[#171625]">
              Account &amp; Orders
            </p>
            <ul className="mt-2.5 space-y-1.5 text-sm text-[#57566B]">
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/marketplace')}
                  className="hover:text-[#584AB7] hover:underline cursor-pointer"
                >
                  Marketplace Home
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/shops')}
                  className="hover:text-[#584AB7] hover:underline cursor-pointer"
                >
                  Shop Directory
                </button>
              </li>
              {currentUser ? (
                <>
                  <li>
                    <button
                      type="button"
                      onClick={() => navigate('/cart')}
                      className="hover:text-[#584AB7] hover:underline cursor-pointer"
                    >
                      Shopping Cart
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={() => navigate('/my-orders')}
                      className="hover:text-[#584AB7] hover:underline cursor-pointer"
                    >
                      My Orders
                    </button>
                  </li>
                  <li>
                    <button
                      type="button"
                      onClick={logout}
                      className="font-medium text-[#584AB7] hover:underline cursor-pointer"
                    >
                      Sign out ({currentUser.name})
                    </button>
                  </li>
                </>
              ) : (
                <li>
                  <button
                    type="button"
                    onClick={() => navigate('/login')}
                    className="font-medium text-[#584AB7] hover:underline cursor-pointer"
                  >
                    Sign in / Create account
                  </button>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t border-[#ECEDF4] pt-5 flex flex-col gap-2 text-xs text-[#6E6D82] sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Geteasily. Multi-vendor neighborhood commerce.</p>
          <p>Direct local pickup across independent storefronts.</p>
        </div>
      </div>
    </footer>
  );
}
