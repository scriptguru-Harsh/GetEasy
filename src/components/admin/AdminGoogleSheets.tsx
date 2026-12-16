import React, { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  FileSpreadsheet,
  FolderSearch,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  Unlink,
} from 'lucide-react';
import type { useGoogleSheetsSync } from '../../hooks/useGoogleSheetsSync';
import { GoogleSignInButton } from '../common/GoogleSignInButton';

const APPS_SCRIPT_SNIPPET = `function doPost(e) {
  var payload = JSON.parse(e.postData.contents);
  var ss = payload.spreadsheetId
    ? SpreadsheetApp.openById(payload.spreadsheetId)
    : SpreadsheetApp.getActiveSpreadsheet();
  var tabs = payload.tabs || {};
  Object.keys(tabs).forEach(function (name) {
    var rows = tabs[name];
    if (!rows || !rows.length) return;
    var sheet = ss.getSheetByName(name) || ss.insertSheet(name);
    sheet.clearContents();
    sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  });
  return ContentService
    .createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}`;

interface AdminGoogleSheetsProps {
  shopName: string;
  sheetsSync: ReturnType<typeof useGoogleSheetsSync>;
  showToast: (msg: string) => void;
}

export function AdminGoogleSheets({
  shopName,
  sheetsSync,
  showToast,
}: AdminGoogleSheetsProps) {
  const {
    isCheckingGoogleAuth,
    googleUser,
    googleAccessToken,
    isSigningInGoogle,
    googleAuthNotice,
    handleGoogleSignIn,
    handleGoogleSignOut,
    sheetStatus,
    isLoadingStatus,
    statusError,
    fetchSheetStatus,
    driveFiles,
    isLoadingDriveFiles,
    driveFilesError,
    fetchDriveFiles,
    preview,
    isLoadingPreview,
    previewError,
    fetchSheetPreview,
    requestAction,
    saveWebhookUrl,
  } = sheetsSync;

  const [newSheetTitle, setNewSheetTitle] = useState(
    `Geteasily · ${shopName} Live Sync`
  );
  const [manualSheetInput, setManualSheetInput] = useState('');
  const [activePreviewTab, setActivePreviewTab] = useState('Products');
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [showAutomationSetup, setShowAutomationSetup] = useState(false);
  const [webhookInput, setWebhookInput] = useState('');
  const [webhookError, setWebhookError] = useState<string | null>(null);
  const [savingWebhook, setSavingWebhook] = useState(false);

  const config = sheetStatus?.config ?? null;
  const counts = sheetStatus?.counts ?? { products: 0, inventory: 0, orders: 0 };

  useEffect(() => {
    if (googleAccessToken && config) {
      void fetchSheetPreview();
    }
  }, [googleAccessToken, config?.spreadsheetId, config?.lastSyncedRevision, fetchSheetPreview]);

  useEffect(() => {
    if (preview?.tabs.length && !preview.tabs.some((t) => t.name === activePreviewTab)) {
      setActivePreviewTab(preview.tabs[0].name);
    }
  }, [preview, activePreviewTab]);

  const handleCopyLink = async () => {
    if (!config?.spreadsheetUrl) return;
    try {
      await navigator.clipboard.writeText(config.spreadsheetUrl);
      setCopiedLink(true);
      showToast('Copied Google Sheet link');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      showToast('Select and copy the URL shown on screen');
    }
  };

  const handleCopyAppsScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET);
      setCopiedScript(true);
      showToast('Copied Apps Script sync code');
      window.setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      showToast('Could not copy automatically — please select the script text');
    }
  };

  const handleSaveWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingWebhook(true);
    setWebhookError(null);
    const res = await saveWebhookUrl(webhookInput);
    setSavingWebhook(false);
    if (!res.ok) {
      setWebhookError(res.error || 'Invalid webhook URL');
    }
  };

  const handleClearWebhook = async () => {
    setSavingWebhook(true);
    setWebhookError(null);
    const res = await saveWebhookUrl('');
    setSavingWebhook(false);
    if (res.ok) {
      setWebhookInput('');
    } else if (res.error) {
      setWebhookError(res.error);
    }
  };

  const previewTabRows =
    preview?.tabs.find((t) => t.name === activePreviewTab)?.rows ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#171625]">
            Google Sheets Live Sync
          </h1>
          <p className="mt-1 text-sm text-[#57566B]">
            Keep your Products, Inventory, and Orders synced to a Google Sheet whenever entries are created or updated in Admin or via MCP.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void fetchSheetStatus()}
          disabled={isLoadingStatus}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-[#D4D5E2] bg-white px-3 py-2 text-xs font-semibold text-[#3D3C4E] hover:bg-[#F3F2FC] disabled:opacity-60 cursor-pointer"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 text-[#584AB7] ${
              isLoadingStatus ? 'animate-spin' : ''
            }`}
          />
          <span>Refresh Status</span>
        </button>
      </div>

      {statusError && (
        <div className="rounded-xl border border-[#F4C7C7] bg-[#FDF2F2] px-4 py-3 text-xs font-medium text-[#B42318]">
          {statusError}
        </div>
      )}

      {/* Linked Sheet Overview Card (if linked) */}
      {config && (
        <section className="rounded-2xl border border-[#E2E3EE] bg-white p-6 space-y-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#584AB7]">
                  <FileSpreadsheet className="h-4 w-4" />
                  Linked Spreadsheet
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                    sheetStatus?.needsSync
                      ? 'bg-[#FEF3C7] text-[#92400E]'
                      : 'bg-[#E7F6EC] text-[#1F7A4D]'
                  }`}
                >
                  {sheetStatus?.needsSync ? 'Update Pending' : 'In Sync'}
                </span>
              </div>
              <h2 className="text-lg font-bold text-[#171625] truncate">
                {config.title}
              </h2>
              <p className="text-xs font-mono-tabular text-[#57566B] break-all">
                {config.spreadsheetUrl}
              </p>
              <p className="text-xs text-[#6E6D82]">
                {config.lastSyncedAt
                  ? `Last synced ${new Date(config.lastSyncedAt).toLocaleString()}`
                  : 'Not synced yet'}{' '}
                · {counts.products} products, {counts.inventory} raw materials,{' '}
                {counts.orders} orders
              </p>
              {config.lastSyncError && (
                <p className="text-xs font-medium text-[#B42318]">
                  Background sync note: {config.lastSyncError}
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <a
                href={config.spreadsheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#584AB7] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#473A9E]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Open Google Sheet</span>
              </a>

              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D5E2] bg-white px-3 py-2 text-xs font-semibold text-[#171625] hover:bg-[#F3F2FC] cursor-pointer"
              >
                {copiedLink ? (
                  <Check className="h-3.5 w-3.5 text-[#1F7A4D]" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[#584AB7]" />
                )}
                <span>{copiedLink ? 'Copied' : 'Copy Link'}</span>
              </button>

              {googleAccessToken && (
                <button
                  type="button"
                  onClick={() => requestAction({ kind: 'sync' })}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
                    sheetStatus?.needsSync
                      ? 'bg-[#1F7A4D] text-white hover:bg-[#18603C]'
                      : 'border border-[#584AB7] bg-[#F3F2FC] text-[#584AB7] hover:bg-[#EAE8FA]'
                  }`}
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>{sheetStatus?.needsSync ? 'Sync Latest Changes' : 'Sync Now'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => requestAction({ kind: 'unlink' })}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#F0D3D3] bg-[#FDF5F5] px-3 py-2 text-xs font-semibold text-[#B42318] hover:bg-[#FCE8E8] cursor-pointer"
              >
                <Unlink className="h-3.5 w-3.5" />
                <span>Unlink</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Google Account Connection / Auth Gate */}
      {isCheckingGoogleAuth ? (
        <section className="rounded-2xl border border-[#E2E3EE] bg-white p-8 flex items-center justify-center gap-3 text-sm text-[#57566B]">
          <Loader2 className="h-4 w-4 animate-spin text-[#584AB7]" />
          <span>Checking Google Workspace connection...</span>
        </section>
      ) : !googleAccessToken ? (
        <section className="rounded-2xl border border-[#E2E3EE] bg-white p-6 sm:p-8">
          <div className="max-w-2xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-lg bg-[#F3F2FC] px-3 py-1.5 text-xs font-semibold text-[#584AB7]">
              <FileSpreadsheet className="h-4 w-4" />
              <span>Google Drive & Google Sheets</span>
            </div>
            <h2 className="text-xl font-bold text-[#171625]">
              Connect Google to Create or Sync Your Bakery Spreadsheet
            </h2>
            <p className="text-sm text-[#57566B] leading-relaxed">
              Sign in with your Google account to create a new Google Sheet, choose an existing spreadsheet from your Google Drive, preview live rows, and push updates from Admin or MCP with explicit confirmation.
            </p>

            {googleAuthNotice && (
              <div className="rounded-lg border border-[#F4C7C7] bg-[#FDF2F2] px-4 py-3 text-xs font-medium text-[#B42318]">
                {googleAuthNotice}
              </div>
            )}

            <div className="pt-1">
              <GoogleSignInButton
                onClick={handleGoogleSignIn}
                loading={isSigningInGoogle}
              />
            </div>
          </div>
        </section>
      ) : (
        <>
          {/* Connected Google Account Bar */}
          <section className="flex flex-col gap-3 rounded-xl border border-[#E2E3EE] bg-white px-5 py-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-[#57566B]">
              Connected Google account:{' '}
              <span className="font-semibold text-[#171625]">
                {googleUser?.email || googleUser?.displayName || 'Google Workspace User'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleGoogleSignOut}
              className="self-start text-xs font-semibold text-[#584AB7] hover:underline cursor-pointer"
            >
              Switch / Disconnect Google Account
            </button>
          </section>

          {/* Create or Link Sheet Cards */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Create New Sheet */}
            <section className="rounded-2xl border border-[#E2E3EE] bg-white p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F3F2FC] text-[#584AB7]">
                  <Plus className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#171625]">
                    Create New Google Sheet
                  </h2>
                  <p className="text-xs text-[#6E6D82]">
                    Creates a formatted spreadsheet with Products, Inventory, and Orders tabs.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[#3D3C4E]">
                    Spreadsheet Title
                  </label>
                  <input
                    type="text"
                    value={newSheetTitle}
                    onChange={(e) => setNewSheetTitle(e.target.value)}
                    placeholder="Geteasily · The Daily Crumb Live Sync"
                    className="mt-1 w-full rounded-lg border border-[#D4D5E2] px-3 py-2 text-sm focus:border-[#584AB7] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    requestAction({
                      kind: 'create',
                      title:
                        newSheetTitle.trim() ||
                        `Geteasily · ${shopName} Live Sync`,
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-lg bg-[#584AB7] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#473A9E] cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Create Bakery Google Sheet</span>
                </button>
              </div>
            </section>

            {/* Link Existing Sheet (Drive Picker + Manual URL) */}
            <section className="rounded-2xl border border-[#E2E3EE] bg-white p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F3F2FC] text-[#584AB7]">
                    <Link2 className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[#171625]">
                      Link Existing Google Sheet
                    </h2>
                    <p className="text-xs text-[#6E6D82]">
                      Browse Google Drive or paste a Spreadsheet link/ID.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void fetchDriveFiles()}
                  disabled={isLoadingDriveFiles}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4D5E2] bg-[#F8F8FB] px-3 py-1.5 text-xs font-semibold text-[#171625] hover:bg-[#F3F2FC] disabled:opacity-60 cursor-pointer"
                >
                  <FolderSearch className="h-3.5 w-3.5 text-[#584AB7]" />
                  <span>{isLoadingDriveFiles ? 'Loading...' : 'Load from Drive'}</span>
                </button>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={manualSheetInput}
                  onChange={(e) => setManualSheetInput(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="flex-1 rounded-lg border border-[#D4D5E2] px-3 py-2 text-xs focus:border-[#584AB7] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={!manualSheetInput.trim()}
                  onClick={() =>
                    requestAction({
                      kind: 'link',
                      spreadsheet: manualSheetInput.trim(),
                      label: manualSheetInput.trim(),
                    })
                  }
                  className="rounded-lg bg-[#584AB7] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#473A9E] disabled:opacity-50 cursor-pointer"
                >
                  Link Sheet
                </button>
              </div>

              {driveFilesError && (
                <div className="flex items-center justify-between gap-2 rounded-lg border border-[#F4C7C7] bg-[#FDF2F2] px-3 py-2 text-xs text-[#B42318]">
                  <span>{driveFilesError}</span>
                  <button
                    type="button"
                    onClick={() => void fetchDriveFiles()}
                    className="font-semibold underline cursor-pointer shrink-0"
                  >
                    Retry
                  </button>
                </div>
              )}

              {isLoadingDriveFiles ? (
                <div className="space-y-2 py-2">
                  {[1, 2, 3].map((row) => (
                    <div
                      key={row}
                      className="h-10 animate-pulse rounded-lg bg-[#F1F2F8]"
                    />
                  ))}
                </div>
              ) : driveFiles.length > 0 ? (
                <div className="max-h-48 overflow-y-auto divide-y divide-[#ECEDF4] rounded-xl border border-[#E5E6F0]">
                  {driveFiles.map((file) => (
                    <div
                      key={file.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs hover:bg-[#F8F8FB]"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#171625] truncate">
                          {file.name}
                        </p>
                        {file.modifiedTime && (
                          <p className="text-[11px] text-[#6E6D82]">
                            Modified {new Date(file.modifiedTime).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          requestAction({
                            kind: 'link',
                            spreadsheet: file.id,
                            label: file.name,
                          })
                        }
                        className="rounded-md border border-[#584AB7] px-2.5 py-1 text-[11px] font-semibold text-[#584AB7] hover:bg-[#F3F2FC] shrink-0 cursor-pointer"
                      >
                        Select
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#6E6D82]">
                  Click <span className="font-semibold">Load from Drive</span> to browse your spreadsheets, or paste a Google Sheets URL above.
                </p>
              )}
            </section>
          </div>

          {/* Live Sheet Preview */}
          {config && (
            <section className="rounded-2xl border border-[#E2E3EE] bg-white overflow-hidden">
              <div className="flex flex-col gap-3 border-b border-[#ECEDF4] px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-bold text-[#171625]">
                    Live Google Sheet Preview
                  </h2>
                  <p className="text-xs text-[#6E6D82]">
                    Showing up to 15 rows per tab directly from Google Sheets.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="inline-flex rounded-lg bg-[#EAEBF5] p-1">
                    {['Products', 'Inventory', 'Orders'].map((tabName) => (
                      <button
                        key={tabName}
                        type="button"
                        onClick={() => setActivePreviewTab(tabName)}
                        className={`rounded-md px-3 py-1 text-xs font-medium cursor-pointer ${
                          activePreviewTab === tabName
                            ? 'bg-white text-[#171625] shadow-xs'
                            : 'text-[#57566B] hover:text-[#171625]'
                        }`}
                      >
                        {tabName}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => void fetchSheetPreview()}
                    disabled={isLoadingPreview}
                    aria-label="Reload live sheet preview"
                    className="rounded-lg border border-[#D4D5E2] p-2 text-[#584AB7] hover:bg-[#F3F2FC] disabled:opacity-50 cursor-pointer"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${
                        isLoadingPreview ? 'animate-spin' : ''
                      }`}
                    />
                  </button>
                </div>
              </div>

              {previewError && (
                <div className="m-5 flex items-center justify-between gap-2 rounded-lg border border-[#F4C7C7] bg-[#FDF2F2] px-4 py-3 text-xs text-[#B42318]">
                  <span>{previewError}</span>
                  <button
                    type="button"
                    onClick={() => void fetchSheetPreview()}
                    className="font-semibold underline cursor-pointer shrink-0"
                  >
                    Retry
                  </button>
                </div>
              )}

              {isLoadingPreview ? (
                <div className="p-6 space-y-2.5">
                  {[1, 2, 3, 4].map((row) => (
                    <div
                      key={row}
                      className="h-8 animate-pulse rounded bg-[#F1F2F8]"
                    />
                  ))}
                </div>
              ) : previewTabRows.length === 0 ? (
                <p className="px-6 py-10 text-center text-sm text-[#6E6D82]">
                  No rows found in the {activePreviewTab} tab yet. Click Sync Now to populate it.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-[#ECEDF4] text-left text-xs">
                    <thead className="bg-[#F8F8FB] font-semibold text-[#3D3C4E]">
                      <tr>
                        {previewTabRows[0].map((header, idx) => (
                          <th key={idx} className="whitespace-nowrap px-4 py-2.5">
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F1F7] text-[#171625]">
                      {previewTabRows.slice(1).map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-[#FAF9FE]">
                          {previewTabRows[0].map((_, cIdx) => (
                            <td
                              key={cIdx}
                              className="max-w-[260px] truncate px-4 py-2.5"
                              title={row[cIdx] ?? ''}
                            >
                              {row[cIdx] ?? ''}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </>
      )}

      {/* Optional Unattended Background Sync (Apps Script / Service Account for Closed-Browser MCP) */}
      <section className="rounded-2xl border border-[#E2E3EE] bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setShowAutomationSetup((v) => !v)}
          className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left hover:bg-[#FAF9FE] cursor-pointer"
        >
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-bold text-[#171625]">
                Automatic Background Sync (for Closed-Browser MCP & Scheduled Tasks)
              </h2>
              {(sheetStatus?.capabilities.serviceAccountConfigured ||
                sheetStatus?.capabilities.webhookConfigured) && (
                <span className="rounded bg-[#E7F6EC] px-2 py-0.5 text-[11px] font-semibold text-[#1F7A4D]">
                  Active
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[#6E6D82]">
              Optional: enable instant server-side Google Sheet writes even when your Admin browser tab is closed during ChatGPT Scheduled Tasks.
            </p>
          </div>
          {showAutomationSetup ? (
            <ChevronUp className="h-4 w-4 text-[#6E6D82] shrink-0" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#6E6D82] shrink-0" />
          )}
        </button>

        {showAutomationSetup && (
          <div className="border-t border-[#ECEDF4] px-6 py-5 space-y-4 bg-[#F8F8FB]">
            {sheetStatus?.capabilities.serviceAccountConfigured && (
              <div className="rounded-lg border border-[#B7E4C7] bg-[#E7F6EC] px-4 py-2.5 text-xs font-medium text-[#1F7A4D]">
                Server-side Google Service Account sync is active in environment variables.
              </div>
            )}

            <ol className="list-decimal list-inside space-y-1.5 text-xs text-[#3D3C4E]">
              <li>
                Open your linked Google Sheet and go to{' '}
                <span className="font-semibold">Extensions → Apps Script</span>.
              </li>
              <li>
                Paste the script below, click <span className="font-semibold">Deploy → New deployment → Web app</span>, and set{' '}
                <span className="font-semibold">Who has access: Anyone</span>.
              </li>
              <li>
                Paste the generated <span className="font-mono-tabular">https://script.google.com/.../exec</span> URL below.
              </li>
            </ol>

            <div className="relative">
              <pre className="overflow-x-auto rounded-xl border border-[#E2E3EE] bg-white p-3.5 text-[11px] font-mono-tabular text-[#171625]">
                {APPS_SCRIPT_SNIPPET}
              </pre>
              <button
                type="button"
                onClick={handleCopyAppsScript}
                className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-md border border-[#D4D5E2] bg-[#F8F8FB] px-2.5 py-1 text-[11px] font-semibold text-[#171625] hover:bg-white cursor-pointer"
              >
                {copiedScript ? (
                  <Check className="h-3 w-3 text-[#1F7A4D]" />
                ) : (
                  <Copy className="h-3 w-3 text-[#584AB7]" />
                )}
                <span>{copiedScript ? 'Copied' : 'Copy Code'}</span>
              </button>
            </div>

            <form onSubmit={handleSaveWebhook} className="space-y-2">
              <label className="block text-xs font-medium text-[#3D3C4E]">
                Apps Script Web App URL
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="url"
                  value={webhookInput}
                  onChange={(e) => setWebhookInput(e.target.value)}
                  placeholder={
                    config?.hasCustomWebhook
                      ? 'Webhook saved (enter new URL to replace)'
                      : 'https://script.google.com/macros/s/.../exec'
                  }
                  className="flex-1 rounded-lg border border-[#D4D5E2] bg-white px-3 py-2 text-xs focus:border-[#584AB7] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={savingWebhook || !config || !webhookInput.trim()}
                  className="rounded-lg bg-[#584AB7] px-4 py-2 text-xs font-semibold text-white hover:bg-[#473A9E] disabled:opacity-50 cursor-pointer"
                >
                  {savingWebhook ? 'Saving...' : 'Save Webhook'}
                </button>
                {config?.hasCustomWebhook && (
                  <button
                    type="button"
                    disabled={savingWebhook}
                    onClick={handleClearWebhook}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-[#F0D3D3] bg-white px-3 py-2 text-xs font-semibold text-[#B42318] hover:bg-[#FDF2F2] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Clear</span>
                  </button>
                )}
              </div>
              {!config && (
                <p className="text-[11px] text-[#6E6D82]">
                  Create or link a Google Sheet first before saving a webhook URL.
                </p>
              )}
              {webhookError && (
                <p className="text-xs font-medium text-[#B42318]">{webhookError}</p>
              )}
            </form>
          </div>
        )}
      </section>
    </div>
  );
}
