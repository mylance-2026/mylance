/**
 * Site-wide animated background: slow-drifting abstract shapes in Mylance's own blues
 * (primary #3b82f6, accent #60a5fa, deep #2563eb / #1d4ed8, light #8dbbff) over the navy ground.
 * Pure CSS (see `.aurora*` in globals.css): no script, no canvas, transform-only animation,
 * frozen in place when the visitor prefers reduced motion.
 */
export function Aurora() {
  return (
    <div aria-hidden className="aurora">
      <span className="aurora-blob aurora-a" />
      <span className="aurora-blob aurora-b" />
      <span className="aurora-blob aurora-c" />
      <span className="aurora-blob aurora-d" />
      <span className="aurora-ring" />
      <span className="aurora-grid" />
      <span className="aurora-fade" />
    </div>
  );
}
