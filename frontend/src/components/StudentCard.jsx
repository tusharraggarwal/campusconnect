import { useState } from "react";
import { ArrowUpRight, Search, Sparkles } from "lucide-react";
import SpaceAvatar, { spaceAvatar } from "./SpaceAvatar";

// Each student keeps one of five colours, so people are easy to tell apart.
export const toneOf = person => `tone-${Math.abs(person.id || 0) % 5}`;

export function Avatar({ person, size = "md" }) {
  // Without a photo, initials are drawn here rather than fetched from another site.
  const src = person.avatar && !person.avatar.startsWith("https://ui-avatars.com/") ? person.avatar : "";
  const [failedSrc, setFailedSrc] = useState("");
  const art = spaceAvatar(src);
  if (art) return <SpaceAvatar art={art} label={person.name} className={`avatar ${size}`}/>;
  if (!src || failedSrc === src) {
    const initials = person.name.split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();
    return <span className={`avatar ${size} avatar-fallback`} role="img" aria-label={person.name}>{initials}</span>;
  }
  return <img className={`avatar ${size}`} src={src} alt={person.name} draggable="false" onError={() => setFailedSrc(src)} />;
}

// Tilts the card toward a mouse pointer. Touch and reduced-motion users get a flat card (see CSS).
function tilt(e) {
  if (e.pointerType !== "mouse") return;
  const card = e.currentTarget, box = card.getBoundingClientRect();
  const x = (e.clientX - box.left) / box.width, y = (e.clientY - box.top) / box.height;
  card.style.setProperty("--rx", `${(0.5 - y) * 9}deg`);
  card.style.setProperty("--ry", `${(x - 0.5) * 11}deg`);
  card.style.setProperty("--mx", `${x * 100}%`);
  card.style.setProperty("--my", `${y * 100}%`);
}

function untilt(e) {
  for (const name of ["--rx", "--ry", "--mx", "--my"]) e.currentTarget.style.removeProperty(name);
}

export default function StudentCard({ person, score, reason, onConnect, mode, mySkills, myInterests, index }) {
  const isMatch = mode !== "Discover";
  const isTeam = mode === "Find teammates";
  const bothKnow = (person.skills || []).filter(s => mySkills.has(s.toLowerCase())).slice(0, 2);
  const bothLike = (person.interests || []).filter(s => myInterests.has(s.toLowerCase())).slice(0, 2);
  const common = [bothKnow.length && `you both know ${bothKnow.join(" and ")}`, bothLike.length && `both like ${bothLike.join(" and ")}`].filter(Boolean).join(" · ");
  return <div className="card-slot" style={{ "--i": Math.min(index, 8) }}>
    <article className={`student-card ${toneOf(person)}`} onPointerMove={tilt} onPointerLeave={untilt}>
      <div className="card-cover" aria-hidden="true"/>
      <div className="card-top">
        <Avatar person={person} size="lg"/>
        <div className="card-who">
          <h3 className="person-name">{person.name}</h3>
          <p>{[person.course, person.year].filter(Boolean).join(" · ")}</p>
        </div>
        {isMatch && score !== undefined && <div className="match-ring" style={{ "--score": score }} role="img" aria-label={`${score}% match`}>
          <b>{Math.round(score)}<small>%</small></b>
        </div>}
      </div>
      {person.looking_for && <p className="looking"><Search size={14}/><span>Looking for <b>{person.looking_for}</b></span></p>}
      {!isMatch && common && <p className="common">{common[0].toUpperCase() + common.slice(1)}</p>}
      <p className="bio">{person.bio || "No bio yet."}</p>
      <div className="tags">
        {(person.skills || []).slice(0, 4).map(s =>
          <span className={`tag ${mySkills.has(s.toLowerCase()) ? "shared" : ""}`} title={mySkills.has(s.toLowerCase()) ? "You have this skill too" : undefined} key={s}>{s}</span>)}
      </div>
      {isMatch
        ? <div className="match-reason"><Sparkles size={15}/><div><b>{isTeam ? "Team fit" : "Why you match"}</b><p>{reason}</p></div></div>
        : <p className="interests">{(person.interests || []).slice(0, 3).join(" · ") || "Open to connecting"}</p>}
      <button className="card-button" onClick={() => onConnect(person)}>Meet {person.name.split(" ")[0]} <ArrowUpRight size={16}/></button>
    </article>
  </div>;
}
