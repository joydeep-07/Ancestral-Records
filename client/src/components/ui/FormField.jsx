export function FieldLabel({ htmlFor, children, className = '' }) {
  return (
    <label
      htmlFor={htmlFor}
      className={`block text-[10.5px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5${
        className ? ` ${className}` : ''
      }`}
    >
      {children}
    </label>
  );
}

export function TextInputField({
  label,
  id,
  type = 'text',
  value,
  onChange,
  placeholder,
  required = false,
  autoComplete,
  paddingClass = 'px-3.5 py-2',
  className = '',
}) {
  return (
    <div className={className}>
      {label && <FieldLabel htmlFor={id}>{label}</FieldLabel>}
      <input
        id={id}
        type={type}
        required={required}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`mindmap-input w-full ${paddingClass} text-sm`}
      />
    </div>
  );
}

export function SelectField({
  label,
  id,
  value,
  onChange,
  options,
  paddingClass = 'px-3.5 py-2',
  className = '',
}) {
  return (
    <div className={className}>
      {label && <FieldLabel htmlFor={id}>{label}</FieldLabel>}
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`mindmap-input w-full ${paddingClass} text-sm`}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function TextareaField({
  label,
  id,
  rows = 3,
  value,
  onChange,
  placeholder,
  paddingClass = 'px-3.5 py-2',
  className = '',
}) {
  return (
    <div className={className}>
      {label && <FieldLabel htmlFor={id}>{label}</FieldLabel>}
      <textarea
        id={id}
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`mindmap-input w-full ${paddingClass} text-sm`}
      />
    </div>
  );
}
