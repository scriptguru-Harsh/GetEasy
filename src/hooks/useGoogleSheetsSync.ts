import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  clearCachedGoogleAccessToken,
  getGoogleAccessToken,
  googleSignIn,
  googleSignOut,
  initGoogleAuth,
  isGoogleTokenError,
} from '../services/googleAuth';

export interface GoogleSheetConfigView {
  spreadsheetId: string;
  spreadsheetUrl: string;
  title: string;
  lastSyncedAt: string | null;
  lastSyncedRevision: string | null;
  lastSyncError: string | null;
  hasCustomWebhook: boolean;
}

export interface GoogleSheetStatusPayload {
  config: GoogleSheetConfigView | null;
  currentRevision: string;
  needsSync: boolean;
  counts: {
    products: number;
    inventory: number;
    orders: number;
  };
  capabilities: {
    serviceAccountConfigured: boolean;
    webhookConfigured: boolean;
  };
}

export interface DriveSpreadsheetFile {
  id: string;
  name: string;
  webViewLink: string;
  modifiedTime?: string;
}

export interface SheetPreviewData {
  title: string;
  spreadsheetUrl: string;
  tabs: { name: string; rows: string[][] }[];
}

export type PendingSheetAction =
  | { kind: 'create'; title: string }
  | { kind: 'link'; spreadsheet: string; label: string }
  | { kind: 'sync' }
  | { kind: 'unlink' };

interface UseGoogleSheetsSyncParams {
  authToken: string | null;
  currentRevision: string | null;
  adminMutationSeq: number;
  showToast: (msg: string) => void;
}

