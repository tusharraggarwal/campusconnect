// Animated space avatars. The ids must match SPACE_AVATARS in backend/app/schemas.py.
const star = (x, y, r = 1, late) => <circle className={late ? "sa-twinkle sa-late" : "sa-twinkle"} cx={x} cy={y} r={r} fill="#fff"/>;
const stars = <>{star(12, 16)}{star(52, 14, 1.3, true)}{star(50, 50, 1, false)}{star(13, 47, .8, true)}</>;
const eyes = (x1, x2, y, r, fill) => <g className="sa-blink" style={{ transformOrigin: `32px ${y}px` }} fill={fill}><ellipse cx={x1} cy={y} rx={r} ry={r * 1.2}/><ellipse cx={x2} cy={y} rx={r} ry={r * 1.2}/></g>;

export const SPACE_AVATARS = {
  astronaut: ["Astronaut", "#2b2a63", <>{stars}<g className="sa-float">
    <path d="M18 64c0-12 6-17 14-17s14 5 14 17z" fill="#dfe3ee"/>
    <circle cx="32" cy="30" r="18" fill="#eef1f7"/><rect x="19" y="21" width="26" height="18" rx="9" fill="#171327"/>
    {eyes(27, 37, 30, 2.4, "#7ff0d0")}<path d="M22 26q4-4 10-3.5" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round"/>
    <rect x="28" y="52" width="8" height="5" rx="1.5" fill="#e0404d"/></g></>],
  rocket: ["Rocket", "#173a6b", <>{stars}<g className="sa-float">
    <path className="sa-flame" d="M27 45q5 18 10 0z" fill="#ffb648"/>
    <path d="M22 36l-8 12 10-3zM42 36l8 12-10-3z" fill="#e0404d"/>
    <path d="M32 8c10 8 12 22 9 37H23c-3-15-1-29 9-37z" fill="#eef1f7"/>
    <circle cx="32" cy="26" r="6" fill="#4fc3f7" stroke="#8a93a8" strokeWidth="2"/></g></>],
  saturn: ["Ringed planet", "#3b1f52", <>{stars}<g className="sa-rock">
    <circle cx="32" cy="32" r="15" fill="#f2a9b8"/><path d="M19 26q13 5 26 0M18 35q14 6 28 0" stroke="#c9607e" strokeWidth="2.5" fill="none"/>
    <path d="M17 32C2 40 12 47 34 41S64 25 47 24" stroke="#ffe3ea" strokeWidth="3" fill="none" strokeLinecap="round"/></g></>],
  earth: ["Earth", "#0c1f3d", <>{stars}<circle cx="32" cy="32" r="18" fill="#2f8fe0"/>
    <clipPath id="sa-earth"><circle cx="32" cy="32" r="18"/></clipPath>
    <g clipPath="url(#sa-earth)"><g className="sa-scroll" fill="#4fcf8a">{[0, 36].map(x => <g key={x} transform={`translate(${x} 0)`}>
      <path d="M14 22q8-8 14-2t-3 10-11-8zM30 38q9-4 11 3t-6 11-5-14zM42 19q7-2 8 5t-8-5z"/></g>)}</g></g>
    <circle cx="32" cy="32" r="18" fill="none" stroke="#bfe4ff" strokeWidth="1.5"/></>],
  moon: ["Sleepy moon", "#1d1b3f", <>{stars}<g className="sa-float">
    <circle cx="32" cy="33" r="18" fill="#dfe3ee"/><g fill="#b7bdcd"><circle cx="23" cy="26" r="4"/><circle cx="42" cy="40" r="3"/><circle cx="39" cy="22" r="2"/></g>
    <path d="M23 34q3 3 6 0M35 34q3 3 6 0M29 42q3 2 6 0" stroke="#3a3d52" strokeWidth="1.8" fill="none" strokeLinecap="round"/></g></>],
  ufo: ["Flying saucer", "#08343a", <>{stars}<g className="sa-rock">
    <path className="sa-glow" d="M23 38l-9 22h36l-9-22z" fill="#7ff0d0" opacity=".3"/>
    <path d="M21 30a11 12 0 0 1 22 0z" fill="#bfeeff"/><circle cx="32" cy="25" r="4" fill="#4fcf8a"/>
    <ellipse cx="32" cy="34" rx="23" ry="8" fill="#c9ced8"/>
    {[18, 32, 46].map((x, i) => <circle key={x} className={`sa-twinkle${i % 2 ? " sa-late" : ""}`} cx={x} cy="35" r="2.4" fill="#ffd66b"/>)}</g></>],
  alien: ["Alien", "#45164a", <>{stars}<g className="sa-float">
    <path d="M24 17L19 7M40 17l5-10" stroke="#7fe0a0" strokeWidth="2.5"/><g fill="#7ff0d0" className="sa-glow"><circle cx="19" cy="7" r="3.5"/><circle cx="45" cy="7" r="3.5"/></g>
    <path d="M32 14c14 0 20 9 18 19-2 11-11 21-18 21s-16-10-18-21c-2-10 4-19 18-19z" fill="#7fe0a0"/>
    {eyes(24, 40, 32, 5, "#171327")}<path d="M27 44q5 4 10 0" stroke="#171327" strokeWidth="2" fill="none" strokeLinecap="round"/></g></>],
  comet: ["Comet", "#111b4a", <>{stars}<g className="sa-float">
    <g className="sa-flame sa-tail" strokeLinecap="round" fill="none"><path d="M36 28L8 8" stroke="#8fd8ff" strokeWidth="7" opacity=".55"/><path d="M34 36L10 26M42 24L28 8" stroke="#bfe9ff" strokeWidth="3" opacity=".7"/></g>
    <circle cx="40" cy="38" r="13" fill="#e8f7ff"/><circle cx="40" cy="38" r="8" fill="#8fd8ff"/></g></>],
  sun: ["Sun", "#5a1420", <>{stars}<g className="sa-spin">{[0, 45, 90, 135, 180, 225, 270, 315].map(a =>
    <rect key={a} x="30" y="6" width="4" height="10" rx="2" fill="#ff9d5c" transform={`rotate(${a} 32 32)`}/>)}</g>
    <circle cx="32" cy="32" r="14" fill="#ffb648"/>{eyes(27, 37, 30, 2, "#5a1420")}<path d="M26 36q6 5 12 0" stroke="#5a1420" strokeWidth="2" fill="none" strokeLinecap="round"/></>],
  blackhole: ["Black hole", "#1a0b24", <>{stars}<g className="sa-spin" fill="none" strokeLinecap="round">
    <circle cx="32" cy="32" r="22" stroke="#8445a8" strokeWidth="4" strokeDasharray="40 20"/><circle cx="32" cy="32" r="17" stroke="#e0404d" strokeWidth="4" strokeDasharray="34 16"/>
    <circle cx="32" cy="32" r="13" stroke="#ffb3c1" strokeWidth="2.5" strokeDasharray="20 9"/></g><circle cx="32" cy="32" r="9" fill="#000"/></>],
  galaxy: ["Galaxy", "#14123a", <>{stars}<g className="sa-spin" fill="none" strokeLinecap="round">
    {[0, 120, 240].map((a, i) => <path key={a} d="M32 32q10-10 17 0t-4 21" stroke={["#ff8fb1", "#8fd8ff", "#c79bff"][i]} strokeWidth="4" transform={`rotate(${a} 32 32)`}/>)}</g>
    <circle className="sa-glow" cx="32" cy="32" r="6" fill="#fff"/></>],
  satellite: ["Satellite", "#0e2f4f", <>{stars}<g className="sa-rock">
    <path d="M8 32h48" stroke="#8a93a8" strokeWidth="2"/>{[7, 42].map(x => <g key={x}><rect x={x} y="24" width="15" height="16" rx="2" fill="#3f7fe0"/><path d={`M${x + 5} 24v16M${x + 10} 24v16M${x} 32h15`} stroke="#bfe4ff" strokeWidth="1"/></g>)}
    <rect x="25" y="23" width="14" height="18" rx="4" fill="#eef1f7"/><circle className="sa-twinkle" cx="32" cy="32" r="3.5" fill="#e0404d"/>
    <path d="M32 23v-7M26 12q6 8 12 0" stroke="#eef1f7" strokeWidth="2" fill="none"/></g></>],
};

export const spaceAvatar = value => (value?.startsWith("space:") ? SPACE_AVATARS[value.slice(6)] : undefined);

export default function SpaceAvatar({ art: [title, sky, drawing], label, className }) {
  return <svg className={`${className} space-avatar`} viewBox="0 0 64 64" role="img" aria-label={label || title}>
    <circle cx="32" cy="32" r="32" fill={sky}/>{drawing}
  </svg>;
}
