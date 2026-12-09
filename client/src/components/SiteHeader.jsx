import { useState } from 'react';
import Icon from './Icon.jsx';
import RouteLink from './RouteLink.jsx';
import { useAuth } from '../context/AuthContext.jsx';

const navigationItems = [
  { label: 'Home', to: '/' },
  { label: 'Browse Items', to: '/browse' },
  { label: 'Report Lost', to: '/report-lost' },
  { label: 'Report Found', to: '/report-found' },
];

function SiteHeader({ pathname, navigate }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [signOutPending, setSignOutPending] = useState(false);
  const [signOutError, setSignOutError] = useState('');
  const { user, loading: authLoading, signOut } = useAuth();
  const closeMenu = () => setMenuOpen(false);

  async function handleSignOut() {
    setSignOutError('');
    setSignOutPending(true);
    try {
      const { error } = await signOut();
      if (error) setSignOutError(error.message || 'Unable to sign out. Please try again.');
      else closeMenu();
    } catch {
      setSignOutError('Unable to reach the authentication service. Please try again.');
    } finally {
      setSignOutPending(false);
    }
  }

  function renderAccountControl(mobile = false) {
    const className = mobile
      ? 'mt-2 inline-flex min-h-11 items-center justify-center rounded-full bg-[#17382e] px-5 text-sm font-semibold text-white transition hover:bg-[#285344] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52783b] disabled:cursor-wait disabled:opacity-70'
      : 'inline-flex min-h-11 items-center justify-center rounded-full border border-[#cbd5c9] px-5 text-sm font-semibold text-[#17382e] transition hover:border-[#17382e] hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52783b] disabled:cursor-wait disabled:opacity-70';

    if (authLoading) return <span className={className} aria-live="polite">Checking account…</span>;
    if (user) {
      return <button type="button" className={className} onClick={handleSignOut} disabled={signOutPending} aria-label={user.email ? `Sign out ${user.email}` : 'Sign out'}>
        {signOutPending ? 'Signing out…' : 'Sign out'}
      </button>;
    }
    return <RouteLink to="/sign-in" navigate={navigate} onClick={mobile ? closeMenu : undefined} aria-current={pathname === '/sign-in' ? 'page' : undefined} className={className}>Sign in</RouteLink>;
  }

  function renderNavigation(className = '') {
    return (
      <nav aria-label="Main navigation" className={className}>
        {navigationItems.map((item) => (
          <RouteLink key={item.to} to={item.to} navigate={navigate} onClick={closeMenu} aria-current={pathname === item.to ? 'page' : undefined}
            className={`rounded-full px-3 py-2 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52783b] ${pathname === item.to ? 'bg-[#e9eee3] text-[#17382e]' : 'text-[#53645d] hover:bg-[#f1f3ec] hover:text-[#17382e]'}`}>
            {item.label}
          </RouteLink>
        ))}
      </nav>
    );
  }

  return (
    <header className="sticky top-0 z-20 border-b border-[#e1e7dd] bg-[#fbfcf9]/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-3 sm:px-8 lg:px-10">
        <RouteLink to="/" navigate={navigate} onClick={closeMenu} aria-label="FindIt AI home" className="flex shrink-0 items-center gap-2.5 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#52783b]">
          <span className="grid size-10 place-items-center rounded-[14px] bg-[#cbea72] text-[#17382e]"><Icon name="search" size={21} /></span>
          <span className="text-[1.05rem] font-bold tracking-[-0.04em] text-[#17382e]">FindIt AI</span>
        </RouteLink>

        {renderNavigation('hidden items-center gap-1 lg:gap-2 md:flex')}

        <div className="hidden md:block">
          {renderAccountControl()}
        </div>

        <button type="button" className="grid size-11 place-items-center rounded-full border border-[#cbd5c9] text-[#17382e] transition hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52783b] md:hidden" aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'} aria-expanded={menuOpen} aria-controls="mobile-navigation" onClick={() => setMenuOpen((open) => !open)}>
          <Icon name={menuOpen ? 'close' : 'menu'} size={21} />
        </button>
      </div>

      <div id="mobile-navigation" className={`${menuOpen ? 'block' : 'hidden'} border-t border-[#e1e7dd] bg-[#fbfcf9] px-5 pb-5 pt-3 md:hidden`}>
        {renderNavigation('flex flex-col gap-1')}
        {renderAccountControl(true)}
      </div>
      {signOutError && <p role="alert" className="mx-auto max-w-7xl px-5 pb-3 text-sm text-[#793e2f] sm:px-8 lg:px-10">{signOutError}</p>}
    </header>
  );
}

export default SiteHeader;
