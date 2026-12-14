// Checkpoint 2 chapter: the playable 3D cutscene (perfume spray / entropy).
import Cutscene from './cutscene/Cutscene.tsx';
export default function Chapter02({ onComplete }: { onComplete?: () => void }) {
  return <Cutscene onComplete={onComplete} />;
}
