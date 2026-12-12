import { useState } from 'preact/hooks';
import type { Content } from '../content/schema';
import { he } from '../i18n/he';
import { defaultProgress, exportJson, importJson, resetProgress, type Progress } from '../storage/progress-store';
import { Button } from '../ui/Button';
import { PinPad } from './ParentGate';

interface Props {
  progress: Progress;
  content: Content;
  setProgress: (p: Progress) => void;
  onReset: () => void;
}

export function ParentSettings({ progress, content, setProgress, onReset }: Props) {
  const [panel, setPanel] = useState<'' | 'pin' | 'export' | 'import' | 'reset'>('');
  const [firstPin, setFirstPin] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  const [text, setText] = useState('');
  const toggle = (p: typeof panel) => {
    setPanel(panel === p ? '' : p);
    setFirstPin(null);
    setMsg('');
    setText('');
  };

  const copy = async () => {
    try {
      await navigator.clipboard?.writeText(exportJson(progress));
      setMsg(he.copied);
    } catch {
      /* clipboard unavailable: text is selectable */
    }
  };
  const doImport = () => {
    try {
      setProgress(importJson(text, content));
      setMsg(he.importOk);
    } catch {
      setMsg(he.importBad);
    }
  };
  const doReset = async () => {
    await resetProgress();
    setProgress(defaultProgress(content.version));
    onReset();
  };

  return (
    <section class="settings">
      <h2>{he.settings}</h2>
      <div class="settings-buttons">
        <Button onClick={() => toggle('pin')}>{he.changePin}</Button>
        <Button onClick={() => toggle('export')}>{he.export}</Button>
        <Button onClick={() => toggle('import')}>{he.import}</Button>
        <Button onClick={() => toggle('reset')}>{he.reset}</Button>
      </div>
      {panel === 'pin' && (
        <div class="settings-panel">
          <p>{firstPin === null ? he.newPin : he.confirmPin}</p>
          <PinPad
            key={firstPin === null ? 'a' : 'b'}
            onComplete={(code) => {
              if (firstPin === null) {
                setFirstPin(code);
                setMsg('');
              } else if (code === firstPin) {
                setProgress({ ...progress, parentPin: code });
                setFirstPin(null);
                setPanel('');
                setMsg(he.pinChanged);
              } else {
                setFirstPin(null);
                setMsg(he.pinMismatch);
                return false;
              }
            }}
          />
        </div>
      )}
      {panel === 'export' && (
        <div class="settings-panel">
          <textarea readOnly dir="ltr" rows={8} value={exportJson(progress)} onFocus={(e) => (e.target as HTMLTextAreaElement).select()} />
          <Button onClick={copy}>{he.copy}</Button>
        </div>
      )}
      {panel === 'import' && (
        <div class="settings-panel">
          <textarea dir="ltr" rows={8} value={text} onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
          <Button onClick={doImport}>{he.importGo}</Button>
        </div>
      )}
      {panel === 'reset' && (
        <div class="settings-panel">
          <p>{he.resetAsk}</p>
          <Button variant="primary" onClick={doReset}>
            {he.resetYes}
          </Button>
          <Button onClick={() => toggle('reset')}>{he.resetNo}</Button>
        </div>
      )}
      {msg && <p class="settings-msg">{msg}</p>}
    </section>
  );
}
