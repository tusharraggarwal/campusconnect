import { useState } from "react";

const REASONS = [["harassment", "Harassment or bullying"], ["spam", "Spam or advertising"], ["fake", "Fake or impersonation"], ["inappropriate", "Inappropriate content"], ["other", "Something else"]];

export default function SafetyActions({ person, busy, onBlock, onReport }) {
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ reason: "harassment", details: "", block: true });
  const first = person.name.split(" ")[0];

  if (!open) return <div className="safety-links">
    <button type="button" className="text-button" onClick={() => setOpen(true)}>Report</button>
    <button type="button" className="text-button" disabled={busy}
      onClick={() => window.confirm(`Block ${first}? You won't see each other, and any connection is removed.`) && onBlock(person)}>Block</button>
  </div>;

  return <form className="profile-form report-form" onSubmit={e => { e.preventDefault(); onReport(person, form); }}>
    <h4>Report {first}</h4>
    <label>Reason<select value={form.reason} onChange={e => setForm({ ...form, reason: e.target.value })}>
      {REASONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>
    <label>What happened? (optional)<textarea rows="3" maxLength="1000" value={form.details} onChange={e => setForm({ ...form, details: e.target.value })}/></label>
    <label className="check"><input type="checkbox" checked={form.block} onChange={e => setForm({ ...form, block: e.target.checked })}/> Also block {first}</label>
    <div className="connect-pair">
      <button type="button" className="outline-button" onClick={() => setOpen(false)}>Cancel</button>
      <button type="submit" className="primary-button" disabled={busy}>Send report</button>
    </div>
  </form>;
}
