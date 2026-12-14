// Checkpoint 1 chapter entry: the cutscene component already contains the live demo (same scene).
import Cutscene from './cutscene';
export default function Chapter01({ onComplete }: { onComplete?: () => void }) {
  return <div style={{ position: 'absolute', inset: 0 }}><Cutscene onComplete={onComplete} /></div>;
}
