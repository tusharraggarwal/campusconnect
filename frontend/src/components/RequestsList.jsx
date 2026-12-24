import { Avatar, toneOf } from "./StudentCard";
import ConnectActions from "./ConnectActions";

// Accepted connections live on the My profile page.
const GROUPS = [["incoming", "Waiting for you"], ["outgoing", "Sent"]];

export default function RequestsList({ connections, blocks, onUnblock, busy, onAction, onOpen, emptyText }) {
  const empty = GROUPS.every(([key]) => !connections[key].length);
  return <>
    {empty && <div className="empty-state"><p>{emptyText}</p></div>}
    {GROUPS.map(([key, title]) => connections[key].length > 0 && <section className="request-group" key={key}>
      <h3>{title} <span>{connections[key].length}</span></h3>
      <div className="request-grid">
        {connections[key].map(({ student, email }) => <article className={`request-card ${toneOf(student)}`} key={student.id}>
          <button type="button" className="request-who" onClick={() => onOpen(student)}>
            <Avatar person={student}/>
            <span><b>{student.name}</b><small>{[student.course, student.year].filter(Boolean).join(" · ")}</small></span>
          </button>
          <ConnectActions link={{ state: key, email }} person={student} busy={busy} onAction={onAction}/>
        </article>)}
      </div>
    </section>)}
    {blocks.length > 0 && <section className="request-group">
      <h3>Blocked <span>{blocks.length}</span></h3>
      <ul className="blocked-list">
        {blocks.map(entry => <li key={entry.id}><span>{entry.name}</span>
          <button type="button" className="text-button" disabled={busy} onClick={() => onUnblock(entry)}>Unblock</button></li>)}
      </ul>
    </section>}
  </>;
}
