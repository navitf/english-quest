import { BalloonHangman } from './BalloonHangman';
import { BuildSentence } from './BuildSentence';
import { Feed } from './Feed';
import { HearAndTap } from './HearAndTap';
import { Memory } from './MemoryPairs';
import { Detective } from './Detective';
import { Parrot } from './Parrot';
import { Planner } from './Planner';
import { Potion } from './Potion';
import { Stones } from './Stones';
import { PictureMatch } from './PictureMatch';
import { SentencePick } from './SentencePick';
import type { GameProps } from './types';
import { TypeWord } from './TypeWord';
import { Unscramble } from './Unscramble';
import { WordMatch } from './WordMatch';

/** Renders the game component for `task`. The caller must key this per task. */
export function GameView({ task, ...props }: GameProps) {
  switch (task.game) {
    case 'picture-match':
      return <PictureMatch {...props} task={task} />;
    case 'word-match':
      return <WordMatch {...props} task={task} />;
    case 'hear-and-tap':
      return <HearAndTap {...props} task={task} />;
    case 'build-sentence':
      return <BuildSentence {...props} task={task} />;
    case 'sentence-pick':
      return <SentencePick {...props} task={task} />;
    case 'balloon-hangman':
      return <BalloonHangman {...props} task={task} />;
    case 'unscramble':
      return <Unscramble {...props} task={task} />;
    case 'feed':
      return <Feed {...props} task={task} />;
    case 'memory':
      return <Memory {...props} task={task} />;
    case 'type-word':
      return <TypeWord {...props} task={task} />;
    case 'parrot':
      return <Parrot {...props} task={task} />;
    case 'potion':
      return <Potion {...props} task={task} />;
    case 'detective':
      return <Detective {...props} task={task} />;
    case 'stones':
      return <Stones {...props} task={task} />;
    case 'planner':
      return <Planner {...props} task={task} />;
  }
}
