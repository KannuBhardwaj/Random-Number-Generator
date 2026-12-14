import Cutscene04 from './cutscene';
import { wantsAutoplay } from '../../shell/skip';

/** Checkpoint 4: Peek or don't peek. A playable 3D cutscene that hands over, without a cut,
 *  to the live peek / measure-halfway demo in the same scene (see cutscene/README.md). */
export default function Chapter04({ onComplete }: { onComplete?: () => void }) {
  return (
    <div style={{ width: '100%', aspectRatio: '16 / 9', maxHeight: '100vh' }}>
      <Cutscene04 onContinue={onComplete} autoPlay={wantsAutoplay()} />
    </div>
  );
}
