import React, { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { AdminApp } from './admin/AdminApp.tsx';
import { LandingPage } from './landing/LandingPage.tsx';
import { ErrorBoundary } from './components/BrandEmblem.tsx';
import './index.css';

type AppView = 'landing' | 'customer' | 'admin';

function isMobileDeviceOrViewport(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isMobileUa = /Android|webOS|iPhone|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);
  const isMobileWidth = window.innerWidth <= 640;
  return isMobileUa || isMobileWidth;
}

function getExplicitView(): AppView | null {
  const params = new URLSearchParams(window.location.search);
  const viewParam = params.get('view');
  if (viewParam === 'customer' || window.location.hash === '#customer') {
    return 'customer';
  }
  if (viewParam === 'admin' || window.location.hash === '#admin') {
    return 'admin';
  }
  if (viewParam === 'landing' || window.location.hash === '#landing') {
    return 'landing';
  }
  return null;
}

function getInitialView(): AppView {
  const explicit = getExplicitView();
  if (explicit) return explicit;
  // On mobile phones, launch the Customer Mobile App directly for testing; on desktop, show the Public Landing Website.
  return isMobileDeviceOrViewport() ? 'customer' : 'landing';
}

function GraveCareRoot() {
  const [view, setView] = useState<AppView>(getInitialView);

  const navigateToView = useCallback((next: AppView) => {
    setView(next);
    const url = new URL(window.location.href);
    if (next === 'landing') {
      url.searchParams.delete('view');
      url.hash = '';
    } else {
      url.searchParams.set('view', next);
      url.hash = '';
    }
    window.history.replaceState({}, '', url.toString());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onSwitchView = (event: Event) => {
      const custom = event as CustomEvent<AppView>;
      if (
        custom.detail === 'admin' ||
        custom.detail === 'customer' ||
        custom.detail === 'landing'
      ) {
        navigateToView(custom.detail);
      }
    };
    const onResize = () => {
      if (getExplicitView() !== null) return;
      setView(isMobileDeviceOrViewport() ? 'customer' : 'landing');
    };
    window.addEventListener('gravecare:switch-view', onSwitchView);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('gravecare:switch-view', onSwitchView);
      window.removeEventListener('resize', onResize);
    };
  }, [navigateToView]);

  if (view === 'customer') {
    return <App />;
  }

  if (view === 'admin') {
    return (
      <AdminApp
        onSwitchToCustomerApp={() => navigateToView('customer')}
        onSwitchToLandingPage={() => navigateToView('landing')}
      />
    );
  }

  return (
    <LandingPage
      onOpenCustomerApp={() => navigateToView('customer')}
      onOpenAdminLogin={() => navigateToView('admin')}
    />
  );
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <GraveCareRoot />
  </ErrorBoundary>,
);
