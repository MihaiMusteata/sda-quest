// Teacher data access (RLS + security-definer RPCs enforce that only the class teacher sees it).
import { supabase } from '../lib/supabase.ts';

export interface ClassRow {
  id: string;
  name: string;
  join_code: string;
  created_at: string;
  members: number;
}

export interface ProgressRow {
  user_id: string;
  display_name: string;
  level_id: string | null;
  stars: number;
  attempts: number;
  xp: number;
}

export interface ErrorRow {
  level_id: string;
  error_kind: string;
  attempts: number;
  students: number;
}

const db = () => {
  if (!supabase) throw new Error('Supabase nu este configurat.');
  return supabase;
};

export async function myClasses(teacherId: string): Promise<ClassRow[]> {
  const { data, error } = await db()
    .from('classes')
    .select('id, name, join_code, created_at, class_members(count)')
    .eq('teacher_id', teacherId)
    .order('created_at');
  if (error) throw error;
  return (data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    join_code: c.join_code,
    created_at: c.created_at,
    members: (c.class_members as unknown as { count: number }[])[0]?.count ?? 0,
  }));
}

export async function createClass(name: string, teacherId: string) {
  const { error } = await db().from('classes').insert({ name, teacher_id: teacherId });
  if (error) throw error;
}

export async function deleteClass(id: string) {
  const { error } = await db().from('classes').delete().eq('id', id);
  if (error) throw error;
}

export async function regenerateCode(id: string): Promise<string> {
  const { data, error } = await db().rpc('regenerate_join_code', { p_class: id });
  if (error) throw error;
  return data as string;
}

export async function getClass(id: string) {
  const { data, error } = await db()
    .from('classes')
    .select('id, name, join_code')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data as { id: string; name: string; join_code: string } | null;
}

export async function classProgress(id: string): Promise<ProgressRow[]> {
  const { data, error } = await db().rpc('class_progress', { p_class: id });
  if (error) throw error;
  return (data ?? []) as ProgressRow[];
}

export async function classErrors(id: string): Promise<ErrorRow[]> {
  const { data, error } = await db().rpc('class_error_stats', { p_class: id });
  if (error) throw error;
  return (data ?? []) as ErrorRow[];
}

export async function removeMember(classId: string, userId: string) {
  const { error } = await db()
    .from('class_members')
    .delete()
    .eq('class_id', classId)
    .eq('user_id', userId);
  if (error) throw error;
}
