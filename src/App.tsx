import { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicWheelView } from './components/PublicWheelView';
import { AdminDashboardView } from './components/AdminDashboardView';

type AppRoute = 'wheel' | 'admin';

function readRouteFromUrl(): AppRoute {
  if (typeof window === 'undefined') return 'wheel';
  const hash = window.location.hash.toLowerCase();
  const search = window.location.search.toLowerCase();
  const pathname = window.location.pathname.toLowerCase();
  if (
    hash.includes('admin') ||
    search.includes('admin') ||
    pathname.endsWith('/admin') ||
    pathname.endsWith('/admin/')
  ) {
    return 'admin';
  }
  return 'wheel';
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>(readRouteFromUrl);

  useEffect(() => {
    const syncRoute = () => {
      setRoute(readRouteFromUrl());
    };
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  function navigateToWheel() {
    if (window.location.search.toLowerCase().includes('admin')) {
      const cleanUrl = window.location.pathname + '#/';
      window.history.pushState({}, '', cleanUrl);
    } else {
      window.location.hash = '#/';
    }
    setRoute('wheel');
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#F4F4F1] text-[#18181B]">
        <header className="bg-white border-b border-zinc-200">
          <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
            <a
              href="#/"
              onClick={(e) => {
                e.preventDefault();
                navigateToWheel();
              }}
              className="font-display text-lg font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0"
            >
              Roda das Cores
            </a>

            {route === 'admin' ? (
              <>
                <nav
                  aria-label="Navegação principal"
                  className="flex items-center gap-6 text-sm font-medium text-zinc-600"
                >
                  <a
                    href="#/"
                    onClick={(e) => {
                      e.preventDefault();
                      navigateToWheel();
                    }}
                    className="whitespace-nowrap shrink-0 transition-colors hover:text-zinc-900"
                  >
                    Roleta
                  </a>
                  <span className="whitespace-nowrap shrink-0 text-zinc-900 underline underline-offset-8 decoration-2">
                    Administração
                  </span>
                </nav>

                <div className="shrink-0">
                  <button
                    type="button"
                    onClick={navigateToWheel}
                    className="px-4 py-2 text-xs font-medium text-white bg-[#18181B] rounded-lg hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Voltar à Roda
                  </button>
                </div>
              </>
            ) : (
              <div className="text-xs font-medium text-zinc-500 whitespace-nowrap shrink-0">
                Sorteio de Equipas
              </div>
            )}
          </div>
        </header>

        <main className="flex-1">
          {route === 'admin' ? <AdminDashboardView /> : <PublicWheelView />}
        </main>
      </div>
    </ErrorBoundary>
  );
}
