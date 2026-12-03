import React from 'react';
import AppShell from '../../components/AppShell';

const navItems = [
  { to: '/teacher/dashboard', icon: 'home', label: 'Dashboard' },
  { to: '/teacher/reports', icon: 'chart', label: 'Reports' },
];

export default function TeacherLayout({ children }) {
  return (
    <AppShell navItems={navItems} portal="Teacher portal">
      {children}
    </AppShell>
  );
}
