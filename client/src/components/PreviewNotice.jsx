import Icon from './Icon.jsx';

function PreviewNotice({ title = 'Preview only', children }) {
  return (
    <div role="status" className="flex gap-3 rounded-2xl border border-[#d9e3d2] bg-[#f0f5e9] p-4 text-sm leading-6 text-[#314a37]">
      <Icon name="sparkles" size={19} className="mt-0.5 shrink-0 text-[#55713e]" />
      <div><p className="font-semibold">{title}</p><p className="mt-1 text-[#4d6250]">{children}</p></div>
    </div>
  );
}

export default PreviewNotice;
