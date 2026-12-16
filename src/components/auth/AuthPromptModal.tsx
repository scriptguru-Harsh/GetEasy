import React, { useState } from 'react';
import { AlertCircle, ArrowRight, Lock, X } from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';

interface AuthPromptModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
  title?: string;
  subtitle?: string;
}

export function AuthPromptModal({
  isOpen,
  onClose,
  onSuccess,
  title = 'Sign in to place your order',
  subtitle = 'Log in or create a quick customer account to continue.',
}: AuthPromptModalProps) {
  const { login, signupCustomer } = useMarketplace();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const switchMode = (next: 'signin' | 'signup') => {
    setMode(next);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'signup') {
      const res = await signupCustomer(fullName, email, password, {
        stayOnCurrentPage: true,
      });
      if (!res.ok) {
        setError(res.error || 'Could not create account.');
        return;
      }
    } else {
      const res = await login('customer', email, password, {
        stayOnCurrentPage: true,
      });
      if (!res.ok) {
        setError(res.error || 'Unable to sign in.');
        return;
      }
    }

    setFullName('');
    setEmail('');
    setPassword('');
    onClose();
    onSuccess?.();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#E2E3EE] bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#ECEDF4] pb-4">
          <div>
            <h2
              id="auth-modal-title"
              className="text-lg font-bold text-[#171625]"
            >
              {mode === 'signup' ? 'Create an account to order' : title}
            </h2>
            <p className="mt-1 text-xs text-[#57566B]">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close login popup"
            className="rounded-lg p-1.5 text-[#6E6D82] hover:bg-[#F3F2FC] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex items-center gap-4 border-b border-[#ECEDF4] text-sm">
          <button
            type="button"
            onClick={() => switchMode('signin')}
            className={`pb-2.5 font-semibold transition-colors border-b-2 cursor-pointer ${
              mode === 'signin'
                ? 'border-[#584AB7] text-[#171625]'
                : 'border-transparent text-[#6E6D82] hover:text-[#171625]'
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => switchMode('signup')}
            className={`pb-2.5 font-semibold transition-colors border-b-2 cursor-pointer ${
              mode === 'signup'
                ? 'border-[#584AB7] text-[#171625]'
                : 'border-transparent text-[#6E6D82] hover:text-[#171625]'
            }`}
          >
            Sign up
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-lg border border-[#F0C6C6] bg-[#FDF4F4] px-3 py-2.5 text-xs text-[#991B1B]"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label
                htmlFor="modal-signup-name"
                className="block text-xs font-medium text-[#3D3C4E]"
              >
                Full name
              </label>
              <input
                id="modal-signup-name"
                type="text"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Alex Rivera"
                className="mt-1 w-full rounded-lg border border-[#D4D5E2] bg-white px-3.5 py-2 text-sm text-[#171625] placeholder:text-[#9696A8] focus:border-[#584AB7] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="modal-login-email"
              className="block text-xs font-medium text-[#3D3C4E]"
            >
              Email address
            </label>
            <input
              id="modal-login-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (error) setError(null);
              }}
              placeholder="you@example.com"
              className="mt-1 w-full rounded-lg border border-[#D4D5E2] bg-white px-3.5 py-2 text-sm text-[#171625] placeholder:text-[#9696A8] focus:border-[#584AB7] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="modal-login-password"
              className="block text-xs font-medium text-[#3D3C4E]"
            >
              Password
            </label>
            <div className="relative mt-1">
              <input
                id="modal-login-password"
                type="password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError(null);
                }}
                placeholder={
                  mode === 'signup'
                    ? 'Create a password (min. 4 characters)'
                    : 'Enter password'
                }
                className="w-full rounded-lg border border-[#D4D5E2] bg-white px-3.5 py-2 pr-9 text-sm text-[#171625] placeholder:text-[#9696A8] focus:border-[#584AB7] focus:outline-none"
              />
              <Lock className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9696A8]" />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#D4D5E2] px-4 py-2 text-xs font-medium text-[#444358] hover:bg-[#F8F8FB] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#584AB7] px-4 py-2 text-xs font-medium text-white hover:bg-[#473A9E] cursor-pointer"
            >
              <span>
                {mode === 'signup' ? 'Create Account & Continue' : 'Sign in & Continue'}
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#F9D448]" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
