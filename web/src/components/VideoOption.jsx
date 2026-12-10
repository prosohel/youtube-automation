// The brand settings one video (Add a video form) or one make rule (Schedule) may override; must match
// VIDEO_OPTION_KEYS in server/settings.js.
export const VIDEO_OPTION_KEYS = ['VIDEO_FORMAT', 'TARGET_MINUTES', 'SCRIPT_MODE', 'QUESTION_SOURCE', 'LANGUAGE', 'DESIGN_MODE', 'THEME', 'THUMB_STYLE', 'VISUALS']; // form order

export const optionName = (spec, v) => (spec.optionLabels && spec.optionLabels[v]) || (v === '' ? 'Claude picks' : v);

/** The schema entries of VIDEO_OPTION_KEYS from a brand settings page, in form order. */
export const videoOptionSpecs = (brandPage) => VIDEO_OPTION_KEYS.map((k) => ((brandPage && brandPage.schema) || []).find((s) => s.key === k)).filter(Boolean);

/** Only the options actually chosen ('' = brand default is dropped). */
export const chosenOverrides = (overrides) => Object.fromEntries(Object.entries(overrides || {}).filter(([, v]) => v !== '' && v !== null && v !== undefined));

/** One override: a select over the setting's options (or a number / text box), with "Brand default" first. */
export function VideoOption({ spec, value, brandValue, onChange }) {
  const current = brandValue === '' || brandValue === null || brandValue === undefined ? '' : String(brandValue);
  const label = spec.label.replace(/ \(empty.*\)$/, ''); // "Design theme (empty = Claude picks)" -> "Design theme"; "Video length (min)" stays
  return (
    <label className="field">
      {label}
      {spec.type === 'enum' ? (
        <select value={value} onChange={(e) => onChange(e.target.value)}>
          <option value="">Brand default ({optionName(spec, current)})</option>
          {spec.options.filter((o) => o !== '').map((o) => (
            <option key={o} value={o}>{optionName(spec, o)}</option>
          ))}
        </select>
      ) : (
        <input type={spec.type === 'number' ? 'number' : 'text'} min={spec.type === 'number' ? 1 : undefined} step={spec.type === 'number' ? 0.5 : undefined} value={value} onChange={(e) => onChange(e.target.value)} placeholder={`Brand default (${current})`} />
      )}
    </label>
  );
}
