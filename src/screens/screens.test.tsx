import { describe, expect, it } from 'vitest';
import { render } from 'preact-render-to-string';
import { Welcome } from './Welcome';
import { Home, topicEmoji } from './Home';
import { Reward } from './Reward';
import { Round } from './Round';
import { Parent } from './Parent';
import { ParentGate } from './ParentGate';
import { LoadError } from './LoadError';
import { newItem } from '../engine/srs';
import rawContent from '../content/content.json';
import type { Content } from '../content/schema';
import { Room } from '../room/Room';
import { Gallery } from './Gallery';
import { Coloring } from './Coloring';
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
  it('has a topic emoji for every level (8 📅, 9 🧩)', () => {
    expect(topicEmoji(8)).toBe('📅');
    expect(topicEmoji(9)).toBe('🧩');
    for (const l of (rawContent as unknown as Content).levels) expect(topicEmoji(l.level), `L${l.level}`).not.toBe('⭐');
  });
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
        onColoring={() => {}}
        onCostume={() => {}}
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

  it('shows the Coloring button only once a coloring page is unlocked', () => {
    const withPage = (unlocked: string[]) =>
      render(
        <Home
          progress={{ ...progress, unlocked }}
          content={rawContent as unknown as Content}
          audio={audio(true)}
          onPlay={() => {}}
          onPickTopic={() => {}}
          onParentGate={() => {}}
          onMoveItem={() => {}}
          onColoring={() => {}}
          onCostume={() => {}}
        />,
      );
    expect(home(true)).not.toContain('Coloring');
    expect(withPage(['rug', 'lamp'])).not.toContain('Coloring');
    expect(withPage(['rug', 'lamp', 'page-cat'])).toMatch(/<button[^>]*>Coloring<\/button>/);
  });

  it('shows the wardrobe only once a costume is unlocked, with the equipped one pressed', () => {
    const withCostumes = (unlocked: string[], costume: string | null) =>
      render(
        <Home
          progress={{ ...progress, unlocked, costume }}
          content={rawContent as unknown as Content}
          audio={audio(true)}
          onPlay={() => {}}
          onPickTopic={() => {}}
          onParentGate={() => {}}
          onMoveItem={() => {}}
          onColoring={() => {}}
          onCostume={() => {}}
        />,
      );
    expect(home(true)).not.toContain('wardrobe');
    expect(withCostumes(['rug', 'crown'], null)).not.toContain('wardrobe');
    const html = withCostumes(['rug', 'party-hat', 'bow'], 'bow');
    expect(html.match(/class="wardrobe-btn( on)?"/g)).toHaveLength(2);
    expect(html).toMatch(/<button[^>]*aria-label="Bow"[^>]*aria-pressed="true"|<button[^>]*aria-pressed="true"[^>]*aria-label="Bow"/);
    expect(html).toContain('🎩');
    expect(html).not.toMatch(/[\u0590-\u05FF]/);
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
    expect(html).toContain('🪔');
    expect(html).toContain('New!');
  });

  it('announces a new coloring page with its picture', () => {
    const html = reward('page-cat', false);
    expect(html).toContain('New coloring page!');
    expect(html).toContain('img/cat.svg');
    expect(html).not.toContain('New costume!');
  });

  it('announces a new costume with its emoji', () => {
    const html = reward('sunglasses', false);
    expect(html).toContain('New costume!');
    expect(html).toContain('🕶️');
    expect(html).toContain('Sunglasses');
    expect(html).not.toContain('New coloring page!');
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

  it('renders a frame per coloured page, positioned like items', () => {
    const p = {
      ...defaultProgress(1),
      unlocked: ['rug', 'page-cat', 'page-flower', 'page-dog'],
      room: { 'page-cat': { x: 33, y: 44 } },
      art: { 'page-cat': { '0': '#d62828' }, 'page-flower': { '2': '#1d4ed8' }, 'page-dog': {} },
    };
    const html = render(<Room progress={p} onMove={() => {}} />);
    expect(html.match(/class="room-frame"/g)).toHaveLength(2);
    expect(html).toContain('left:33%');
    expect(html.match(/class="room-item"/g)).toHaveLength(1);
  });
});

describe('Room costume', () => {
  const p = (costume: string | null) => ({
    ...defaultProgress(1),
    companion: { kind: 'cat' as const, name: 'Mitzi' },
    unlocked: ['party-hat', 'scarf'],
    costume,
  });

  it('draws the equipped costume over the companion at its anchor', () => {
    const html = render(<Room progress={p('scarf')} onMove={() => {}} />);
    expect(html).toContain('class="room-costume costume-neck"');
    expect(html).toContain('🧣');
    expect(html).not.toContain('🎩');
  });

  it('draws nothing when no costume is equipped, and costumes never appear as room items', () => {
    const html = render(<Room progress={p(null)} onMove={() => {}} />);
    expect(html).not.toContain('room-costume');
    expect(html).not.toContain('room-item');
  });
});

describe('Coloring with an unknown page', () => {
  it('does not fetch and offers Back with a short message', () => {
    const calls: unknown[] = [];
    const orig = globalThis.fetch;
    globalThis.fetch = ((...a: unknown[]) => {
      calls.push(a);
      return Promise.reject(new Error('no'));
    }) as typeof fetch;
    try {
      const html = render(<Coloring pageId="nope" fills={{}} onDone={() => {}} onBack={() => {}} />);
      expect(html).toMatch(/<button[^>]*>Back<\/button>/);
      expect(html).toContain('This page is not here.');
      expect(html).not.toContain('swatch');
    } finally {
      globalThis.fetch = orig;
    }
    expect(calls).toHaveLength(0);
  });
});

describe('Gallery', () => {
  it('shows only unlocked pages, with a Back button', () => {
    const p = { ...defaultProgress(1), unlocked: ['rug', 'page-cat', 'page-dog'] };
    const html = render(<Gallery progress={p} onPick={() => {}} onBack={() => {}} />);
    expect(html.match(/class="gallery-page"/g)).toHaveLength(2);
    expect(html).toContain('aria-label="Cat"');
    expect(html).toContain('aria-label="Dog"');
    expect(html).not.toContain('aria-label="Flower"');
    expect(html).toMatch(/<button[^>]*>Back<\/button>/);
    expect(html).toContain('My coloring pages');
    expect(html).not.toMatch(/[\u0590-\u05FF]/);
  });
});

describe('Coloring', () => {
  it('shows ten big swatches of the level-2 colours, Done and Clear', () => {
    const html = render(<Coloring pageId="page-cat" fills={{}} onDone={() => {}} onBack={() => {}} />);
    expect(html.match(/class="swatch( selected)?"/g)).toHaveLength(10);
    for (const c of ['#d62828', '#1d4ed8', '#2f8f5b', '#f4c20d', '#222222', '#f8f8f8', '#f472b6', '#7c3aed', '#8b5a2b', '#f97316'])
      expect(html).toContain(c);
    expect(html).toMatch(/<button[^>]*>Done<\/button>/);
    expect(html).toMatch(/<button[^>]*>Clear<\/button>/);
    expect(html).toMatch(/<button[^>]*>Back<\/button>/);
    expect(html).not.toMatch(/[\u0590-\u05FF]/);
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
