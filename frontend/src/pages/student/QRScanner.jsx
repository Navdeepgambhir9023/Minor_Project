import React, { useState, useEffect, useRef } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import api from '../../api/axios';
import toast from 'react-hot-toast';

const READER_ID = 'qr-reader';

const SCAN_RESULT_ICONS = {
  SUCCESS: { icon: '✅', color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/30' },
  ALREADY_MARKED: { icon: '⚠️', color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/30' },
  TOKEN_EXPIRED: { icon: '⏰', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/30' },
  ERROR: { icon: '❌', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/30' },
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

// Keep the scan box inside the video, whatever size the camera feed renders at.
const qrbox = (width, height) => {
  const size = Math.max(50, Math.floor(Math.min(width, height) * 0.7));
  return { width: size, height: size };
};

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
        { fps: 10, qrbox, aspectRatio: 1 },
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

  const resultMeta = scanResult ? SCAN_RESULT_ICONS[scanResult.type] || SCAN_RESULT_ICONS.ERROR : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="glass-card w-full max-w-sm p-6 animate-slide-up">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-bold text-lg">📷 Scan QR Code</h3>
          <button id="close-scanner-btn" onClick={onClose} className="text-white/40 hover:text-white transition-colors">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* QR Reader container */}
        <div className="relative" style={{ display: scanning && !cameraError ? 'block' : 'none' }}>
          <div id={READER_ID} className="rounded-xl overflow-hidden bg-black" />

          {cameras.length > 1 && (
            <button
              id="switch-camera-btn"
              type="button"
              onClick={handleSwitchCamera}
              disabled={switching}
              title={activeCameraLabel ? `Switch camera (current: ${activeCameraLabel})` : 'Switch camera'}
              aria-label="Switch camera"
              className="absolute bottom-3 right-3 z-10 w-11 h-11 rounded-full flex items-center justify-center
                         bg-black/60 border border-white/20 text-white backdrop-blur-sm
                         hover:bg-black/80 transition-colors disabled:opacity-50"
            >
              <svg className={`w-5 h-5 ${switching ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>
          )}
        </div>

        {cameraError && (
          <div className={`rounded-xl p-5 text-center border ${SCAN_RESULT_ICONS.ERROR.bg}`}>
            <p className="text-5xl mb-3">📷</p>
            <p className={`font-bold text-lg ${SCAN_RESULT_ICONS.ERROR.color}`}>Camera unavailable</p>
            <p className="text-white/60 text-sm mt-2">{cameraError}</p>
            <button onClick={onClose} className="btn-secondary w-full mt-5">
              Close
            </button>
          </div>
        )}

        {/* Result display */}
        {scanResult && resultMeta && (
          <div className={`rounded-xl p-5 text-center border ${resultMeta.bg} animate-slide-up`}>
            <p className="text-5xl mb-3">{resultMeta.icon}</p>
            <p className={`font-bold text-lg ${resultMeta.color}`}>
              {scanResult.type === 'SUCCESS'
                ? scanResult.status === 'late' ? 'Marked Late' : 'Marked Present!'
                : scanResult.type === 'ALREADY_MARKED'
                ? 'Already Scanned'
                : 'Scan Failed'}
            </p>
            <p className="text-white/60 text-sm mt-2">{scanResult.message}</p>

            <div className="flex gap-3 mt-5">
              {scanResult.type !== 'SUCCESS' && (
                <button id="retry-scan-btn" onClick={handleRetry} className="btn-primary flex-1">
                  Try Again
                </button>
              )}
              <button onClick={onClose} className="btn-secondary flex-1">
                {scanResult.type === 'SUCCESS' ? 'Done' : 'Close'}
              </button>
            </div>
          </div>
        )}

        <p className="text-white/30 text-xs text-center mt-4">
          Point your camera at the QR code shown by your teacher
        </p>
      </div>
    </div>
  );
}
