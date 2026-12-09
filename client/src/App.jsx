import { useCallback, useEffect, useState } from 'react';
import SiteFooter from './components/SiteFooter.jsx';
import SiteHeader from './components/SiteHeader.jsx';
import BrowsePage from './pages/BrowsePage.jsx';
import HomePage from './pages/HomePage.jsx';
import ReportPage from './pages/ReportPage.jsx';
import SignInPage from './pages/SignInPage.jsx';

const pageTitles = {
  '/': 'FindIt AI — Lost & Found',
  '/browse': 'Browse items — FindIt AI',
  '/report-lost': 'Report a lost item — FindIt AI',
  '/report-found': 'Report a found item — FindIt AI',
  '/sign-in': 'Sign in — FindIt AI',
};

function normalizePath(pathname) {
  return pathname.replace(/\/+$/, '') || '/';
}

function NotFoundPage({ navigate }) {
  return (
    <section className="mx-auto max-w-3xl px-5 py-24 text-center sm:py-32">
      <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#55713e]">Page not found</p>
      <h1 id="page-title" tabIndex={-1} className="mt-4 text-4xl font-semibold tracking-tight text-[#17382e]">We couldn’t find that page.</h1>
      <p className="mx-auto mt-4 max-w-xl leading-7 text-[#53645d]">The address may have changed. Head back to the FindIt AI homepage to continue.</p>
      <button type="button" onClick={() => navigate('/')} className="mt-8 rounded-full bg-[#17382e] px-6 py-3 text-sm font-semibold text-white hover:bg-[#285344]">Go to home</button>
    </section>
  );
}

function App() {
  const [pathname, setPathname] = useState(() => normalizePath(window.location.pathname));

  const navigate = useCallback((to) => {
    const nextPath = normalizePath(to);
    if (normalizePath(window.location.pathname) !== nextPath) {
      window.history.pushState({}, '', nextPath);
      setPathname(nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setPathname(normalizePath(window.location.pathname));
      window.scrollTo({ top: 0, behavior: 'instant' });
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    document.title = pageTitles[pathname] ?? 'FindIt AI — Lost & Found';
    window.requestAnimationFrame(() => document.getElementById('page-title')?.focus({ preventScroll: true }));
  }, [pathname]);

  let page;
  switch (pathname) {
    case '/': page = <HomePage navigate={navigate} />; break;
    case '/browse': page = <BrowsePage navigate={navigate} />; break;
    case '/report-lost': page = <ReportPage kind="lost" navigate={navigate} />; break;
    case '/report-found': page = <ReportPage kind="found" navigate={navigate} />; break;
    case '/sign-in': page = <SignInPage navigate={navigate} />; break;
    default: page = <NotFoundPage navigate={navigate} />;
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f7f8f4] text-[#17382e]">
      <a className="skip-link" href="#main-content">Skip to content</a>
      <SiteHeader pathname={pathname} navigate={navigate} />
      <main id="main-content" className="flex-1" tabIndex={-1}>{page}</main>
      <SiteFooter navigate={navigate} />
    </div>
  );
}

export default App;
