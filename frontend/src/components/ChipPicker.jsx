export const MAX_ITEMS = 20;

/** Adds typed text (comma separated) to a list, ignoring blanks and repeats. */
export function addItems(list, text) {
  const next = [...list];
  for (const raw of text.split(",")) {
    const item = raw.trim().slice(0, 50);
    if (item && next.length < MAX_ITEMS && !next.some(x => x.toLowerCase() === item.toLowerCase())) next.push(item);
  }
  return next;
}

export default function ChipPicker({ legend, suggestions, value, draft, onChange, onDraft, placeholder }) {
  const chosen = new Set(value.map(x => x.toLowerCase()));
  const options = [...value, ...suggestions.filter(x => !chosen.has(x.toLowerCase()))];
  const toggle = item => onChange(chosen.has(item.toLowerCase()) ? value.filter(x => x !== item) : addItems(value, item));
  const commit = () => { onChange(addItems(value, draft)); onDraft(""); };

  return <fieldset className="picker">
    <legend>{legend}</legend>
    <div className="picker-options">
      {options.map(item => <button type="button" key={item} className={chosen.has(item.toLowerCase()) ? "selected" : ""} aria-pressed={chosen.has(item.toLowerCase())} onClick={() => toggle(item)}>{item}</button>)}
    </div>
    <div className="picker-add">
      <input value={draft} maxLength="200" placeholder={placeholder} aria-label={`Add your own: ${legend}`} onChange={e => onDraft(e.target.value)}
        onKeyDown={e => { if (e.key === "Enter" && draft.trim()) { e.preventDefault(); commit(); } }}/>
      <button type="button" onClick={commit}>Add</button>
    </div>
  </fieldset>;
}
