import { createElement as h, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
function App() {
  const [ready, setReady] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setReady(true), 60); return () => clearTimeout(timer); }, []);
  return h('main', null, h('h1', null, 'React fixture'), ready ? h('section', null, h('p', null, 'Hydrated local content.'), h('img', { src: '/dynamic.png', alt: 'Dynamic asset' })) : null);
}
createRoot(document.getElementById('root')!).render(h(App));
