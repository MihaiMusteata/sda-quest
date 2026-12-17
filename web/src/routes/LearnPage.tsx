import { getLevel, getModule, type Level } from '@sda/content';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { EditorPanel } from '../components/editor/EditorPanel.tsx';
import { StagePanel } from '../components/stage/StagePanel.tsx';
import { TaskCard } from '../components/task/TaskCard.tsx';
import { TeacherBand } from '../components/teacher/TeacherBand.tsx';
import { TopBar } from '../components/topbar/TopBar.tsx';
import { AccountMenu } from '../components/account/AccountMenu.tsx';
import { prefersReducedMotion } from '../lib/theme.ts';
import { useDocumentTitle } from '../lib/useDocumentTitle.ts';
import { LevelSession } from '../session/LevelSession.ts';
import { submitAttempt } from '../sync/sync.ts';
import { engineRunner } from '../worker/runner.ts';
import s from './LearnPage.module.css';

function LevelScreen({ level }: { level: Level }) {
  const [session] = useState(
    () =>
      new LevelSession(level, engineRunner, {
        onAttempt: submitAttempt,
        reducedMotion: prefersReducedMotion,
      }),
  );
  const state = useSyncExternalStore(session.subscribe, session.getState, session.getState);

  // navigating between levels reuses the session
  useEffect(() => {
    if (session.state.level !== level) session.loadLevel(level);
  }, [level, session]);
  useEffect(() => () => session.destroy(), [session]);

  const module = getModule(level.moduleId)!;
  useDocumentTitle(`${level.title} · SDA Quest`);

  return (
    <>
      <TopBar module={module} level={state.level} account={<AccountMenu />} />
      <main className={s.main}>
        <TaskCard
          state={state}
          onHint={() => session.giveHint()}
          onSolution={() => session.showSolution()}
        />
        <StagePanel session={session} state={state} />
        <EditorPanel
          state={state}
          onChange={(c) => session.setCode(c)}
          onRun={() => void session.runCode()}
          onReset={() => session.reset()}
          onSpeed={(v) => session.setSpeed(v)}
        />
      </main>
      <TeacherBand currentModule={module.id} />
    </>
  );
}

export default function LearnPage() {
  const { moduleId = '', levelId = '' } = useParams();
  const level = getLevel(moduleId, levelId);
  if (!level) return <Navigate to="/404" replace />;
  return <LevelScreen level={level} />;
}
