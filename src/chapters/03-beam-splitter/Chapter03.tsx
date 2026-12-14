// Checkpoint 3 chapter entry: cutscene + live photon demo (same scene).
import Cutscene from './cutscene';
export default function Chapter03({ onComplete }: { onComplete?: () => void }) {
  return <div style={{ position: 'absolute', inset: 0 }}><Cutscene onComplete={onComplete} /></div>;
}
