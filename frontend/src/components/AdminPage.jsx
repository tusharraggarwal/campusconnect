import { useCallback, useEffect, useState } from "react";
import { Search } from "lucide-react";
import { request } from "../api";

function Details({ person }) {
  const p = person.profile;
  if (!p) return <p className="admin-muted">No profile yet.</p>;
  return <details><summary>View profile</summary>
    <p>{[p.course, p.year].filter(Boolean).join(" · ")}</p>
    <p>{p.bio}</p>
    {[["Looking for", p.looking_for], ["Skills", p.skills.join(", ")], ["Interests", p.interests.join(", ")], ["Goals", p.goals.join(", ")]]
      .filter(([, value]) => value).map(([label, value]) => <p key={label}><b>{label}:</b> {value}</p>)}
  </details>;
}

export default function AdminPage({ token, onError }) {
  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [asking, setAsking] = useState(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState("");

  const load = useCallback(() => request("/admin", { token })
    .then(result => { setData(result); setFailed(""); })
    .catch(err => { setFailed(err.message); onError(err); }), [token]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [load]);

  async function act(path, method = "POST") {
    setBusy(true);
    try {
      await request(path, { token, method });
      await load();
    } catch (err) {
      onError(err);
    } finally { setBusy(false); setAsking(null); }
  }

  if (!data) return <div className="empty-state"><p>{failed || "Loading…"}</p></div>;

  // Suspending takes two taps, since it signs the person out at once.
  const moderate = (person, key) => person.admin ? <span className="admin-muted">Admin</span>
    : person.suspended
      ? <button type="button" className="outline-button" disabled={busy} onClick={() => act(`/admin/users/${person.id}/restore`)}>Restore</button>
      : asking === key
        ? <><button type="button" className="primary-button" disabled={busy} onClick={() => act(`/admin/users/${person.id}/suspend`)}>Confirm suspend</button>
            <button type="button" className="text-button" disabled={busy} onClick={() => setAsking(null)}>Cancel</button></>
        : <button type="button" className="outline-button" disabled={busy} onClick={() => setAsking(key)}>Suspend</button>;

  const term = search.trim().toLowerCase();
  const users = data.users.filter(u => !term || `${u.name} ${u.email}`.toLowerCase().includes(term));
  const tag = person => person.suspended && <em className="admin-tag">Suspended</em>;

  return <div className="admin">
    <dl className="admin-stats">
      {[["Accounts", data.stats.accounts], ["Profiles", data.stats.profiles], ["Connections", data.stats.connections], ["Requests waiting", data.stats.waiting]]
        .map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
    </dl>

    <h3>Reports <span>{data.reports.length}</span></h3>
    {!data.reports.length && <p className="admin-muted">No reports to review.</p>}
    <ul className="admin-list">
      {data.reports.map(r => <li key={r.id}>
        <div className="admin-info">
          <p><b>{r.reported.name}</b> {tag(r.reported)}</p>
          <p className="admin-muted">{r.reported.email}</p>
          <p><b>{r.reason}</b>{r.details && `: ${r.details}`}</p>
          <p className="admin-muted">Reported by {r.reporter.name} ({r.reporter.email}) on {r.date}</p>
          <Details person={r.reported}/>
        </div>
        <div className="admin-actions">
          {moderate(r.reported, `report-${r.id}`)}
          <button type="button" className="text-button" disabled={busy} onClick={() => act(`/admin/reports/${r.id}`, "DELETE")}>Dismiss report</button>
        </div>
      </li>)}
    </ul>

    <h3>Students <span>{data.users.length}</span></h3>
    <label className="search-box"><Search size={18}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name or email" aria-label="Search accounts"/></label>
    <ul className="admin-list">
      {users.slice(0, 100).map(u => <li key={u.id}>
        <div className="admin-info">
          <p><b>{u.name}</b> {tag(u)}</p>
          <p className="admin-muted">{u.email} · joined {u.joined}</p>
          <Details person={u}/>
        </div>
        <div className="admin-actions">{moderate(u, `user-${u.id}`)}</div>
      </li>)}
    </ul>
    {!users.length && <p className="admin-muted">No one matches that.</p>}
    {users.length > 100 && <p className="admin-muted">Showing 100 of {users.length}. Search to find others.</p>}
  </div>;
}
