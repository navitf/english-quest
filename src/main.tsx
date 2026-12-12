import { render } from 'preact';
import '@fontsource/fredoka/600.css';
import '@fontsource/nunito/700.css';
import './app.css';
import { App } from './app';

render(<App />, document.getElementById('app')!);
