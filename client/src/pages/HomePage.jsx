import Icon from '../components/Icon.jsx';
import PreviewNotice from '../components/PreviewNotice.jsx';
import RouteLink from '../components/RouteLink.jsx';

const steps = [
  { number: '01', icon: 'file', title: 'Share the essentials', text: 'Create a lost or found report with a useful description, date, and general location.' },
  { number: '02', icon: 'scan', title: 'Review possible matches', text: 'AI is planned to compare item details and images to surface candidates for people to review.' },
  { number: '03', icon: 'shield', title: 'Verify, then coordinate', text: 'A private ownership check can help confirm a claim before people arrange an item’s return.' },
];

function HeroIllustration() {
  return (
    <div role="img" aria-label="Illustration of the planned matching and private verification process" className="relative mx-auto aspect-[0.96] w-full max-w-[530px] overflow-hidden rounded-[2rem] bg-[#e7eee2] p-5 sm:p-8">
      <div className="absolute -right-12 -top-16 size-64 rounded-full border border-[#c4d3bd]" />
      <div className="absolute -right-2 -top-6 size-44 rounded-full border border-[#c4d3bd]" />
      <div className="absolute -bottom-28 -left-16 size-72 rounded-full bg-[#dbe6d5]" />
      <div className="absolute inset-x-5 top-5 flex items-center justify-between sm:inset-x-8 sm:top-8">
        <span className="inline-flex items-center gap-2 rounded-full border border-[#cad7c4] bg-[#f8faf5] px-3 py-2 text-xs font-semibold text-[#456044]"><span className="size-2 rounded-full bg-[#86a56b]" />A considered process</span>
        <span className="text-xs font-medium text-[#5f7459]">PLANNED WORKFLOW</span>
      </div>
      <div className="absolute left-1/2 top-[47%] grid size-40 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-[#c7d5c0] bg-[#f6f8f2]/80 sm:size-52">
        <div className="grid size-24 place-items-center rounded-[2rem] bg-[#cbea72] text-[#17382e] shadow-[0_18px_50px_rgba(29,57,37,0.12)] sm:size-28"><Icon name="search" size={48} /></div>
      </div>
      <div className="absolute left-5 top-[31%] max-w-[155px] rounded-2xl border border-[#dce5d7] bg-white px-4 py-3 shadow-[0_12px_30px_rgba(29,57,37,0.06)] sm:left-8 sm:max-w-[190px] sm:px-5">
        <div className="flex items-center gap-2 text-[#547147]"><Icon name="file" size={17} /><span className="text-xs font-semibold uppercase tracking-[0.1em]">Item details</span></div>
        <p className="mt-2 text-sm font-semibold text-[#203b30]">Shared with care</p>
      </div>
      <div className="absolute right-5 top-[51%] max-w-[168px] rounded-2xl border border-[#dce5d7] bg-white px-4 py-3 shadow-[0_12px_30px_rgba(29,57,37,0.06)] sm:right-8 sm:max-w-[190px] sm:px-5">
        <div className="flex items-center gap-2 text-[#547147]"><Icon name="scan" size={17} /><span className="text-xs font-semibold uppercase tracking-[0.1em]">AI matching</span></div>
        <p className="mt-2 text-sm font-semibold text-[#203b30]">Possible matches</p>
        <p className="mt-1 text-xs text-[#64746a]">Planned for a later stage</p>
      </div>
      <div className="absolute bottom-7 left-1/2 flex w-[calc(100%-2.5rem)] max-w-[330px] -translate-x-1/2 items-center gap-3 rounded-2xl border border-[#dce5d7] bg-white px-4 py-3 shadow-[0_12px_30px_rgba(29,57,37,0.06)] sm:bottom-9 sm:w-[calc(100%-4rem)] sm:px-5">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#eef4e8] text-[#547147]"><Icon name="shield" size={21} /></span>
        <span><span className="block text-sm font-semibold text-[#203b30]">Private ownership check</span><span className="mt-0.5 block text-xs text-[#64746a]">Designed to protect identifying details</span></span>
      </div>
    </div>
  );
}

