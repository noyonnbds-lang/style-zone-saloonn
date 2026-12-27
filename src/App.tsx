/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { SalonProvider, useSalon } from './context/SalonContext';
import { HomePage } from './components/home/HomePage';
import { AuthModal } from './components/auth/AuthModal';
import { BarberOnboarding } from './components/auth/BarberOnboarding';
import { CustomerPortal } from './components/customer/CustomerPortal';
import { BarberPortal } from './components/barber/BarberPortal';
import { AdminPortal } from './components/admin/AdminPortal';
import { ToastBanner } from './components/shared/ToastBanner';

const AppRouter: React.FC = () => {
  const { route, currentUser, currentBarber, cloudAdminConnected } = useSalon();

  const renderView = () => {
    if (route === 'customer' && currentUser?.role === 'customer') {
      return <CustomerPortal />;
    }
    if (route === 'barber-onboarding' && currentUser?.role === 'barber') {
      return <BarberOnboarding />;
    }
    if (route === 'barber' && currentUser?.role === 'barber') {
      if (currentBarber && !currentBarber.profileCompleted) {
        return <BarberOnboarding />;
      }
      return <BarberPortal />;
    }
    if (route === 'admin' && currentUser?.role === 'admin' && cloudAdminConnected) {
      return <AdminPortal />;
    }
    return <HomePage />;
  };

  return (
    <>
      {renderView()}
      <AuthModal />
      <ToastBanner />
    </>
  );
};

export default function App() {
  return (
    <SalonProvider>
      <AppRouter />
    </SalonProvider>
  );
}
