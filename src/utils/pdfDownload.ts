/**
 * Mobile-safe PDF blob download helper.
 *
 * - On mobile touch browsers/WebViews that support Web Share Level 2 (`navigator.canShare({ files })`),
 *   uses the native share/save sheet so iOS Safari / Capacitor users can save to Files or AirDrop.
 * - Falls back to `<a download>` with a generous 10-second ObjectURL revoke delay so mobile download
 *   managers never race against premature `revokeObjectURL`.
 */

export interface PdfDownloadEnv {
  userAgent?: string;
  canShare?: (data: ShareData) => boolean;
  share?: (data: ShareData) => Promise<void>;
  createObjectURL?: (blob: Blob) => string;
  revokeObjectURL?: (url: string) => void;
  createAnchor?: () => {
    href: string;
    download: string;
    rel: string;
    click: () => void;
    remove: () => void;
  };
  appendAnchor?: (el: unknown) => void;
  schedule?: (fn: () => void, ms: number) => void;
}

export const isPdfSharePreferred = (userAgent?: string): boolean => {
  const ua = userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  return /iPhone|iPad|iPod|Android|Mobile/i.test(ua);
};

export const savePdfBlob = async (
  blob: Blob,
  filename: string,
  env?: PdfDownloadEnv,
): Promise<'share' | 'cancelled' | 'download'> => {
  const ua = env?.userAgent ?? (typeof navigator !== 'undefined' ? navigator.userAgent : '');
  const canShare =
    env?.canShare ??
    (typeof navigator !== 'undefined' && typeof navigator.canShare === 'function'
      ? navigator.canShare.bind(navigator)
      : undefined);
  const share =
    env?.share ??
    (typeof navigator !== 'undefined' && typeof navigator.share === 'function'
      ? navigator.share.bind(navigator)
      : undefined);

  if (isPdfSharePreferred(ua) && canShare && share && typeof File !== 'undefined') {
    try {
      const file = new File([blob], filename, { type: 'application/pdf' });
      const shareData: ShareData = { title: filename, files: [file] };
      if (canShare(shareData)) {
        await share(shareData);
        return 'share';
      }
    } catch (err: unknown) {
      const name = (err as { name?: string } | null)?.name;
      if (name === 'AbortError') {
        return 'cancelled';
      }
      // Fall through to standard anchor download if native share fails.
    }
  }

  const createObjectURL = env?.createObjectURL ?? ((b: Blob) => window.URL.createObjectURL(b));
  const revokeObjectURL = env?.revokeObjectURL ?? ((u: string) => window.URL.revokeObjectURL(u));
  const createAnchor = env?.createAnchor ?? (() => document.createElement('a'));
  const appendAnchor =
    env?.appendAnchor ?? ((el: unknown) => document.body.appendChild(el as Node));
  const schedule = env?.schedule ?? ((fn: () => void, ms: number) => {
    window.setTimeout(fn, ms);
  });

  const downloadUrl = createObjectURL(blob);
  const link = createAnchor();
  link.href = downloadUrl;
  link.download = filename;
  link.rel = 'noopener';
  appendAnchor(link);
  link.click();
  schedule(() => {
    revokeObjectURL(downloadUrl);
    link.remove();
  }, 10_000);
  return 'download';
};
