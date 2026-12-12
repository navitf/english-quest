import { describe, expect, it } from 'vitest';
import { render } from 'preact-render-to-string';
import { Welcome } from './Welcome';
import { Home } from './Home';
import { he } from '../i18n/he';
import { defaultProgress } from '../storage/progress-store';
import type { AudioProvider } from '../audio/audio-provider';

const audio = (available: boolean): AudioProvider => ({ available, speak: async () => {}, stop() {} });

describe('Welcome', () => {
  const html = render(<Welcome onDone={() => {}} />);

  it('shows the title and four companion names', () => {
    expect(html).toContain('Pick your friend!');
    for (const name of ['Cat', 'Dog', 'Bunny', 'Fox']) expect(html).toContain(`>${name}<`);
  });

  it("renders a disabled Let's go! button initially", () => {
    const btn = html.match(/<button[^>]*>Let(?:'|&#39;|&apos;)s go!<\/button>/);
    expect(btn).not.toBeNull();
    expect(btn![0]).toMatch(/\sdisabled/);
  });

  it('shows no Hebrew by default', () => {
    expect(html).not.toMatch(/[֐-׿]/);
  });
});

describe('Home', () => {
  const progress = { ...defaultProgress(1), companion: { kind: 'fox' as const, name: 'Rosie' }, stars: 17 };
  const home = (available: boolean) =>
    render(
      <Home progress={progress} audio={audio(available)} onPlay={() => {}} onParentGate={() => {}} />,
    );

  it('renders the companion name, star count and a Play button', () => {
    const html = home(true);
    expect(html).toContain('Rosie');
    expect(html).toContain('17');
    expect(html).toMatch(/<button[^>]*>Play<\/button>/);
  });

  it('shows the noVoice note only when audio is unavailable', () => {
    expect(home(false)).toContain(he.noVoice);
    expect(home(true)).not.toContain(he.noVoice);
    expect(home(true)).not.toMatch(/[֐-׿]/);
  });
});
