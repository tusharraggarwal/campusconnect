import { Avatar } from "./StudentCard";
import ConnectActions from "./ConnectActions";

const GROUPS = [["incoming", "Waiting for you"], ["accepted", "Connected"], ["outgoing", "Sent"]];

export default function RequestsList({ connections, busy, onAction, onOpen, emptyText }) {
  if (GROUPS.every(([key]) => !connections[key].length))
    return <div className="empty-state"><p>{emptyText}</p></div>;
  return GROUPS.map(([key, title]) => connections[key].length > 0 && <section className="request-group" key={key}>
    <h3>{title} <span>{connections[key].length}</span></h3>
    <div className="request-grid">
      {connections[key].map(({ student, email }) => <article className="request-card" key={student.id}>
        <button type="button" className="request-who" onClick={() => onOpen(student)}>
          <Avatar person={student}/>
          <span><b>{student.name}</b><small>{[student.course, student.year].filter(Boolean).join(" · ")}</small></span>
        </button>
        <ConnectActions link={{ state: key, email }} person={student} busy={busy} onAction={onAction}/>
      </article>)}
    </div>
  </section>);
}
