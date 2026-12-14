import Cutscene from './cutscene';
import LiveDemo from './live/LiveDemo';

/**
 * Checkpoint 5 · "The perfect fake".
 * A 1.5-minute playable 3D cutscene, then a seamless (QTE-style) hand-off into the live demo in the same scene.
 */
export default function RandomnessTestChapter({ onComplete }: { onComplete?: () => void }) {
  return (
    <Cutscene>
      {(api, { replay }) => <LiveDemo api={api} onReplay={replay} onContinue={onComplete} />}
    </Cutscene>
  );
}
