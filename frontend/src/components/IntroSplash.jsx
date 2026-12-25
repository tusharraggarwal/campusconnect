import { useEffect, useRef, useState } from "react";

// A short brand intro shown once per visit: the logo draws itself in and the
// motto appears line by line. Auto-dismisses after ~3.4s; a tap or any key skips it.
export default function IntroSplash({ onDone }) {
  const [leaving, setLeaving] = useState(false);
  const done = useRef(false);

  const finish = () => {
    if (done.current) return;
    done.current = true;
    setLeaving(true);
    setTimeout(onDone, 280);
  };

  useEffect(() => {
    const timer = setTimeout(finish, 3400);
    window.addEventListener("keydown", finish);
    return () => { clearTimeout(timer); window.removeEventListener("keydown", finish); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div className={`intro${leaving ? " leaving" : ""}`} role="status" aria-label="CampusConnect" onClick={finish}>
    <svg className="intro-mark" viewBox="0 0 512 512" aria-hidden="true">
      <defs>
        <linearGradient id="ccIntroBg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1b0f2b"/><stop offset="1" stopColor="#0b0614"/>
        </linearGradient>
        <linearGradient id="ccIntroRed" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#e0404d"/><stop offset="1" stopColor="#ff7a93"/>
        </linearGradient>
        <linearGradient id="ccIntroRed2" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#c22633"/><stop offset="1" stopColor="#eb6e96"/>
        </linearGradient>
        <radialGradient id="ccIntroHead" cx="0.38" cy="0.35" r="0.9">
          <stop offset="0" stopColor="#fffaf2"/><stop offset="1" stopColor="#ffe3c8"/>
        </radialGradient>
        <path id="ccIntroStar" d="M0 -20 Q3.5 -3.5 20 0 Q3.5 3.5 0 20 Q-3.5 3.5 -20 0 Q-3.5 -3.5 0 -20 Z"/>
      </defs>
      <rect width="512" height="512" rx="112" fill="url(#ccIntroBg)"/>
      <g className="intro-links" stroke="#e0404d" strokeWidth="9" strokeLinecap="round" opacity="0.55">
        <path d="M118 148 L394 148" fill="none"/>
        <path d="M118 148 L256 440" fill="none"/>
        <path d="M394 148 L256 440" fill="none"/>
      </g>
      <path className="intro-draw intro-draw-l" pathLength="100" d="M104 252 C84 344 150 420 256 440" fill="none" stroke="url(#ccIntroRed2)" strokeWidth="44" strokeLinecap="round"/>
      <path className="intro-draw intro-draw-r" pathLength="100" d="M408 252 C428 344 362 420 256 440" fill="none" stroke="url(#ccIntroRed)" strokeWidth="44" strokeLinecap="round"/>
      <path className="intro-draw intro-draw-c" pathLength="100" d="M307 211 A80 80 0 1 0 307 333" fill="none" stroke="url(#ccIntroRed)" strokeWidth="40" strokeLinecap="round"/>
      <circle className="intro-head" cx="118" cy="148" r="34" fill="url(#ccIntroHead)"/>
      <circle className="intro-head intro-head-r" cx="394" cy="148" r="34" fill="url(#ccIntroHead)"/>
      <circle className="intro-node" cx="256" cy="440" r="15" fill="#ff8a93"/>
      <use href="#ccIntroStar" className="intro-star" transform="translate(256 138) scale(1.05)" fill="#ff8a93"/>
      <use href="#ccIntroStar" className="intro-star intro-star-c" transform="translate(256 272) rotate(-18) scale(0.85)" fill="#fff3e0"/>
    </svg>
    <p className="intro-motto">
      <span>Don’t just attend college.</span>
      <span><em>Belong</em> to it.</span>
    </p>
    <i className="intro-bar" aria-hidden="true"/>
  </div>;
}
