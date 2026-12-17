import type { ReactNode } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../auth/store.ts';
import { supabase } from '../lib/supabase.ts';
import s from '../routes/Page.module.css';

/** Renders children only for teachers/admins; explains how to get access otherwise. */
export function RequireTeacher({ children }: { children: ReactNode }) {
  const { ready, session, profile } = useAuth();
  if (!supabase) {
    return (
      <p className={s.lead}>
        Panoul profesorului are nevoie de conturi, care nu sunt configurate în această instalare.
      </p>
    );
  }
  if (!ready || (session && !profile))
    return (
      <p className={s.lead} aria-busy="true">
        Se încarcă…
      </p>
    );
  if (!session) return <Navigate to="/login" replace />;
  if (profile!.role !== 'teacher' && profile!.role !== 'admin') {
    return (
      <>
        <p className={s.lead}>
          Contul tău este de student. Dacă predai SDA, cere administratorului platformei să-ți
          activeze rolul de profesor (o singură comandă, descrisă în documentație).
        </p>
        <Link className="btn" to="/profile">
          Înapoi la profil
        </Link>
      </>
    );
  }
  return <>{children}</>;
}
