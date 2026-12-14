// Hash router (works on GitHub Pages with no server rewrites): #/ , #/custom , #/cp/3 , #/trailers
import { useEffect, useState } from 'react';
const cur = () => (location.hash.replace(/^#/, '') || '/');
export function navigate(to: string, replace = false) {
  if (to === cur()) return;
  if (replace) history.replaceState(null, '', '#' + to); else location.hash = to;
  if (replace) dispatchEvent(new HashChangeEvent('hashchange'));
}
export function usePath() {
  const [p, setP] = useState(cur());
  useEffect(() => { const f = () => setP(cur()); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return p;
}
