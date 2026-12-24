// A faint ripple from where a button is clicked. It is drawn in its own layer so
// it never moves or clips the button, and it survives if the button disappears.
function ripple(button, box, x, y) {
  const size = 2 * Math.hypot(Math.max(x - box.left, box.right - x), Math.max(y - box.top, box.bottom - y));
  const style = getComputedStyle(button);
  const layer = document.createElement("span");
  layer.className = "fx-ripple";
  layer.setAttribute("aria-hidden", "true");
  Object.assign(layer.style, {
    left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px`,
    borderRadius: style.borderRadius, color: style.color,
  });
  const wave = document.createElement("i");
  Object.assign(wave.style, { left: `${x - box.left - size / 2}px`, top: `${y - box.top - size / 2}px`, width: `${size}px`, height: `${size}px` });
  layer.appendChild(wave);
  document.body.appendChild(layer);
  wave.animate([{ transform: "scale(0)", opacity: 0.16 }, { transform: "scale(1)", opacity: 0 }], { duration: 400, easing: "ease-out" })
    .onfinish = () => layer.remove();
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
  }, true);
}
