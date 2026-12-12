import { describe, expect, it } from 'vitest';
import { render } from 'preact-render-to-string';
import { Welcome } from './Welcome';
import { Home } from './Home';
import { Reward } from './Reward';
import { Round } from './Round';
import { Parent } from './Parent';
import { ParentGate } from './ParentGate';
import { LoadError } from './LoadError';
import { newItem } from '../engine/srs';
import rawContent from '../content/content.json';
import type { Content } from '../content/schema';
import { Room } from '../room/Room';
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
      <Home
        progress={progress}
        content={rawContent as unknown as Content}
        audio={audio(available)}
        onPlay={() => {}}
        onPickTopic={() => {}}
        onParentGate={() => {}}
        onMoveItem={() => {}}
      />,
    );

  it('shows every topic as a card, with the focused one selected', () => {
    const html = home(true);
    const levels = (rawContent as unknown as Content).levels;
    for (const l of levels) expect(html).toContain(l.name);
    expect(html.match(/class="topic selected"/g)).toHaveLength(1);
    expect(html.match(/class="topic( selected)?( done)?"/g)).toHaveLength(levels.length);
  });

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

describe('Reward', () => {
  const reward = (unlockedNow: string | null, leveledUp: boolean, starsEarned = 7) =>
    render(
      <Reward
        reward={{ starsEarned, unlockedNow, leveledUp }}
        nextTopic="Colors"
        audio={audio(true)}
        onPlayAgain={() => {}}
        onHome={() => {}}
      />,
    );

  it('shows +N stars and the two buttons', () => {
    const html = reward(null, false);
    expect(html).toContain('+7');
    expect(html).toMatch(/<button[^>]*>Play again<\/button>/);
    expect(html).toMatch(/<button[^>]*>My room<\/button>/);
    expect(html).not.toContain('New!');
    expect(html).not.toMatch(/[\u0590-\u05FF]/);
  });

  it('shows the unlocked item name when provided', () => {
    const html = reward('lamp', false);
    expect(html).toContain('Lamp');
    expect(html).toContain('New!');
  });

  it('shows Topic complete! only when leveledUp', () => {
    expect(reward(null, true)).toContain('Topic complete!');
    expect(reward(null, true)).toContain('Colors');
    expect(reward(null, false)).not.toContain('Topic complete!');
  });
});

describe('Room', () => {
  it('renders one element per unlocked item', () => {
    const p = {
      ...defaultProgress(1),
      companion: { kind: 'cat' as const, name: 'Mitzi' },
      unlocked: ['rug', 'lamp', 'crown'],
      room: { rug: { x: 10, y: 20 } },
    };
    const html = render(<Room progress={p} onMove={() => {}} />);
    expect(html.match(/class="room-item"/g)).toHaveLength(3);
    expect(html).toContain('left:10%');
    expect(html).toContain('Mitzi');
    expect(render(<Room progress={defaultProgress(1)} onMove={() => {}} />)).not.toContain('room-item');
  });
});

describe('Round', () => {
  it('starts a fresh round with progress dots and an introduce card, no Hebrew', () => {
    const p = { ...defaultProgress(1), companion: { kind: 'cat' as const, name: 'Mitzi' } };
    const html = render(
      <Round
        progress={p}
        setProgress={() => {}}
        audio={audio(true)}
        content={rawContent as unknown as Content}
        onFinish={() => {}}
      />,
    );
    expect(html.match(/class="round-dot/g)!.length).toBeGreaterThanOrEqual(2);
    expect(html).toMatch(/<button[^>]*>Got it!<\/button>/);
    expect(html).not.toMatch(/[\u0590-\u05FF]/);
  });
});

describe('ParentGate', () => {
  it('renders the Hebrew title and ten digit buttons', () => {
    const html = render(<ParentGate pin="1234" onOpen={() => {}} onCancel={() => {}} />);
    expect(html).toContain(he.gateTitle);
    for (const d of '0123456789') expect(html).toMatch(new RegExp(`<button[^>]*>${d}</button>`));
  });
});

describe('Parent', () => {
  it('is RTL with bucket titles, credit, and a strong word under the strong bucket', () => {
    const p = { ...defaultProgress(1), items: { cat: { ...newItem('cat', 'word'), seen: true, strength: 0.9 } } };
    const html = render(
      <Parent progress={p} setProgress={() => {}} content={rawContent as unknown as Content} onHome={() => {}} onReset={() => {}} />,
    );
    expect(html).toContain('dir="rtl"');
    for (const t of [he.bucketStrong, he.bucketLearning, he.bucketWeak, he.credit]) expect(html).toContain(t);
    const strong = html.slice(html.indexOf('bucket-strong'), html.indexOf('bucket-learning'));
    expect(strong).toContain('cat');
  });
});

describe('LoadError', () => {
  it('shows the Hebrew load error and a retry button, RTL', () => {
    const html = render(<LoadError onRetry={() => {}} />);
    expect(he.loadError).toBe('לא ניתן לטעון את ההתקדמות. נסו שוב או פנו לעזרה.');
    expect(html).toContain(he.loadError);
    expect(html).toMatch(new RegExp(`<button[^>]*>${he.retry}</button>`));
    expect(html).toContain('dir="rtl"');
  });
});

describe('Hebrew strings', () => {
  it('reset confirmation is gender-neutral', () => {
    expect(he.resetAsk).toBe('למחוק את כל ההתקדמות?');
    expect(he.resetYes).toBe('כן, למחוק');
  });
});
