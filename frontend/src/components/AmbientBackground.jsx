// The board behind every page: an opaque base with a faint dotted pin-board
// texture. Static by design so dense pages stay calm.
export default function AmbientBackground() {
  return (
    <div
      className="board-texture pointer-events-none absolute inset-0 -z-10 bg-background"
      aria-hidden="true"
    />
  );
}
