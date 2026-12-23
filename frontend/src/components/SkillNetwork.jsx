import { useEffect, useMemo, useRef } from "react";
import { Avatar } from "./StudentCard";

const MAX_NODES = 14;

// Spreads n points evenly over a unit sphere.
function spherePoints(n) {
  return Array.from({ length: n }, (_, i) => {
    const y = n === 1 ? 0 : 0.82 - (i / (n - 1)) * 1.64;
    const radius = Math.sqrt(1 - y * y);
    const angle = i * Math.PI * (3 - Math.sqrt(5));
    return [Math.cos(angle) * radius, y, Math.sin(angle) * radius];
  });
}

/** A draggable 3D view of students; a line means two of them share a skill. */
export default function SkillNetwork({ students, onSelect }) {
  const people = students.slice(0, MAX_NODES);
  const stage = useRef(null);
  const nodes = useRef([]);
  const lines = useRef([]);
  const view = useRef({ yaw: 0.6, pitch: -0.25, drag: null, hover: false, dragged: false });

  const points = useMemo(() => spherePoints(people.length), [people.length]);
  const links = useMemo(() => {
    const skills = people.map(p => new Set((p.skills || []).map(s => s.toLowerCase())));
    const found = [];
    skills.forEach((own, a) => {
      for (let b = a + 1; b < skills.length; b++) {
        if ([...skills[b]].some(s => own.has(s))) found.push([a, b]);
      }
    });
    return found;
  }, [students]);

  useEffect(() => {
    const element = stage.current;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0, visible = true;

    function draw() {
      const { yaw, pitch } = view.current;
      const width = element.clientWidth, height = element.clientHeight;
      const radius = Math.min(width, height) * 0.39;
      const placed = points.map(([x, y, z]) => {
        const rx = x * Math.cos(yaw) - z * Math.sin(yaw);
        const rz = x * Math.sin(yaw) + z * Math.cos(yaw);
        const ry = y * Math.cos(pitch) - rz * Math.sin(pitch);
        const depth = y * Math.sin(pitch) + rz * Math.cos(pitch);
        const scale = 2.8 / (2.8 - depth);
        return { x: width / 2 + rx * radius * scale, y: height / 2 + ry * radius * scale, depth, scale };
      });
      placed.forEach((p, i) => {
        const node = nodes.current[i];
        if (!node) return;
        node.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -50%) scale(${p.scale * 0.82})`;
        node.style.opacity = 0.45 + (p.depth + 1) * 0.275;
        node.style.zIndex = Math.round((p.depth + 1) * 100);
      });
      links.forEach(([a, b], i) => {
        const line = lines.current[i];
        if (!line) return;
        line.setAttribute("x1", placed[a].x);
        line.setAttribute("y1", placed[a].y);
        line.setAttribute("x2", placed[b].x);
        line.setAttribute("y2", placed[b].y);
        line.style.opacity = 0.12 + (placed[a].depth + placed[b].depth + 2) * 0.13;
      });
    }

    function tick() {
      const state = view.current;
      // Hold still under the pointer so avatars are easy to click.
      if (!state.drag && !state.hover) state.yaw += 0.0028;
      draw();
      if (visible && !still) frame = requestAnimationFrame(tick);
    }

    view.current.draw = still ? draw : null;
    tick();
    const resize = new ResizeObserver(draw);
    resize.observe(element);
    const watcher = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      cancelAnimationFrame(frame);
      if (visible) tick();
    });
    watcher.observe(element);
    return () => { cancelAnimationFrame(frame); resize.disconnect(); watcher.disconnect(); };
  }, [points, links]);

  function move(e) {
    const state = view.current;
    if (!state.drag) return;
    const dx = e.clientX - state.drag.x, dy = e.clientY - state.drag.y;
    if (!state.dragged && Math.hypot(dx, dy) < 5) return;
    if (!state.dragged) e.currentTarget.setPointerCapture(e.pointerId);
    state.dragged = true;
    state.yaw += dx * 0.008;
    state.pitch = Math.max(-1, Math.min(1, state.pitch - dy * 0.006));
    state.drag = { x: e.clientX, y: e.clientY };
    state.draw?.();
  }

  const release = () => { view.current.drag = null; };

  return <div className="network" ref={stage}
    onPointerDown={e => { view.current.drag = { x: e.clientX, y: e.clientY }; view.current.dragged = false; }}
    onPointerMove={move} onPointerUp={release} onPointerCancel={release}
    onPointerEnter={e => { view.current.hover = e.pointerType === "mouse"; }}
    onPointerLeave={() => { view.current.hover = false; release(); }}>
    <div className="network-orbit orbit-a"/><div className="network-orbit orbit-b"/>
    <svg className="network-links" aria-hidden="true">
      {links.map(([a, b], i) => <line key={`${a}-${b}`} ref={el => { lines.current[i] = el; }}/>)}
    </svg>
    {people.map((person, i) => <button key={person.id} type="button" className="network-node" ref={el => { nodes.current[i] = el; }}
      aria-label={`View ${person.name}`} onClick={e => { if (e.detail === 0 || !view.current.dragged) onSelect(person); }}>
      <Avatar person={person}/><span>{person.name.split(" ")[0]}</span>
    </button>)}
  </div>;
}