function HomePage({ navigate }) {
  return (
    <>
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-5 pb-16 pt-12 sm:px-8 sm:pb-20 sm:pt-16 lg:grid-cols-[1.08fr_0.92fr] lg:gap-16 lg:px-10 lg:pb-24 lg:pt-20">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-[#dbe4d4] bg-white/70 px-3.5 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#55713e]"><Icon name="sparkles" size={16} />Lost &amp; found, thoughtfully connected</p>
          <h1 id="page-title" tabIndex={-1} className="mt-7 max-w-3xl text-[2.85rem] font-semibold leading-[1.04] tracking-[-0.055em] text-[#17382e] sm:text-6xl lg:text-[4.5rem]">Lost something? Help it find its way home.</h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-[#53645d] sm:text-lg sm:leading-8">FindIt AI is being built to bring lost and found reports together. The planned platform will use item descriptions and images to help people review possible matches, then support a careful return.</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <RouteLink to="/report-lost" navigate={navigate} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-[#17382e] px-6 text-sm font-semibold text-white transition hover:bg-[#285344] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52783b]">Report Lost Item <Icon name="arrowRight" size={18} /></RouteLink>
            <RouteLink to="/report-found" navigate={navigate} className="inline-flex min-h-12 items-center justify-center rounded-full border border-[#cbd5c9] bg-white px-6 text-sm font-semibold text-[#17382e] transition hover:border-[#17382e] hover:bg-[#f1f4ec] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52783b]">Report Found Item</RouteLink>
          </div>
          <p className="mt-4 text-sm text-[#5c6d63]">Public browsing, sign-in, and lost/found reporting are active; photo uploads and AI matching are coming next.</p>
        </div>
        <HeroIllustration />
      </section>

      <section className="border-y border-[#e3e8df] bg-white/70" aria-labelledby="how-it-works-title">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-20 lg:px-10 lg:py-24">
          <div className="grid gap-5 md:grid-cols-[0.8fr_1.2fr] md:items-end">
            <div><p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#55713e]">A simple path forward</p><h2 id="how-it-works-title" className="mt-3 max-w-xl text-3xl font-semibold tracking-[-0.04em] text-[#17382e] sm:text-4xl">How the platform will work</h2></div>
            <p className="max-w-2xl leading-7 text-[#53645d]">The experience is designed around clear reports, helpful suggestions, and a private check before recovery. Lost and found report submissions are active; matching and verification are planned next.</p>
          </div>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {steps.map((step) => <li key={step.number} className="rounded-[1.6rem] border border-[#e0e7dc] bg-[#fbfcf9] p-6 sm:p-7">
              <div className="flex items-center justify-between"><span className="grid size-11 place-items-center rounded-2xl bg-[#eaf1e4] text-[#45653b]"><Icon name={step.icon} size={21} /></span><span className="text-sm font-semibold tracking-[0.12em] text-[#65795e]">{step.number}</span></div>
              <h3 className="mt-7 text-xl font-semibold tracking-tight text-[#203b30]">{step.title}</h3><p className="mt-3 text-sm leading-6 text-[#53645d]">{step.text}</p>
            </li>)}
          </ol>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16 lg:px-10 lg:py-24" aria-labelledby="matching-title">
        <div><p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#55713e]">Careful by design</p><h2 id="matching-title" className="mt-3 text-3xl font-semibold leading-tight tracking-[-0.04em] text-[#17382e] sm:text-4xl">A possible match is only the beginning.</h2><p className="mt-5 leading-7 text-[#53645d]">AI can help narrow a search, but it cannot prove that an item belongs to someone. FindIt AI’s planned process puts private ownership verification and human coordination after matching.</p>
          <RouteLink to="/browse" navigate={navigate} className="mt-6 inline-flex items-center gap-2 rounded-sm text-sm font-semibold text-[#31563c] underline decoration-[#9eb28e] underline-offset-4 hover:text-[#17382e] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52783b]">Explore the browse page <Icon name="arrowRight" size={17} /></RouteLink>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <article className="rounded-[1.6rem] border border-[#e0e7dc] bg-white p-6 sm:p-7"><span className="grid size-11 place-items-center rounded-2xl bg-[#eaf1e4] text-[#45653b]"><Icon name="scan" size={21} /></span><h3 className="mt-6 text-xl font-semibold tracking-tight text-[#203b30]">AI suggests. People review.</h3><p className="mt-3 text-sm leading-6 text-[#53645d]">The planned AI analysis will compare descriptions and images to surface possible matches. It will not make ownership decisions or display invented match scores.</p></article>
          <article className="rounded-[1.6rem] border border-[#e0e7dc] bg-white p-6 sm:p-7"><span className="grid size-11 place-items-center rounded-2xl bg-[#eaf1e4] text-[#45653b]"><Icon name="shield" size={21} /></span><h3 className="mt-6 text-xl font-semibold tracking-tight text-[#203b30]">Verification stays private.</h3><p className="mt-3 text-sm leading-6 text-[#53645d]">The intended flow keeps identifying details out of public reports and uses a private ownership check before people coordinate a hand-off.</p></article>
          <div className="sm:col-span-2"><PreviewNotice title="These safeguards are planned, not active yet">No item analysis, match suggestions, or ownership checks are running yet.</PreviewNotice></div>
        </div>
      </section>

      <section className="bg-[#e9efe4]" aria-labelledby="start-title"><div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-12 sm:px-8 md:flex-row md:items-center md:justify-between lg:px-10"><div><h2 id="start-title" className="text-2xl font-semibold tracking-tight text-[#17382e]">Start with the right report.</h2><p className="mt-2 max-w-2xl text-sm leading-6 text-[#53645d]">Sign in to submit a lost or found item report with separate public and private details.</p></div><div className="flex flex-col gap-3 sm:flex-row"><RouteLink to="/report-lost" navigate={navigate} className="inline-flex min-h-11 items-center justify-center rounded-full bg-[#17382e] px-5 text-sm font-semibold text-white hover:bg-[#285344]">Report Lost</RouteLink><RouteLink to="/report-found" navigate={navigate} className="inline-flex min-h-11 items-center justify-center rounded-full border border-[#bfceba] bg-white px-5 text-sm font-semibold text-[#17382e] hover:bg-[#f7f9f4]">Report Found</RouteLink></div></div></section>
    </>
  );
}

export default HomePage;
