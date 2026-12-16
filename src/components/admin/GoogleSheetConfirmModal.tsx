import React from 'react';
import { AlertTriangle, FileSpreadsheet, Loader2, X } from 'lucide-react';
import type {
  GoogleSheetStatusPayload,
  PendingSheetAction,
} from '../../hooks/useGoogleSheetsSync';

interface GoogleSheetConfirmModalProps {
  action: PendingSheetAction | null;
  status: GoogleSheetStatusPayload | null;
  isExecuting: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function GoogleSheetConfirmModal({
  action,
  status,
  isExecuting,
  error,
  onCancel,
  onConfirm,
}: GoogleSheetConfirmModalProps) {
  if (!action) return null;

  const counts = status?.counts ?? { products: 0, inventory: 0, orders: 0 };
  const linkedTitle = status?.config?.title || 'your linked Google Sheet';

  let heading = 'Confirm Google Sheets Update';
  let description = '';
  let confirmLabel = 'Confirm & Sync Sheet';
  let isDestructive = false;

  if (action.kind === 'create') {
    heading = 'Create & Populate New Google Sheet?';
    description = `This will create a new Google Spreadsheet titled "${action.title}" in your Google Drive and write your current shop data into the Products, Inventory, and Orders tabs.`;
    confirmLabel = 'Confirm & Create Sheet';
  } else if (action.kind === 'link') {
    heading = 'Link & Overwrite Google Sheet Tabs?';
    description = `This will link "${action.label}" to your shop and overwrite the contents of its Products, Inventory, and Orders tabs with your current Geteasily database rows.`;
    confirmLabel = 'Confirm & Overwrite Tabs';
  } else if (action.kind === 'sync') {
    heading = `Update "${linkedTitle}" in Google Sheets?`;
    description = `This will replace the Products, Inventory, and Orders tab contents in "${linkedTitle}" with the latest entries from your Admin Panel and MCP updates.`;
    confirmLabel = 'Confirm & Update Sheet';
  } else {
    heading = `Unlink "${linkedTitle}"?`;
    description =
      'This removes the link between this shop and the Google Sheet. Your existing spreadsheet file in Google Drive will not be deleted.';
    confirmLabel = 'Confirm Unlink';
    isDestructive = true;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gsheet-confirm-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#E2E3EE] bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[#ECEDF4] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                isDestructive
                  ? 'bg-[#FDF0F0] text-[#B42318]'
                  : 'bg-[#F3F2FC] text-[#584AB7]'
              }`}
            >
              {isDestructive ? (
                <AlertTriangle className="h-5 w-5" />
              ) : (
                <FileSpreadsheet className="h-5 w-5" />
              )}
            </div>
            <h2
              id="gsheet-confirm-title"
              className="text-base font-bold text-[#171625]"
            >
              {heading}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={isExecuting}
            aria-label="Close confirmation dialog"
            className="rounded-lg p-1 text-[#6E6D82] hover:bg-[#F3F2FC] disabled:opacity-50 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5 text-sm text-[#3D3C4E]">
          <p className="leading-relaxed">{description}</p>

          {action.kind !== 'unlink' && (
            <div className="rounded-xl border border-[#E5E6F0] bg-[#F8F8FB] p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#6E6D82]">
                Tabs & Row Counts to Write
              </p>
              <div className="mt-2.5 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-lg border border-[#E5E6F0] bg-white px-3 py-2">
                  <p className="text-xs text-[#6E6D82]">Products</p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums text-[#171625]">
                    {counts.products}
                  </p>
                </div>
                <div className="rounded-lg border border-[#E5E6F0] bg-white px-3 py-2">
                  <p className="text-xs text-[#6E6D82]">Inventory</p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums text-[#171625]">
                    {counts.inventory}
                  </p>
                </div>
                <div className="rounded-lg border border-[#E5E6F0] bg-white px-3 py-2">
                  <p className="text-xs text-[#6E6D82]">Orders</p>
                  <p className="mt-0.5 text-lg font-bold tabular-nums text-[#171625]">
                    {counts.orders}
                  </p>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="rounded-lg border border-[#F4C7C7] bg-[#FDF2F2] px-3.5 py-2.5 text-xs font-medium text-[#B42318]">
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-[#ECEDF4] px-6 py-4">
          <button
            type="button"
            onClick={onCancel}
            disabled={isExecuting}
            className="rounded-lg border border-[#D4D5E2] bg-white px-4 py-2 text-xs font-semibold text-[#3D3C4E] hover:bg-[#F8F8FB] disabled:opacity-50 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isExecuting}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer ${
              isDestructive
                ? 'bg-[#B42318] hover:bg-[#912018]'
                : 'bg-[#584AB7] hover:bg-[#473A9E]'
            }`}
          >
            {isExecuting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{isExecuting ? 'Updating...' : confirmLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
