import { MessageCircle } from "lucide-react";
import { Avatar } from "./StudentCard";

export default function ProfileView({ person, onConnect }) {
  const groups = [["Skills", person.skills], ["Interests", person.interests], ["Goals", person.goals]];
  return <>
    <div className="profile-cover"/>
    <div className="profile-modal-head">
      <Avatar person={person} size="xl"/>
      <div><h2>{person.name}</h2><p className="muted">{[person.course, person.year].filter(Boolean).join(" · ")}</p></div>
    </div>
    <p>{person.bio}</p>
    {groups.map(([title, items]) => items?.length > 0 && <section key={title}>
      <h4>{title}</h4>
      <div className="tags">{items.map(item => <span className="tag" key={item}>{item}</span>)}</div>
    </section>)}
    <div className="looking-box"><b>Looking for</b><p>{person.looking_for || "Open to meeting new people and collaborating."}</p></div>
    <button className="primary-button full-width" onClick={onConnect}><MessageCircle size={17}/> Interested in connecting</button>
  </>;
}