export function useGoogleSheetsSync({
  authToken,
  currentRevision,
  adminMutationSeq,
  showToast,
}: UseGoogleSheetsSyncParams) {
  const [isCheckingGoogleAuth, setIsCheckingGoogleAuth] = useState(true);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(
    () => getGoogleAccessToken()
  );
  const [isSigningInGoogle, setIsSigningInGoogle] = useState(false);
  const [googleAuthNotice, setGoogleAuthNotice] = useState<string | null>(null);

  const [sheetStatus, setSheetStatus] =
    useState<GoogleSheetStatusPayload | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [driveFiles, setDriveFiles] = useState<DriveSpreadsheetFile[]>([]);
  const [isLoadingDriveFiles, setIsLoadingDriveFiles] = useState(false);
  const [driveFilesError, setDriveFilesError] = useState<string | null>(null);

  const [preview, setPreview] = useState<SheetPreviewData | null>(null);
  const [isLoadingPreview, setIsLoadingPreview] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const [pendingAction, setPendingAction] =
    useState<PendingSheetAction | null>(null);
  const [isExecutingAction, setIsExecutingAction] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const [syncPromptDismissedRev, setSyncPromptDismissedRev] = useState<
    string | null
  >(null);

  const prevMutationSeqRef = useRef(adminMutationSeq);

  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (user, accessToken) => {
        setGoogleUser(user);
        setGoogleAccessToken(accessToken);
        setIsCheckingGoogleAuth(false);
      },
      () => {
        setGoogleUser(null);
        setGoogleAccessToken(null);
        setIsCheckingGoogleAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const invalidateGoogleToken = useCallback((message?: string) => {
    clearCachedGoogleAccessToken();
    setGoogleAccessToken(null);
    if (message) {
      setGoogleAuthNotice(message);
    }
  }, []);

  const fetchSheetStatus = useCallback(async (): Promise<GoogleSheetStatusPayload | null> => {
    if (!authToken) return null;
    setIsLoadingStatus(true);
    setStatusError(null);
    try {
      const res = await fetch('/api/google-sheets/status', {
        method: 'GET',
        headers: { Authorization: `Bearer ${authToken}` },
        cache: 'no-store',
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setStatusError(err.error || 'Could not load Google Sheets sync status.');
        return null;
      }
      const data = (await res.json()) as GoogleSheetStatusPayload;
      setSheetStatus(data);
      return data;
    } catch {
      setStatusError('Unable to reach the server to check Google Sheets status.');
      return null;
    } finally {
      setIsLoadingStatus(false);
    }
  }, [authToken]);

  useEffect(() => {
    void fetchSheetStatus();
  }, [fetchSheetStatus, currentRevision, adminMutationSeq]);

  // Clear dismissal when a brand new manual Admin mutation occurs
  useEffect(() => {
    if (adminMutationSeq > prevMutationSeqRef.current) {
      prevMutationSeqRef.current = adminMutationSeq;
      setSyncPromptDismissedRev(null);
    }
  }, [adminMutationSeq]);

  const fetchDriveFiles = useCallback(async () => {
    if (!authToken || !googleAccessToken) return;
    setIsLoadingDriveFiles(true);
    setDriveFilesError(null);
    try {
      const res = await fetch('/api/google-sheets/files', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'X-Google-Access-Token': `Bearer ${googleAccessToken}`,
        },
        cache: 'no-store',
      });
      const data = (await res.json().catch(() => ({}))) as {
        files?: DriveSpreadsheetFile[];
        error?: string;
        code?: string;
      };
      if (!res.ok) {
        if (isGoogleTokenError(data.code, res.status)) {
          invalidateGoogleToken(
            data.error || 'Your Google sign-in expired. Please sign in again.'
          );
        }
        setDriveFilesError(data.error || 'Could not list your Google Spreadsheets.');
        return;
      }
      setDriveFiles(Array.isArray(data.files) ? data.files : []);
    } catch {
      setDriveFilesError('Network error while loading Google Drive spreadsheets.');
    } finally {
      setIsLoadingDriveFiles(false);
    }
  }, [authToken, googleAccessToken, invalidateGoogleToken]);

  const fetchSheetPreview = useCallback(async () => {
    if (!authToken || !googleAccessToken || !sheetStatus?.config) return;
    setIsLoadingPreview(true);
    setPreviewError(null);
    try {
      const res = await fetch('/api/google-sheets/preview', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${authToken}`,
          'X-Google-Access-Token': `Bearer ${googleAccessToken}`,
        },
        cache: 'no-store',
      });
      const data = (await res.json().catch(() => ({}))) as SheetPreviewData & {
        error?: string;
        code?: string;
      };
      if (!res.ok) {
        if (isGoogleTokenError(data.code, res.status)) {
          invalidateGoogleToken(
            data.error || 'Your Google sign-in expired. Please sign in again.'
          );
        }
        setPreviewError(data.error || 'Could not load live Google Sheet preview.');
        return;
      }
      setPreview({
        title: data.title,
        spreadsheetUrl: data.spreadsheetUrl,
        tabs: Array.isArray(data.tabs) ? data.tabs : [],
      });
    } catch {
      setPreviewError('Network error while reading Google Sheet preview.');
    } finally {
      setIsLoadingPreview(false);
    }
  }, [authToken, googleAccessToken, invalidateGoogleToken, sheetStatus?.config]);

  const handleGoogleSignIn = useCallback(async () => {
    setIsSigningInGoogle(true);
    setGoogleAuthNotice(null);
    try {
      const result = await googleSignIn();
      setGoogleUser(result.user);
      setGoogleAccessToken(result.accessToken);
      showToast(`Connected Google account (${result.user.email || 'Google'})`);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or blocked. Allow pop-ups and try again.';
      setGoogleAuthNotice(msg);
    } finally {
      setIsSigningInGoogle(false);
    }
  }, [showToast]);

  const handleGoogleSignOut = useCallback(async () => {
    await googleSignOut();
    setGoogleUser(null);
    setGoogleAccessToken(null);
    setDriveFiles([]);
    setPreview(null);
    setGoogleAuthNotice(null);
    showToast('Disconnected Google account');
  }, [showToast]);

  const requestAction = useCallback((action: PendingSheetAction) => {
    setActionError(null);
    setPendingAction(action);
  }, []);

  const cancelAction = useCallback(() => {
    if (isExecutingAction) return;
    setActionError(null);
    setPendingAction(null);
  }, [isExecutingAction]);

  const confirmAndExecuteAction = useCallback(async () => {
    if (!pendingAction || !authToken) return;

    if (pendingAction.kind !== 'unlink' && !googleAccessToken) {
      setActionError('Please click Sign in with Google first.');
      return;
    }

    setIsExecutingAction(true);
    setActionError(null);
    try {
      let url = '';
      let method: 'POST' | 'DELETE' = 'POST';
      let body: Record<string, unknown> | undefined;

      if (pendingAction.kind === 'create') {
        url = '/api/google-sheets/create';
        body = { title: pendingAction.title };
      } else if (pendingAction.kind === 'link') {
        url = '/api/google-sheets/link';
        body = { spreadsheet: pendingAction.spreadsheet };
      } else if (pendingAction.kind === 'sync') {
        url = '/api/google-sheets/sync';
        body = {};
      } else {
        url = '/api/google-sheets/link';
        method = 'DELETE';
      }

      const headers: Record<string, string> = {
        Authorization: `Bearer ${authToken}`,
      };
      if (pendingAction.kind !== 'unlink' && googleAccessToken) {
        headers['X-Google-Access-Token'] = `Bearer ${googleAccessToken}`;
      }
      if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
      }

      const res = await fetch(url, {
        method,
        headers,
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
      const data = (await res.json().catch(() => ({}))) as {
        config?: GoogleSheetConfigView;
        error?: string;
        code?: string;
      };

      if (!res.ok) {
        if (isGoogleTokenError(data.code, res.status)) {
          invalidateGoogleToken(
            data.error || 'Google session expired. Please sign in again.'
          );
        }
        setActionError(data.error || 'Google Sheets action failed.');
        return;
      }

      setPendingAction(null);
      const updatedStatus = await fetchSheetStatus();

      if (pendingAction.kind === 'unlink') {
        setPreview(null);
        showToast('Unlinked Google Sheet from shop');
      } else if (pendingAction.kind === 'create') {
        showToast('Created and synced new Google Sheet');
      } else if (pendingAction.kind === 'link') {
        showToast('Linked Google Sheet and synced all tabs');
      } else {
        showToast('Synced Products, Inventory & Orders to Google Sheet');
      }

      if (pendingAction.kind !== 'unlink' && updatedStatus?.config) {
        void fetchSheetPreview();
      }
    } catch {
      setActionError('Unable to reach server while updating Google Sheets.');
    } finally {
      setIsExecutingAction(false);
    }
  }, [
    authToken,
    fetchSheetPreview,
    fetchSheetStatus,
    googleAccessToken,
    invalidateGoogleToken,
    pendingAction,
    showToast,
  ]);

  const saveWebhookUrl = useCallback(
    async (webhookUrl: string): Promise<{ ok: boolean; error?: string }> => {
      if (!authToken) return { ok: false, error: 'Admin sign-in required.' };
      try {
        const res = await fetch('/api/google-sheets/webhook', {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${authToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ webhookUrl }),
        });
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          return {
            ok: false,
            error: data.error || 'Could not save webhook URL.',
          };
        }
        await fetchSheetStatus();
        showToast(
          webhookUrl.trim()
            ? 'Saved Apps Script webhook for automatic background sync'
            : 'Cleared Apps Script webhook'
        );
        return { ok: true };
      } catch {
        return { ok: false, error: 'Network error while saving webhook.' };
      }
    },
    [authToken, fetchSheetStatus, showToast]
  );

  const showSyncPromptBanner = Boolean(
    sheetStatus?.config &&
      sheetStatus.needsSync &&
      googleAccessToken &&
      syncPromptDismissedRev !== sheetStatus.currentRevision
  );

  const dismissSyncPromptBanner = useCallback(() => {
    if (sheetStatus?.currentRevision) {
      setSyncPromptDismissedRev(sheetStatus.currentRevision);
    }
  }, [sheetStatus?.currentRevision]);

  return {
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
    pendingAction,
    isExecutingAction,
    actionError,
    requestAction,
    cancelAction,
    confirmAndExecuteAction,
    saveWebhookUrl,
    showSyncPromptBanner,
    dismissSyncPromptBanner,
  };
}
