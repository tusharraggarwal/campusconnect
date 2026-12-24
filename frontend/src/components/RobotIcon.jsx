// The Campus AI mascot: a small robot in a space helmet.
export default function RobotIcon({ size = 40 }) {
  return <svg className="robot" width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
    <path d="M24 8V3.5" stroke="#fff" strokeWidth="2" strokeLinecap="round"/>
    <circle className="robot-light" cx="24" cy="3.5" r="2.6" fill="#7ff0d0"/>
    <circle cx="24" cy="26" r="19" fill="#eef1f7"/>
    <rect x="2" y="21" width="6" height="11" rx="3" fill="#c9ced8"/>
    <rect x="40" y="21" width="6" height="11" rx="3" fill="#c9ced8"/>
    <rect x="9" y="16" width="30" height="20" rx="10" fill="#171327"/>
    <g className="robot-eyes" fill="#7ff0d0"><circle cx="18" cy="25" r="3.2"/><circle cx="30" cy="25" r="3.2"/></g>
    <path d="M20 31q4 2.6 8 0" stroke="#7ff0d0" strokeWidth="1.8" fill="none" strokeLinecap="round"/>
    <path d="M13 13q6-5 14-4" stroke="#fff" strokeWidth="2.4" fill="none" strokeLinecap="round"/>
  </svg>;
}
