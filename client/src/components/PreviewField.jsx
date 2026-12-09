function PreviewField({ id, label, children }) {
  return <label htmlFor={id} className="block text-sm font-semibold text-[#34483e]">{label}{children}</label>;
}

export default PreviewField;
