function PageIntro({ eyebrow, title, description }) {
  return (
    <div className="max-w-3xl">
      <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#55713e]">{eyebrow}</p>
      <h1 id="page-title" tabIndex={-1} className="mt-4 text-4xl font-semibold leading-tight tracking-[-0.045em] text-[#17382e] sm:text-5xl">{title}</h1>
      <p className="mt-5 max-w-2xl text-base leading-7 text-[#53645d] sm:text-lg sm:leading-8">{description}</p>
    </div>
  );
}

export default PageIntro;
