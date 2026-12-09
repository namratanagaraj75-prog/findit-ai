import RouteLink from './RouteLink.jsx';

function SiteFooter({ navigate }) {
  const linkClass = 'rounded-sm underline-offset-4 hover:text-[#17382e] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52783b]';
  return (
    <footer className="border-t border-[#e1e7dd] bg-[#fbfcf9]">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-7 text-sm text-[#53645d] sm:px-8 md:flex-row md:items-center md:justify-between lg:px-10">
        <p>FindIt AI <span className="mx-1 text-[#a0aca0]">·</span> A more thoughtful way from lost to found.</p>
        <div className="flex flex-wrap gap-x-5 gap-y-2">
          <RouteLink to="/browse" navigate={navigate} className={linkClass}>Browse items</RouteLink>
          <RouteLink to="/report-lost" navigate={navigate} className={linkClass}>Report lost</RouteLink>
          <RouteLink to="/report-found" navigate={navigate} className={linkClass}>Report found</RouteLink>
        </div>
      </div>
    </footer>
  );
}

export default SiteFooter;
