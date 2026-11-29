import assert from 'node:assert/strict';
import { savePdfBlob, isPdfSharePreferred } from './pdfDownload.ts';

// 1. Mobile UA detection
assert.equal(isPdfSharePreferred('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)'), true);
assert.equal(isPdfSharePreferred('Mozilla/5.0 (Linux; Android 15; Pixel 9)'), true);
assert.equal(isPdfSharePreferred('Mozilla/5.0 (Windows NT 10.0; Win64; x64)'), false);

// 2. Desktop uses anchor download with delayed revoke (>= 5000ms)
{
  let clicked = false;
  let downloadedName = '';
  let revokedAfterMs = 0;
  const mockLink = {
    href: '',
    download: '',
    rel: '',
    click() {
      clicked = true;
      downloadedName = this.download;
    },
    remove() {},
  };
  const fakeEnv = {
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    createObjectURL: () => 'blob:mock-pdf',
    revokeObjectURL: () => {},
    createAnchor: () => mockLink,
    appendAnchor: () => {},
    schedule: (_fn, ms) => {
      revokedAfterMs = ms;
    },
  };
  const blob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
  const mode = await savePdfBlob(blob, 'omiver-biomarker-report-1.pdf', fakeEnv);
  assert.equal(mode, 'download');
  assert.equal(clicked, true);
  assert.equal(downloadedName, 'omiver-biomarker-report-1.pdf');
  assert.ok(revokedAfterMs >= 5000, `Expected delayed revoke >= 5000ms, got ${revokedAfterMs}`);
}

// 3. Mobile with Web Share file support uses native share sheet
{
  let sharedFilename = '';
  const fakeEnv = {
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',
    canShare: () => true,
    share: async (data) => {
      sharedFilename = data.files?.[0]?.name || '';
    },
  };
  const blob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
  const mode = await savePdfBlob(blob, 'omiver-biomarker-report-7.pdf', fakeEnv);
  assert.equal(mode, 'share');
  assert.equal(sharedFilename, 'omiver-biomarker-report-7.pdf');
}

// 4. Mobile user cancelling native share sheet does not throw
{
  const fakeEnv = {
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)',
    canShare: () => true,
    share: async () => {
      const err = new Error('User cancelled');
      err.name = 'AbortError';
      throw err;
    },
  };
  const blob = new Blob(['%PDF-1.4'], { type: 'application/pdf' });
  const mode = await savePdfBlob(blob, 'omiver-biomarker-report-7.pdf', fakeEnv);
  assert.equal(mode, 'cancelled');
}

console.log('ALL PDF DOWNLOAD UTIL TESTS PASSED');
