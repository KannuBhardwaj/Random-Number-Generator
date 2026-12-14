import { useSkipHandler } from './skip';

/** Small "Skip ▸▸" chip, bottom-right just above each cutscene's control bar, styled like the bar.
 *  Only visible while a checkpoint's cutscene is on screen (the chapter registers via useSkipToLive)
 *  and gone at the handoff, so the live-demo toast gets the corner to itself. */
export default function SkipToLive() {
  const skip = useSkipHandler();
  if (!skip) return null;
  return (
    <button
      type="button"
      data-skip-live
      onClick={e => { e.stopPropagation(); skip(); }}
      onPointerDown={e => e.stopPropagation()}
      title="Skip the video and go straight to the live demo"
      aria-label="Skip to live demo"
      className="btb-skip fixed z-[54]"
    >
      Skip <span aria-hidden>▸▸</span>
      <style>{`
        .btb-skip{right:16px;bottom:76px;height:28px;padding:0 11px;display:inline-flex;align-items:center;gap:6px;
          font:600 12px/1 ui-monospace,'DejaVu Sans Mono',Menlo,monospace;letter-spacing:.12em;text-transform:uppercase;
          color:#c9d1dc;background:rgba(11,13,18,.62);border:1px solid #2a3140;border-radius:8px;cursor:pointer;
          backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);opacity:.78;transition:opacity .2s,color .2s,border-color .2s}
        .btb-skip span{letter-spacing:-.15em;font-size:11px}
        .btb-skip:hover,.btb-skip:focus-visible{opacity:1;color:#f0883e;border-color:#f0883e;outline:none}
      `}</style>
    </button>
  );
}
