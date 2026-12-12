import type { Content } from '../content/schema';
import { bucketItems, type Bucket } from '../engine/buckets';
import { wordGloss } from '../engine/task-builder';
import { he } from '../i18n/he';
import { lastNDays } from '../storage/play-log';
import type { Progress } from '../storage/progress-store';
import { Button } from '../ui/Button';
import { ParentSettings } from './ParentSettings';

interface Props {
  progress: Progress;
  setProgress: (p: Progress) => void;
  content: Content;
  onHome: () => void;
  onReset: () => void;
  today?: Date;
}

const BUCKETS: { key: Bucket; title: string }[] = [
  { key: 'strong', title: he.bucketStrong },
  { key: 'learning', title: he.bucketLearning },
  { key: 'weak', title: he.bucketWeak },
];

function Buckets<T>({ title, data, line }: { title: string; data: Record<Bucket, T[]>; line: (t: T) => [string, string?] }) {
  return (
    <section>
      <h2>{title}</h2>
      <div class="buckets">
        {BUCKETS.map((b) => (
          <div key={b.key} class={`bucket bucket-${b.key}`}>
            <h3>{b.title}</h3>
            {data[b.key].length === 0 ? (
              <p>{he.empty}</p>
            ) : (
              <ul>
                {data[b.key].map((t, i) => {
                  const [en, heb] = line(t);
                  return (
                    <li key={i}>
                      <span dir="ltr">{en}</span>
                      {heb ? ` ${heb}` : ''}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

export function Parent({ progress, setProgress, content, onHome, onReset, today = new Date() }: Props) {
  const level = content.levels.find((l) => l.level === progress.currentLevel) ?? content.levels[0];
  const b = bucketItems(progress, content);
  const days = lastNDays(progress, today, 14);
  const max = Math.max(1, ...days.map((d) => d.minutes));
  return (
    <div class="parent" dir="rtl" lang="he">
      <header class="parent-head">
        <h1>{he.parentTitle}</h1>
        <Button onClick={onHome}>{he.backToGame}</Button>
      </header>
      <p class="parent-level">{he.levelLabel(level.level, level.name)}</p>
      <Buckets title={he.sectionWords} data={b.words} line={(w) => [w.en, wordGloss(w)]} />
      <Buckets title={he.sectionPatterns} data={b.patterns} line={(p) => [p.name, p.heExplain]} />
      <Buckets title={he.sectionSpelling} data={b.spelling} line={(w) => [w.en]} />
      <section>
        <h2>{he.minutesTitle}</h2>
        <ul class="bars">
          {days.map((d) => (
            <li key={d.day}>
              <span class="bar-day">{`${d.day.slice(8, 10)}/${d.day.slice(5, 7)}`}</span>
              <span class="bar-track">
                <div class="bar-fill" style={{ width: `${(d.minutes / max) * 100}%` }} />
              </span>
              <span class="bar-min">
                {Math.round(d.minutes)} {he.minutesUnit}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <ParentSettings progress={progress} content={content} setProgress={setProgress} onReset={onReset} />
      <footer class="parent-credit">{he.credit}</footer>
    </div>
  );
}
