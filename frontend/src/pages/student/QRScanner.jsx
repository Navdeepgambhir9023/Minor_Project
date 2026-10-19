import React, { useState, useEffect, useRef } from 'react';
import { Html5QrcodeScanner, Html5QrcodeScanType } from 'html5-qrcode';
import api from '../../api/axios';
import toast from 'react-hot-toast';

const SCAN_RESULT_ICONS = {
  SUCCESS: { icon: '✅', color: 'text-emerald-400', bg: 'bg-emerald-500/10 border-emerald-500/30' },
  ALREADY_MARKED: { icon: '⚠️', color: 'text-amber-400', bg: 'bg-amber-500/10 border-amber-500/30' },
  TOKEN_EXPIRED: { icon: '⏰', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/30' },
  ERROR: { icon: '❌', color: 'text-red-400', bg: 'bg-red-500/10 border-red-500/30' },
};

export default function QRScanner({ onClose }) {
  const scannerRef = useRef(null);
  const [scanResult, setScanResult] = useState(null);
  const [scanning, setScanning] = useState(true);

  useEffect(() => {
    const scanner = new Html5QrcodeScanner(
      'qr-reader',
      {
        fps: 10,
        qrbox: { width: 220, height: 220 },
        supportedScanTypes: [Html5QrcodeScanType.SCAN_TYPE_CAMERA],
        rememberLastUsedCamera: true,
      },
      false
    );

    scanner.render(
      async (decodedText) => {
        if (scanResult) return; // prevent double-scan
        scanner.pause(true);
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
      },
      (error) => {
        // Ignore scan errors (QR not found in frame)
      }
    );

    scannerRef.current = scanner;

    return () => {
      scanner.clear().catch(() => {});
    };
  }, []);

  const handleRetry = () => {
    setScanResult(null);
    setScanning(true);
    if (scannerRef.current) {
      scannerRef.current.resume();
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
        <div id="qr-reader" className="rounded-xl overflow-hidden" style={{ display: scanning ? 'block' : 'none' }} />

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
