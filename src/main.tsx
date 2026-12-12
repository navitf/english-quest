import { render } from 'preact';
import '@fontsource/fredoka/600.css';
import '@fontsource/nunito/700.css';
import './app.css';
import { registerSW } from 'virtual:pwa-register';
import { App } from './app';

render(<App />, document.getElementById('app')!);

// New versions download in the background and activate on the next launch (never interrupt a round).
registerSW({ immediate: true });
