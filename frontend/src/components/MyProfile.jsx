import { Compass, UserPen, Users } from "lucide-react";
import { Avatar, toneOf } from "./StudentCard";
import ConnectActions from "./ConnectActions";

// Your own profile as classmates see it, followed by the people you're connected with.
export default function MyProfile({ profile, email, connections, busy, onAction, onOpen, onEdit, onDiscover, onRequests }) {
  const { accepted, incoming } = connections;
  const groups = [["Skills", profile.skills], ["Interests", profile.interests], ["Goals", profile.goals]];
  return <>
    <article className={`my-card ${toneOf(profile)}`}>
      <div className="card-cover" aria-hidden="true"/>
      <div className="my-body">
        <div className="my-head">
          <Avatar person={profile} size="xl"/>
          <button type="button" className="outline-button" onClick={onEdit}><UserPen size={16}/> Edit profile</button>
        </div>
        <h3>{profile.name}</h3>
        <p className="muted">{[profile.course, profile.year].filter(Boolean).join(" · ")}</p>
        <p className="muted">{email}</p>
        {profile.bio && <p className="my-bio">{profile.bio}</p>}
        <p className="looking"><span>Looking for <b>{profile.looking_for}</b></span></p>
        <div className="my-groups">
          {groups.map(([title, items]) => items?.length > 0 && <section key={title}>
            <h4>{title}</h4>
            <div className="tags">{items.map(item => <span className="tag" key={item}>{item}</span>)}</div>
          </section>)}
        </div>
      </div>
    </article>

    <section className="request-group">
      <h3>My connections <span>{accepted.length}</span></h3>
      {incoming.length > 0 && <button type="button" className="text-button" onClick={onRequests}>{incoming.length} waiting for your reply</button>}
      {accepted.length === 0
        ? <div className="empty-state"><Users size={28}/><p>No connections yet. Send a request from someone's profile.</p>
            <button type="button" className="primary-button" onClick={onDiscover}><Compass size={17}/> Find people</button></div>
        : <div className="request-grid">
            {accepted.map(({ student, email: theirs }) => <article className={`request-card ${toneOf(student)}`} key={student.id}>
              <button type="button" className="request-who" onClick={() => onOpen(student)}>
                <Avatar person={student}/>
                <span><b>{student.name}</b><small>{[student.course, student.year].filter(Boolean).join(" · ")}</small></span>
              </button>
              <ConnectActions link={{ state: "accepted", email: theirs }} person={student} busy={busy} onAction={onAction}/>
            </article>)}
          </div>}
    </section>
  </>;
}
