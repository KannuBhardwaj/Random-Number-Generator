import { useState } from 'react';
import { usePath } from './shell/router';
import Gate from './shell/Gate';
import Hub from './shell/Hub';
import ChapterPage from './shell/ChapterPage';
import Trailers from './shell/Trailers';

export default function App() {
  const path = usePath();
  const [entered, setEntered] = useState(() => sessionStorage.getItem('btb.entered') === '1');
  const m = path.match(/^\/cp\/(\d)/);
  // deep links (/cp/N, /trailers) skip the gate so judges can jump straight in
  if (!entered && !m && path !== '/trailers') return <Gate onEnter={() => { sessionStorage.setItem('btb.entered', '1'); setEntered(true); }} />;
  if (m && +m[1] >= 1 && +m[1] <= 6) return <ChapterPage key={m[1]} n={+m[1]} />;
  if (path === '/trailers') return <Trailers />;
  return <Hub key={path} startView={path === '/custom' ? 'custom' : 'doors'} />;
}
