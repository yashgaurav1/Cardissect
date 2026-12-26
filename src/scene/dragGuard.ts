/** A press that moved this far (px) was a drag to look around, not a click on a part. */
const DRAG_PX = 5;

/** Stops the click the browser sends after a drag from reaching the 3D scene inside `el`. Returns a clean-up. */
export function guardDrags(el: HTMLElement): () => void {
  let x = 0;
  let y = 0;
  const down = (e: PointerEvent) => { x = e.clientX; y = e.clientY; };
  const click = (e: MouseEvent) => { if (e.detail > 0 && Math.hypot(e.clientX - x, e.clientY - y) > DRAG_PX) e.stopPropagation(); };
  el.addEventListener('pointerdown', down, true);
  el.addEventListener('click', click, true);
  return () => {
    el.removeEventListener('pointerdown', down, true);
    el.removeEventListener('click', click, true);
  };
}
