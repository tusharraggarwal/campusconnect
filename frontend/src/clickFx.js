// A ripple on every button click, plus a burst of sparks on buttons marked
// data-celebrate. Effects are drawn in their own layer so they never move or
// clip the button, and they survive if the button disappears after the click.
const SPARKS = 24;
const COLOURS = ["var(--accent)", "var(--accent-2)", "var(--mint)"];

function add(className, style, keyframes, timing) {
  const el = document.createElement("span");
  el.className = className;
  el.setAttribute("aria-hidden", "true");
  Object.assign(el.style, style);
  document.body.appendChild(el);
  return { el, run: (target = el) => { target.animate(keyframes, timing).onfinish = () => el.remove(); } };
}

function ripple(button, box, x, y) {
  const size = 2 * Math.hypot(Math.max(x - box.left, box.right - x), Math.max(y - box.top, box.bottom - y));
  const layer = add("fx-ripple", {
    left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`,
    borderRadius: getComputedStyle(button).borderRadius, color: getComputedStyle(button).color,
  }, [{ transform: "scale(0)", opacity: 0.6 }, { transform: "scale(1)", opacity: 0 }], { duration: 700, easing: "ease-out" });
  const wave = document.createElement("i");
  Object.assign(wave.style, { left: `${x - box.left - size / 2}px`, top: `${y - box.top - size / 2}px`, width: `${size}px`, height: `${size}px` });
  layer.el.appendChild(wave);
  layer.run(wave);
}

function burst(x, y) {
  add("fx-ring", { left: `${x}px`, top: `${y}px` }, [
    { transform: "translate(-50%, -50%) scale(0.1)", opacity: 1 },
    { transform: "translate(-50%, -50%) scale(1.7)", opacity: 0 },
  ], { duration: 600, easing: "ease-out" }).run();
  for (let i = 0; i < SPARKS; i += 1) {
    const angle = (i / SPARKS) * Math.PI * 2;
    const distance = 60 + (i % 3) * 30;
    add("fx-spark", { left: `${x}px`, top: `${y}px`, background: COLOURS[i % COLOURS.length] }, [
      { transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
      { transform: `translate(calc(-50% + ${Math.cos(angle) * distance}px), calc(-50% + ${Math.sin(angle) * distance}px)) scale(0.2)`, opacity: 0 },
    ], { duration: 850, easing: "cubic-bezier(.15,.7,.3,1)" }).run();
  }
}

export function installClickEffects() {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  // Capture phase: measure the button before React re-renders it away.
  document.addEventListener("click", event => {
    const button = event.target.closest?.("button, a.primary-button");
    if (!button || button.disabled || reduced.matches) return;
    const box = button.getBoundingClientRect();
    // Keyboard clicks have no pointer position, so start from the middle.
    const x = event.detail ? event.clientX : box.left + box.width / 2;
    const y = event.detail ? event.clientY : box.top + box.height / 2;
    ripple(button, box, x, y);
    if (button.hasAttribute("data-celebrate")) burst(x, y);
  }, true);
}
