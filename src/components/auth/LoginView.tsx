import React, { useState } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, Lock } from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { IMAGES } from '../../data/seedData';
import { GeteasilyLogo } from '../common/GeteasilyLogo';

type AuthFormMode = 'customer-signin' | 'customer-signup' | 'shop-admin';

export function LoginView() {
  const { login, signupCustomer, postLoginRedirect, navigate } = useMarketplace();
  const [mode, setMode] = useState<AuthFormMode>('customer-signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const switchMode = (next: AuthFormMode) => {
    setMode(next);
    setError(null);
    setFullName('');
    setEmail('');
    setPassword('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'customer-signup') {
      const res = await signupCustomer(fullName, email, password);
      if (!res.ok) setError(res.error || 'Could not create account.');
      return;
    }

    const role = mode === 'shop-admin' ? 'admin' : 'customer';
    const res = await login(role, email, password);
    if (!res.ok) {
      setError(res.error || 'Unable to sign in.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F8FB] text-[#171625] flex flex-col">
      {/* Header */}
      <header className="border-b border-[#E5E6F0] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => navigate('/marketplace')}
            aria-label="Back to Geteasily marketplace"
            className="inline-flex items-center cursor-pointer"
          >
            <GeteasilyLogo size="sm" />
          </button>
          <button
            type="button"
            onClick={() => navigate('/marketplace')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57566B] hover:text-[#584AB7] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Marketplace</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10 sm:px-6">
        <div className="grid w-full max-w-5xl grid-cols-1 overflow-hidden rounded-2xl border border-[#E2E3EE] bg-white shadow-sm lg:grid-cols-12">
          {/* Left Showcase */}
          <div className="flex flex-col justify-between bg-[#F3F2FC] p-7 sm:p-10 lg:col-span-6">
            <div>
              <div className="inline-flex items-center gap-2">
                <span className="h-1.5 w-6 rounded-full bg-[#F2BE2C]" />
                <p className="text-xs font-semibold tracking-wide text-[#584AB7]">
                  Geteasily Marketplace
                </p>
              </div>
              <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#171625] sm:text-3xl [text-wrap:balance]">
                {mode === 'shop-admin'
                  ? 'Manage your storefront, orders, and inventory.'
                  : 'Shop independent local makers in one place.'}
              </h1>
              <p className="mt-3 text-sm leading-relaxed text-[#57566B]">
                {mode === 'shop-admin'
                  ? 'Sign in with your shop owner credentials to access orders, finished-goods stock, recipes, and pickup schedules.'
                  : 'Sign in or create a free customer account to place local pickup orders and track preparation status across participating shops.'}
              </p>
            </div>

            <div className="mt-8 overflow-hidden rounded-xl border border-[#DFDFF0] bg-white">
              <div className="aspect-[16/9] w-full overflow-hidden">
                <img
                  src={IMAGES.marketplaceHero}
                  alt="Assorted local goods including coffee carafe, fresh flowers, ceramics, candles, and gift boxes"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="grid grid-cols-3 divide-x divide-[#ECECF5] px-4 py-3 text-center text-xs text-[#57566B]">
                <div>
                  <p className="font-semibold text-[#171625]">12 Categories</p>
                  <p className="mt-0.5">Curated retail</p>
                </div>
                <div>
                  <p className="font-semibold text-[#171625]">12 Local Shops</p>
                  <p className="mt-0.5">Direct pickup</p>
                </div>
                <div>
                  <p className="font-semibold text-[#171625]">2 Order Modes</p>
                  <p className="mt-0.5">Ready &amp; Custom</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Form Box: Default Normal User (Login / Signup), Shop Owner link at bottom */}
          <div className="flex flex-col justify-between p-7 sm:p-10 lg:col-span-6">
            <div>
              <div className="flex items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-[#171625]">
                    {mode === 'shop-admin'
                      ? 'Shop Owner Login'
                      : mode === 'customer-signup'
                      ? 'Create your Geteasily account'
                      : 'Sign in to Geteasily'}
                  </h2>
                  <p className="mt-1 text-sm text-[#57566B]">
                    {mode === 'shop-admin'
                      ? 'Access your shop administration workspace.'
                      : mode === 'customer-signup'
                      ? 'Sign up in seconds to shop and track your orders.'
                      : 'Welcome back. Enter your details to continue.'}
                  </p>
                </div>
                <GeteasilyLogo size="md" className="hidden sm:inline-flex" />
              </div>

              {/* For normal users: simple Sign in / Sign up switch */}
              {mode !== 'shop-admin' && (
                <div className="mt-5 flex items-center gap-4 border-b border-[#ECEDF4] text-sm">
                  <button
                    type="button"
                    onClick={() => switchMode('customer-signin')}
                    className={`pb-2.5 font-semibold transition-colors border-b-2 cursor-pointer ${
                      mode === 'customer-signin'
                        ? 'border-[#584AB7] text-[#171625]'
                        : 'border-transparent text-[#6E6D82] hover:text-[#171625]'
                    }`}
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    onClick={() => switchMode('customer-signup')}
                    className={`pb-2.5 font-semibold transition-colors border-b-2 cursor-pointer ${
                      mode === 'customer-signup'
                        ? 'border-[#584AB7] text-[#171625]'
                        : 'border-transparent text-[#6E6D82] hover:text-[#171625]'
                    }`}
                  >
                    Sign up
                  </button>
                </div>
              )}

              {postLoginRedirect === '/checkout' && mode !== 'shop-admin' && !error && (
                <div className="mt-4 rounded-lg border border-[#DFDCEF] bg-[#F3F2FC] px-3.5 py-2.5 text-xs text-[#3D3C4E]">
                  Sign in or create an account to finish placing your order.
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="mt-5 flex items-start gap-2.5 rounded-lg border border-[#F0C6C6] bg-[#FDF4F4] px-3.5 py-3 text-xs text-[#991B1B]"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                {mode === 'customer-signup' && (
                  <div>
                    <label
                      htmlFor="signup-name"
                      className="block text-xs font-medium text-[#3D3C4E]"
                    >
                      Full name
                    </label>
                    <input
                      id="signup-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="Alex Rivera"
                      className="mt-1.5 w-full rounded-lg border border-[#D4D5E2] bg-white px-3.5 py-2.5 text-sm text-[#171625] placeholder:text-[#9696A8] focus:border-[#584AB7] focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-medium text-[#3D3C4E]"
                  >
                    Email address
                  </label>
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="you@example.com"
                    className="mt-1.5 w-full rounded-lg border border-[#D4D5E2] bg-white px-3.5 py-2.5 text-sm text-[#171625] placeholder:text-[#9696A8] focus:border-[#584AB7] focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-medium text-[#3D3C4E]"
                  >
                    Password
                  </label>
                  <div className="relative mt-1.5">
                    <input
                      id="login-password"
                      type="password"
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder={
                        mode === 'customer-signup'
                          ? 'Create a password (min. 4 characters)'
                          : 'Enter password'
                      }
                      className="w-full rounded-lg border border-[#D4D5E2] bg-white px-3.5 py-2.5 pr-9 text-sm text-[#171625] placeholder:text-[#9696A8] focus:border-[#584AB7] focus:outline-none"
                    />
                    <Lock className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9696A8]" />
                  </div>
                </div>

                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#584AB7] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#473A9E] cursor-pointer"
                >
                  <span>
                    {mode === 'shop-admin'
                      ? 'Log in to Shop Admin'
                      : mode === 'customer-signup'
                      ? 'Create Account & Sign In'
                      : 'Sign in'}
                  </span>
                  <ArrowRight className="h-4 w-4 text-[#F9D448]" />
                </button>
              </form>

            </div>

            {/* Bottom of box: Simple text link for Shop Owner login */}
            <div className="mt-6 border-t border-[#ECEDF4] pt-4 text-center text-xs text-[#57566B]">
              {mode === 'shop-admin' ? (
                <span>
                  Shopping as a customer?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('customer-signin')}
                    className="font-semibold text-[#584AB7] hover:underline cursor-pointer"
                  >
                    Back to customer login
                  </button>
                </span>
              ) : (
                <span>
                  Are you a shop owner?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('shop-admin')}
                    className="font-semibold text-[#584AB7] hover:underline cursor-pointer"
                  >
                    Sign in as Shop Owner
                  </button>
                </span>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
