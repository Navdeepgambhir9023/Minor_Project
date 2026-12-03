import React, { useState, useEffect, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import Icon from '../../components/Icon';

const READER_ID = 'qr-reader';

const RESULT_META = {
  SUCCESS: { icon: 'checkCircle', tone: 'text-emerald-300 bg-emerald-500/10 ring-emerald-400/25' },
  ALREADY_MARKED: { icon: 'alert', tone: 'text-amber-300 bg-amber-500/10 ring-amber-400/25', title: 'Already checked in' },
  TOKEN_EXPIRED: { icon: 'clock', tone: 'text-red-300 bg-red-500/10 ring-red-400/25', title: 'QR code expired' },
  ERROR: { icon: 'xCircle', tone: 'text-red-300 bg-red-500/10 ring-red-400/25', title: 'Scan failed' },
};

function describeCameraError(err) {
  const text = String(err?.name || err?.message || err || '');
  if (/NotAllowed|Permission/i.test(text)) {
    return 'Camera permission was denied. Allow camera access in your browser settings and try again.';
  }
  if (/NotFound|Overconstrained|no camera/i.test(text)) {
    return 'No camera was found on this device.';
  }
  if (/NotReadable|TrackStart|in use/i.test(text)) {
    return 'The camera is in use by another app. Close it and try again.';
  }
  return 'Could not start the camera.';
}

export default function QRScanner({ onClose }) {
  const scannerRef = useRef(null);
  // Resolves once the previous scanner instance has fully stopped. React StrictMode
  // mounts effects twice in dev; starting a second camera on the same element before
  // the first one is torn down leaves the preview blank.
  const teardownRef = useRef(Promise.resolve());
  const handlingScanRef = useRef(false);
  const [scanResult, setScanResult] = useState(null);
  const [scanning, setScanning] = useState(true);
  const [cameraError, setCameraError] = useState(null);
  const [cameras, setCameras] = useState([]);
  // null = let the browser pick the rear camera; otherwise an explicit deviceId.
  const [cameraId, setCameraId] = useState(null);
  const [activeCameraId, setActiveCameraId] = useState(null);
  const [switching, setSwitching] = useState(false);

  useEffect(() => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Camera access needs a secure connection. Open this page over HTTPS (or on localhost) to scan.'
      );
      return undefined;
    }

    let cancelled = false;
    let scanner = null;

    const onScanSuccess = async (decodedText) => {
      if (handlingScanRef.current) return; // prevent double-scan
      handlingScanRef.current = true;
      try {
        scanner.pause(true);
      } catch {
        // already paused
      }
      setScanning(false);

      try {
        const res = await api.post('/attendance/scan', { token: decodedText });
        setScanResult({
          type: 'SUCCESS',
          message: res.data.message,
          status: res.data.status,
        });
        toast.success(res.data.message);
      } catch (err) {
        const code = err?.response?.data?.code || 'ERROR';
        const message = err?.response?.data?.error || 'Scan failed';
        setScanResult({ type: code, message });
        if (code === 'ALREADY_MARKED') toast.error('Already marked for this session');
        else if (code === 'TOKEN_EXPIRED') toast.error('QR code expired');
        else toast.error(message);
      }
    };

    const started = teardownRef.current.then(async () => {
      if (cancelled) return;
      scanner = new Html5Qrcode(READER_ID, { verbose: false });
      scannerRef.current = scanner;
      await scanner.start(
        cameraId ?? { facingMode: 'environment' },
        { fps: 10, aspectRatio: 1 },
        onScanSuccess,
        () => {
          // Ignore scan errors (QR not found in frame)
        }
      );
      if (cancelled) return;

      if (cameraId) {
        setActiveCameraId(cameraId);
      } else {
        try {
          setActiveCameraId(scanner.getRunningTrackSettings().deviceId ?? null);
        } catch {
          setActiveCameraId(null);
        }
      }
      // Device labels are only exposed once camera permission is granted, so list after start.
      const devices = await Html5Qrcode.getCameras().catch(() => []);
      if (!cancelled) setCameras(devices);
    });

    started
      .catch((err) => {
        if (!cancelled) setCameraError(describeCameraError(err));
      })
      .finally(() => {
        if (!cancelled) setSwitching(false);
      });

    return () => {
      cancelled = true;
      teardownRef.current = started
        .catch(() => {})
        .then(async () => {
          if (!scanner) return;
          if (scanner.isScanning) await scanner.stop();
          scanner.clear();
        })
        .catch(() => {});
    };
  }, [cameraId]);

  const handleSwitchCamera = () => {
    if (cameras.length < 2 || switching) return;
    const currentIndex = cameras.findIndex((c) => c.id === activeCameraId);
    const next = cameras[(currentIndex + 1) % cameras.length];
    setSwitching(true);
    setCameraId(next.id);
  };

  const activeCameraLabel = cameras.find((c) => c.id === activeCameraId)?.label;

  const handleRetry = () => {
    setScanResult(null);
    setScanning(true);
    handlingScanRef.current = false;
    try {
      scannerRef.current?.resume();
    } catch {
      // scanner was not paused
    }
  };

  const resultMeta = scanResult ? RESULT_META[scanResult.type] || RESULT_META.ERROR : null;
  const resultTitle = scanResult
    ? scanResult.type === 'SUCCESS'
      ? scanResult.status === 'late'
        ? 'Marked late'
        : 'You’re checked in'
      : resultMeta.title
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-md animate-fade-in sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Scan QR code"
    >
      <div className="glass-card safe-bottom w-full max-h-[96dvh] overflow-y-auto rounded-b-none bg-surface-800/95 p-5 animate-sheet-up sm:max-w-[400px] sm:rounded-2xl sm:p-6">
        <div className="mx-auto -mt-2 mb-3 h-1 w-10 rounded-full bg-white/15 sm:hidden" />
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-display text-lg font-bold">Scan to check in</h3>
            <p className="text-xs text-white/45">Point your camera at the code on the screen</p>
          </div>
          <button id="close-scanner-btn" onClick={onClose} className="btn-icon -mr-2" aria-label="Close scanner">
            <Icon name="x" className="h-5 w-5" />
          </button>
        </div>

        {/* Camera viewfinder */}
        <div
          className="relative aspect-square overflow-hidden rounded-2xl bg-black ring-1 ring-white/10"
          style={{ display: scanning && !cameraError ? 'block' : 'none' }}
        >
          <div id={READER_ID} className="qr-reader absolute inset-0" />

          {/* Overlay: dimmed edges, corner brackets and a sweeping scan line */}
          <div className="pointer-events-none absolute inset-0">
            <div className="absolute inset-[14%] rounded-2xl shadow-[0_0_0_999px_rgba(0,0,0,0.35)]">
              {['left-0 top-0 border-l-[3px] border-t-[3px] rounded-tl-2xl',
                'right-0 top-0 border-r-[3px] border-t-[3px] rounded-tr-2xl',
                'left-0 bottom-0 border-l-[3px] border-b-[3px] rounded-bl-2xl',
                'right-0 bottom-0 border-r-[3px] border-b-[3px] rounded-br-2xl'].map((c) => (
                <span key={c} className={`absolute h-9 w-9 border-white ${c}`} />
              ))}
              <span className="absolute inset-x-3 h-0.5 rounded-full bg-gradient-to-r from-transparent via-primary-300 to-transparent shadow-[0_0_12px_2px_rgba(129,140,248,0.6)] animate-scan-line" />
            </div>
          </div>

          <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-medium text-white/85 backdrop-blur">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 animate-live-dot" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
            </span>
            {switching ? 'Switching…' : activeCameraLabel ? activeCameraLabel.replace(/\s*\(.*\)$/, '') : 'Camera on'}
          </div>

          {cameras.length > 1 && (
            <button
              id="switch-camera-btn"
              type="button"
              onClick={handleSwitchCamera}
              disabled={switching}
              title={activeCameraLabel ? `Switch camera (current: ${activeCameraLabel})` : 'Switch camera'}
              aria-label="Switch camera"
              className="absolute bottom-3 right-3 z-10 grid h-11 w-11 place-items-center rounded-full border border-white/20
                         bg-black/55 text-white backdrop-blur transition-all hover:bg-black/75 active:scale-95 disabled:opacity-50"
            >
              <Icon name="switchCamera" className={`h-5 w-5 ${switching ? 'animate-pulse' : ''}`} />
            </button>
          )}
        </div>

        {cameraError && (
          <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-5 py-8 text-center">
            <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-red-500/10 text-red-300 ring-1 ring-inset ring-red-400/25">
              <Icon name="camera" className="h-6 w-6" />
            </div>
            <p className="font-semibold">Camera unavailable</p>
            <p className="mx-auto mt-1.5 max-w-xs text-sm text-white/55">{cameraError}</p>
            <button onClick={onClose} className="btn-secondary mt-6 w-full">
              Close
            </button>
          </div>
        )}

        {/* Result */}
        {scanResult && resultMeta && (
          <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-5 py-8 text-center animate-slide-up">
            <div className={`mx-auto mb-4 grid h-16 w-16 place-items-center rounded-full ring-1 ring-inset ${resultMeta.tone}`}>
              <Icon name={resultMeta.icon} className="h-8 w-8" />
            </div>
            <p className="font-display text-xl font-bold">{resultTitle}</p>
            <p className="mx-auto mt-1.5 max-w-xs text-sm text-white/55">{scanResult.message}</p>

            <div className="mt-6 flex gap-3">
              {scanResult.type !== 'SUCCESS' && (
                <button id="retry-scan-btn" onClick={handleRetry} className="btn-primary flex-1">
                  Try again
                </button>
              )}
              <button onClick={onClose} className={`${scanResult.type === 'SUCCESS' ? 'btn-primary' : 'btn-secondary'} flex-1`}>
                {scanResult.type === 'SUCCESS' ? 'Done' : 'Close'}
              </button>
            </div>
          </div>
        )}

        {!scanResult && !cameraError && (
          <p className="mt-4 flex items-center justify-center gap-1.5 text-center text-xs text-white/35">
            <Icon name="shield" className="h-3.5 w-3.5" />
            Codes refresh every few seconds, so scan the live one in class
          </p>
        )}
      </div>
    </div>
  );
}
