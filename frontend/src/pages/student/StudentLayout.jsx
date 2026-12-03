import React, { createContext, useCallback, useContext, useState } from 'react';
import AppShell from '../../components/AppShell';
import QRScanner from './QRScanner';

const navItems = [
  { to: '/student/dashboard', icon: 'home', label: 'Home' },
  { to: '/student/history', icon: 'calendar', label: 'History' },
];

const ScannerContext = createContext({ openScanner: () => {} });
export const useScanner = () => useContext(ScannerContext);

export default function StudentLayout({ children, onScanComplete }) {
  const [showScanner, setShowScanner] = useState(false);
  const openScanner = useCallback(() => setShowScanner(true), []);

  const handleClose = () => {
    setShowScanner(false);
    onScanComplete?.();
  };

  return (
    <ScannerContext.Provider value={{ openScanner }}>
      <AppShell
        navItems={navItems}
        portal="Student portal"
        primaryAction={{ label: 'Scan QR code', icon: 'scan', onClick: openScanner }}
      >
        {children}
      </AppShell>
      {showScanner && <QRScanner onClose={handleClose} />}
    </ScannerContext.Provider>
  );
}
