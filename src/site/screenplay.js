// The SCREENPLAY page (/screenplay): after sign-in (src/site/auth.js), the scenario space (screenplay-space.js).
import './site.css';
import './area.css';
import './screenplay.css';
import './chrome.js';
import { guard } from './auth.js';

guard(document.getElementById('gate'), 'SCREENPLAY', async () => {
  document.getElementById('sp').hidden = false;
  const { startScreenplay } = await import('./screenplay-space.js');
  startScreenplay();
});
