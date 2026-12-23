import { useState } from "react";
import { ArrowUpRight, Heart, Sparkles } from "lucide-react";

export function Avatar({person, size="md"}) {
  const src = person.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(person.name)}&background=e8eaff&color=5147bd`;
  const [failedSrc, setFailedSrc] = useState("");
  if (failedSrc === src) {
    const initials = person.name.split(/\s+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();
    return <span className={`avatar ${size} avatar-fallback`} role="img" aria-label={person.name}>{initials}</span>;
  }
  return <img className={`avatar ${size}`} src={src} alt={person.name} onError={() => setFailedSrc(src)} />;
}

export default function StudentCard({person, score, reason, onConnect, mode, onSave}) {
  const isAI = mode === "For you";
  const isTeam = mode === "Find teammates";
  return <article className={`student-card enhanced-card ${isAI ? "ai-card" : isTeam ? "team-card" : "discover-card"}`}>
    <div className="card-top">
      <div className="avatar-wrap"><Avatar person={person}/><span className="online-indicator"/></div>
      <div className="card-badges">
        {(isAI || isTeam) && <span className="match-badge"><Sparkles size={12}/>{score !== undefined ? `${score}% match` : "AI insight"}</span>}
        <button className="icon-button save-profile" aria-label="Save profile" onClick={onSave}><Heart size={17}/></button>
      </div>
    </div>
    <div className="person-name">{person.name}</div>
    <div className="muted small">{[person.course, person.year].filter(Boolean).join(" · ")}</div>
    <p className="bio">{person.bio}</p>
    <div className="card-label">CORE SKILLS</div>
    <div className="tags">{(person.skills || []).slice(0,4).map(s=><span className="tag" key={s}>{s}</span>)}</div>
    {(isAI || isTeam) && <div className="match-explanation">
      <div className="explanation-title"><span className="explanation-icon"><Sparkles size={13}/></span><b>{isTeam ? "Team fit analysis" : "Why this matches you"}</b><span className="analysis-live">ANALYSIS</span></div>
      <p>{reason || (isTeam ? "Potential fit based on complementary skills and project interests." : "Suggested based on profile skills, interests and goals.")}</p>
    </div>}
    {!isAI && !isTeam && <div className="interest-line"><span>INTERESTS</span><b>{(person.interests || []).slice(0,2).join(" · ") || "Open to connecting"}</b></div>}
    <button className="connect-button" onClick={()=>onConnect(person)}>View profile <ArrowUpRight size={15}/></button>
  </article>;
}
