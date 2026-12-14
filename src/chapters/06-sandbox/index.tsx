import { useState } from 'react';
import Cutscene, { type Handoff } from './cutscene/Cutscene';
import Sandbox from './sandbox/Sandbox';

/**
 * Checkpoint 6: the playable cutscene, then (with no cut or load) the live sandbox in the SAME 3D scene.
 * The cutscene's last seconds glide the camera to the sandbox's home view and hand over the stage.
 */
export default function Chapter06({ onComplete }: { onComplete?: () => void }) {
  const [handoff, setHandoff] = useState<Handoff | null>(null);
  const [replayKey, setReplayKey] = useState(0);
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', minHeight: '100vh' }}>
      <Cutscene key={replayKey} live={!!handoff} onHandoff={h => { setHandoff(h); onComplete?.(); }} />
      {handoff && <Sandbox key={replayKey} handoff={handoff} onReplay={() => { setHandoff(null); setReplayKey(k => k + 1); }} />}
    </div>
  );
}
