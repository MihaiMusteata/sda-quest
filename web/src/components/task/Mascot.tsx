import type { Pose } from '../../mascot/messages.ts';
import { Md } from '../Markdown.tsx';
import s from './Mascot.module.css';

const SIZES: Record<Pose, [number, number]> = {
  idle: [118, 240],
  laptop: [176, 240],
  ok: [131, 240],
  bad: [200, 240],
  hint: [135, 240],
  point: [148, 240],
};

/** The programmer rabbit with a speech bubble. `seq` restarts the pop/hop animation. */
export function Mascot({ pose, text, seq }: { pose: Pose; text: string; seq: number }) {
  const [w, h] = SIZES[pose];
  return (
    <div className={s.mas}>
      <div key={`b${seq}`} className={`${s.bubble} ${s.pop}`} aria-live="polite">
        <Md text={text} />
      </div>
      <img
        key={`i${seq}`}
        className={`${s.img} ${pose === 'ok' ? s.ok : pose === 'hint' ? s.hint : pose === 'bad' ? s.bad : ''}`}
        src={`/mascot/${pose}.webp`}
        width={(w * 138) / h}
        height={138}
        alt="Mascota: iepurele programator"
      />
    </div>
  );
}
