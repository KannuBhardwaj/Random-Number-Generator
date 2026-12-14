import { useSkipHandler } from './skip';

/** Bottom-right "Skip to live demo" button. Only visible while a checkpoint's cutscene is on screen
 *  (the chapter registers a handler via useSkipToLive). Sits above each chapter's control bar and
 *  disappears at the handoff, so the live-demo toast gets the corner to itself. */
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
      className="hud-btn fixed z-[54] !px-4 !py-2.5 !text-[15px]"
      style={{ right: 20, bottom: 96, background: 'rgba(14,16,21,.72)', backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', borderColor: 'rgba(255,255,255,.45)', textShadow: '0 0 6px rgba(255,255,255,.45)' }}
    >
      Skip to live demo <span aria-hidden style={{ letterSpacing: '-.12em' }}>▸▸</span>
    </button>
  );
}
