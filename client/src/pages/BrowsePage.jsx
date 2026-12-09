import { useCallback, useEffect, useState } from 'react';
import Icon from '../components/Icon.jsx';
import PageIntro from '../components/PageIntro.jsx';
import RouteLink from '../components/RouteLink.jsx';
import { fetchPublicReports, REPORT_CATEGORIES } from '../lib/reports.js';

const PAGE_LIMIT = 12;

const REPORT_TYPE_FILTERS = [
  { value: '', label: 'All reports' },
  { value: 'lost', label: 'Lost' },
  { value: 'found', label: 'Found' },
];

function formatDate(dateString) {
  if (!dateString) return 'Not specified';
  const [year, month, day] = String(dateString).split('-').map(Number);
  if (!year || !month || !day) return dateString;
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function formatTimestamp(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
}

function ReportCard({ report }) {
  const isLost = report.reportType === 'lost';

  return (
    <article className="flex h-full flex-col justify-between rounded-[1.6rem] border border-[#e0e7dc] bg-white p-6 transition hover:border-[#c6d4be]">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] ${
              isLost
                ? 'border border-[#ebd0c2] bg-[#fdf3ee] text-[#8a452d]'
                : 'border border-[#cde0c0] bg-[#eef5e8] text-[#335834]'
            }`}
          >
            {isLost ? 'Lost' : 'Found'}
          </span>
          {report.category && (
            <span className="rounded-full bg-[#f2f5ee] px-3 py-1 text-xs font-medium text-[#53645d]">
              {report.category}
            </span>
          )}
        </div>

        <h2 className="mt-4 text-xl font-semibold tracking-tight text-[#203b30]">
          {report.title}
        </h2>
        <p className="mt-2.5 line-clamp-4 whitespace-pre-line text-sm leading-6 text-[#53645d]">
          {report.publicDescription}
        </p>
      </div>

      <dl className="mt-6 grid gap-2.5 border-t border-[#ebf0e7] pt-4 text-xs text-[#53645d]">
        <div className="flex items-start gap-2">
          <dt className="sr-only">General area</dt>
          <Icon name="pin" size={15} className="mt-0.5 shrink-0 text-[#55713e]" />
          <dd className="font-medium text-[#294239]">{report.coarseLocation || 'General area not specified'}</dd>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[#627268]">
          <div>
            <dt className="inline">{isLost ? 'Last seen: ' : 'Found: '}</dt>
            <dd className="inline font-medium text-[#34483e]">{formatDate(report.approxEventDate)}</dd>
          </div>
          {report.createdAt && (
            <div>
              <dt className="sr-only">Posted</dt>
              <dd>Posted {formatTimestamp(report.createdAt)}</dd>
            </div>
          )}
        </div>
      </dl>
    </article>
  );
}

function BrowsePage({ navigate }) {
  const [reportType, setReportType] = useState('');
  const [category, setCategory] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  const [reports, setReports] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: PAGE_LIMIT,
    totalItems: 0,
    totalPages: 0,
    hasNextPage: false,
    hasPreviousPage: false,
  });
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch((prev) => {
        const next = searchInput.trim();
        if (prev !== next) {
          setPage(1);
        }
        return next;
      });
    }, 280);

    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setErrorMessage('');

    fetchPublicReports({
      reportType,
      category,
      search: debouncedSearch,
      page,
      limit: PAGE_LIMIT,
      signal: controller.signal,
    })
      .then((result) => {
        if (controller.signal.aborted) return;

        if (!result.ok) {
          setErrorMessage(result.error.message);
          setReports([]);
          return;
        }

        setReports(result.data?.reports ?? []);
        if (result.data?.pagination) {
          setPagination(result.data.pagination);
        }
      })
      .catch((error) => {
        if (error?.name === 'AbortError') return;
        setErrorMessage('Could not reach the server to load public reports. Please try again.');
        setReports([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [reportType, category, debouncedSearch, page, reloadKey]);

  const hasActiveFilters = Boolean(reportType || category || debouncedSearch);

  const handleReportTypeChange = useCallback((nextType) => {
    setReportType(nextType);
    setPage(1);
  }, []);

  const handleCategoryChange = useCallback((event) => {
    setCategory(event.target.value);
    setPage(1);
  }, []);

  const handleSearchSubmit = useCallback((event) => {
    event.preventDefault();
    const trimmed = searchInput.trim();
    setDebouncedSearch(trimmed);
    setPage(1);
  }, [searchInput]);

  const handleResetFilters = useCallback(() => {
    setReportType('');
    setCategory('');
    setSearchInput('');
    setDebouncedSearch('');
    setPage(1);
  }, []);

  const handlePageChange = useCallback((nextPage) => {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const startItem = pagination.totalItems === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1;
  const endItem = Math.min(pagination.page * pagination.limit, pagination.totalItems);

  return (
    <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16 lg:px-10 lg:py-20">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <PageIntro
          eyebrow="Browse items"
          title="A place for possible reunions."
          description="Browse published lost and found reports. Only public item details and general locations are shown."
        />
        <div className="flex flex-wrap gap-3">
          <RouteLink
            to="/report-lost"
            navigate={navigate}
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#17382e] px-5 text-sm font-semibold text-white transition hover:bg-[#285344] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52783b]"
          >
            Report Lost
          </RouteLink>
          <RouteLink
            to="/report-found"
            navigate={navigate}
            className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#cbd5c9] bg-white px-5 text-sm font-semibold text-[#17382e] transition hover:border-[#17382e] hover:bg-[#f1f4ec] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52783b]"
          >
            Report Found
          </RouteLink>
        </div>
      </div>

      <section aria-label="Filter and search reports" className="mt-10 rounded-[1.7rem] border border-[#e0e7dc] bg-white p-5 sm:p-6">
        <form onSubmit={handleSearchSubmit} className="grid gap-4 lg:grid-cols-[auto_220px_minmax(0,1fr)_auto] lg:items-end">
          <div>
            <span className="block text-xs font-semibold uppercase tracking-[0.1em] text-[#53645d]">Report type</span>
            <div className="mt-2 inline-flex rounded-full bg-[#f1f3ec] p-1" role="group" aria-label="Filter by report type">
              {REPORT_TYPE_FILTERS.map((option) => {
                const active = reportType === option.value;
                return (
                  <button
                    key={option.label}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleReportTypeChange(option.value)}
                    className={`min-h-9 rounded-full px-4 text-sm font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52783b] ${
                      active
                        ? 'bg-white text-[#17382e] shadow-sm'
                        : 'text-[#53645d] hover:text-[#17382e]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </div>

          <label htmlFor="browse-category" className="block text-xs font-semibold uppercase tracking-[0.1em] text-[#53645d]">
            Category
            <select
              id="browse-category"
              name="category"
              value={category}
              onChange={handleCategoryChange}
              className="mt-2 block min-h-11 w-full rounded-xl border border-[#d7dfd4] bg-white px-3.5 text-sm font-normal normal-case tracking-normal text-[#17382e] outline-none transition focus:border-[#52783b] focus:ring-2 focus:ring-[#52783b]/20"
            >
              <option value="">All categories</option>
              {REPORT_CATEGORIES.map((itemCategory) => (
                <option key={itemCategory} value={itemCategory}>{itemCategory}</option>
              ))}
            </select>
          </label>

          <label htmlFor="browse-search" className="block text-xs font-semibold uppercase tracking-[0.1em] text-[#53645d]">
            Search
            <div className="relative mt-2">
              <Icon name="search" size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6e7e74]" />
              <input
                id="browse-search"
                name="search"
                type="search"
                maxLength={120}
                placeholder="Search by item title or description…"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                className="block min-h-11 w-full rounded-xl border border-[#d7dfd4] bg-white pl-10 pr-3.5 text-sm font-normal normal-case tracking-normal text-[#17382e] outline-none transition placeholder:text-[#78857d] focus:border-[#52783b] focus:ring-2 focus:ring-[#52783b]/20"
              />
            </div>
          </label>

          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#17382e] px-5 text-sm font-semibold text-white transition hover:bg-[#285344] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52783b]"
            >
              Search
            </button>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#cbd5c9] bg-white px-4 text-sm font-semibold text-[#17382e] transition hover:bg-[#f1f4ec] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52783b]"
              >
                Clear
              </button>
            )}
          </div>
        </form>
      </section>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm text-[#53645d]">
        {!loading && !errorMessage && (
          <p aria-live="polite">
            {pagination.totalItems === 0
              ? 'No published reports match your selection.'
              : `Showing ${startItem}–${endItem} of ${pagination.totalItems} published ${pagination.totalItems === 1 ? 'report' : 'reports'}`}
          </p>
        )}
      </div>

      {loading && (
        <div role="status" className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-label="Loading public reports">
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-56 animate-pulse rounded-[1.6rem] border border-[#e0e7dc] bg-white p-6">
              <div className="flex justify-between">
                <span className="h-6 w-16 rounded-full bg-[#ebf0e7]" />
                <span className="h-6 w-24 rounded-full bg-[#f2f5ee]" />
              </div>
              <div className="mt-5 h-6 w-2/3 rounded-lg bg-[#ebf0e7]" />
              <div className="mt-3 h-4 w-full rounded bg-[#f2f5ee]" />
              <div className="mt-2 h-4 w-4/5 rounded bg-[#f2f5ee]" />
              <div className="mt-10 h-4 w-1/2 rounded bg-[#ebf0e7]" />
            </div>
          ))}
          <span className="sr-only">Loading published item reports…</span>
        </div>
      )}

      {!loading && errorMessage && (
        <section role="alert" className="mt-6 rounded-[1.7rem] border border-[#e8c7b8] bg-[#fff7f2] p-6 text-center sm:p-10">
          <h2 className="text-xl font-semibold tracking-tight text-[#793e2f]">Unable to load reports</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#793e2f]">{errorMessage}</p>
          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            className="mt-5 inline-flex min-h-11 items-center justify-center rounded-full bg-[#17382e] px-5 text-sm font-semibold text-white transition hover:bg-[#285344] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52783b]"
          >
            Try again
          </button>
        </section>
      )}

      {!loading && !errorMessage && reports.length === 0 && (
        <section className="mt-6 rounded-[2rem] border border-[#e0e7dc] bg-white px-6 py-14 text-center sm:px-12 sm:py-20" aria-labelledby="browse-empty-title">
          <span className="mx-auto grid size-16 place-items-center rounded-[1.4rem] bg-[#eaf1e4] text-[#45653b]"><Icon name="search" size={30} /></span>
          <h2 id="browse-empty-title" className="mt-6 text-2xl font-semibold tracking-tight text-[#203b30] sm:text-3xl">
            {hasActiveFilters ? 'No matching reports found' : 'No published reports yet'}
          </h2>
          <p className="mx-auto mt-3 max-w-xl leading-7 text-[#53645d]">
            {hasActiveFilters
              ? 'Try clearing your search or choosing a different category or report type.'
              : 'When users submit lost or found reports, their public item details will appear here.'}
          </p>
          <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#17382e] px-5 text-sm font-semibold text-white transition hover:bg-[#285344]"
              >
                Reset filters
              </button>
            ) : (
              <>
                <RouteLink to="/report-lost" navigate={navigate} className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#17382e] px-5 text-sm font-semibold text-white hover:bg-[#285344]">
                  Report Lost
                </RouteLink>
                <RouteLink to="/report-found" navigate={navigate} className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#cbd5c9] bg-white px-5 text-sm font-semibold text-[#17382e] hover:bg-[#f1f4ec]">
                  Report Found
                </RouteLink>
              </>
            )}
          </div>
        </section>
      )}

      {!loading && !errorMessage && reports.length > 0 && (
        <>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {reports.map((report) => (
              <ReportCard key={report.id} report={report} />
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <nav aria-label="Pagination" className="mt-10 flex items-center justify-between gap-4 rounded-[1.4rem] border border-[#e0e7dc] bg-white px-5 py-3.5">
              <button
                type="button"
                disabled={!pagination.hasPreviousPage}
                onClick={() => handlePageChange(pagination.page - 1)}
                className="inline-flex min-h-10 items-center justify-center rounded-full border border-[#cbd5c9] bg-white px-4 text-sm font-semibold text-[#17382e] transition hover:bg-[#f1f4ec] disabled:cursor-not-allowed disabled:opacity-45"
              >
                Previous
              </button>
              <span className="text-sm font-medium text-[#53645d]">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                type="button"
                disabled={!pagination.hasNextPage}
                onClick={() => handlePageChange(pagination.page + 1)}
                className="inline-flex min-h-10 items-center justify-center rounded-full border border-[#cbd5c9] bg-white px-4 text-sm font-semibold text-[#17382e] transition hover:bg-[#f1f4ec] disabled:cursor-not-allowed disabled:opacity-45"
              >
                Next
              </button>
            </nav>
          )}
        </>
      )}
    </div>
  );
}

export default BrowsePage;
