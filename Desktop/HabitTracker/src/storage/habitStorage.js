import { supabase } from '../services/supabase';

// ─── Date Helpers ───
export const getDateKey = (date = new Date()) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const calculateStreak = (habitId, completions, skips = {}) => {
  let streak = 0;
  const today = new Date();
  const todayKey = getDateKey(today);
  const isTodayDone = completions[todayKey]?.includes(habitId);
  const isTodaySkipped = skips[todayKey]?.some?.((s) => s.habitId === habitId);

  let checkDate = new Date(today);
  if (!isTodayDone && !isTodaySkipped) {
    checkDate.setDate(checkDate.getDate() - 1);
  }

  while (true) {
    const key = getDateKey(checkDate);
    const done = completions[key]?.includes(habitId);
    const skipped = skips[key]?.some?.((s) => s.habitId === habitId);
    if (done) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else if (skipped) {
      // Skipped days preserve the streak but don't add to it
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
};

// Longest consecutive run of completions the user has ever achieved for a habit.
// Skips preserve the streak but don't count toward it (matches calculateStreak).
// A day with neither completion nor skip breaks the streak.
export const calculateBestStreak = (habitId, completions, skips = {}) => {
  const relevantDates = new Set();
  Object.entries(completions).forEach(([dateKey, ids]) => {
    if (ids?.includes?.(habitId)) relevantDates.add(dateKey);
  });
  Object.entries(skips).forEach(([dateKey, list]) => {
    if (list?.some?.((s) => s.habitId === habitId)) relevantDates.add(dateKey);
  });
  if (relevantDates.size === 0) return 0;

  const sorted = [...relevantDates].sort();
  const cursor = new Date(sorted[0]);
  const today = new Date();
  const todayKey = getDateKey(today);

  let best = 0;
  let current = 0;

  while (getDateKey(cursor) <= todayKey) {
    const key = getDateKey(cursor);
    const done = completions[key]?.includes?.(habitId);
    const skipped = skips[key]?.some?.((s) => s.habitId === habitId);

    if (done) {
      current++;
      if (current > best) best = current;
    } else if (!skipped) {
      current = 0;
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return best;
};

// ─── Supabase CRUD — Habits ───

export const getHabits = async (userId) => {
  const { data, error } = await supabase
    .from('habits')
    .select('*')
    .eq('user_id', userId)
    .order('position', { ascending: true });

  if (error) throw error;
  return data.map(mapHabitFromDB);
};

export const insertHabit = async (userId, habit, position) => {
  const { data, error } = await supabase
    .from('habits')
    .insert({
      user_id: userId,
      name: habit.name,
      emoji: habit.emoji,
      color: habit.color,
      frequency: habit.frequency || null,
      position,
      category_id: habit.categoryId || null,
      habit_type: habit.habitType || 'checkbox',
      target_value: habit.targetValue || null,
      target_unit: habit.targetUnit || null,
    })
    .select()
    .single();

  if (error) throw error;
  return mapHabitFromDB(data);
};

export const updateHabit = async (habitId, changes) => {
  const dbChanges = {};
  if (changes.name !== undefined) dbChanges.name = changes.name;
  if (changes.emoji !== undefined) dbChanges.emoji = changes.emoji;
  if (changes.color !== undefined) dbChanges.color = changes.color;
  if (changes.frequency !== undefined) dbChanges.frequency = changes.frequency;
  if (changes.position !== undefined) dbChanges.position = changes.position;
  if (changes.categoryId !== undefined) dbChanges.category_id = changes.categoryId;
  if (changes.habitType !== undefined) dbChanges.habit_type = changes.habitType;
  if (changes.targetValue !== undefined) dbChanges.target_value = changes.targetValue;
  if (changes.targetUnit !== undefined) dbChanges.target_unit = changes.targetUnit;

  const { error } = await supabase
    .from('habits')
    .update(dbChanges)
    .eq('id', habitId);

  if (error) throw error;
};

export const deleteHabitFromDB = async (habitId) => {
  const { error } = await supabase
    .from('habits')
    .delete()
    .eq('id', habitId);

  if (error) throw error;
};

export const updateHabitPositions = async (habits) => {
  const updates = habits.map((h, i) =>
    supabase.from('habits').update({ position: i }).eq('id', h.id)
  );
  await Promise.all(updates);
};

// ─── Completions ───

export const getCompletions = async (userId) => {
  const { data, error } = await supabase
    .from('completions')
    .select('habit_id, date, value')
    .eq('user_id', userId);

  if (error) throw error;

  const map = {};
  const valueMap = {};
  data.forEach((row) => {
    if (!map[row.date]) map[row.date] = [];
    map[row.date].push(row.habit_id);
    if (row.value != null) {
      if (!valueMap[row.date]) valueMap[row.date] = {};
      valueMap[row.date][row.habit_id] = row.value;
    }
  });
  return { completions: map, completionValues: valueMap };
};

export const toggleHabitCompletion = async (userId, habitId, dateKey, value = null) => {
  const { data: existing } = await supabase
    .from('completions')
    .select('id')
    .eq('user_id', userId)
    .eq('habit_id', habitId)
    .eq('date', dateKey)
    .maybeSingle();

  if (existing) {
    await supabase.from('completions').delete().eq('id', existing.id);
    return false; // was uncompleted
  } else {
    await supabase.from('completions').insert({
      user_id: userId,
      habit_id: habitId,
      date: dateKey,
      value,
    });
    return true; // was completed
  }
};

export const updateCompletionValue = async (userId, habitId, dateKey, value) => {
  const { data: existing } = await supabase
    .from('completions')
    .select('id')
    .eq('user_id', userId)
    .eq('habit_id', habitId)
    .eq('date', dateKey)
    .maybeSingle();

  if (existing) {
    await supabase.from('completions').update({ value }).eq('id', existing.id);
  } else {
    await supabase.from('completions').insert({
      user_id: userId,
      habit_id: habitId,
      date: dateKey,
      value,
    });
  }
};

// ─── Notes ───

export const getNotes = async (userId) => {
  const { data, error } = await supabase
    .from('habit_notes')
    .select('habit_id, date, note')
    .eq('user_id', userId);

  if (error) throw error;

  // Format: { "2026-04-04": { "habitId1": "note text" } }
  const map = {};
  data.forEach((row) => {
    if (!map[row.date]) map[row.date] = {};
    map[row.date][row.habit_id] = row.note;
  });
  return map;
};

export const saveNote = async (userId, habitId, dateKey, note) => {
  const trimmed = note.trim();
  if (!trimmed) {
    // Delete note if empty
    await supabase
      .from('habit_notes')
      .delete()
      .eq('user_id', userId)
      .eq('habit_id', habitId)
      .eq('date', dateKey);
    return;
  }

  const { data: existing } = await supabase
    .from('habit_notes')
    .select('id')
    .eq('user_id', userId)
    .eq('habit_id', habitId)
    .eq('date', dateKey)
    .maybeSingle();

  if (existing) {
    await supabase.from('habit_notes').update({ note: trimmed }).eq('id', existing.id);
  } else {
    await supabase.from('habit_notes').insert({
      user_id: userId,
      habit_id: habitId,
      date: dateKey,
      note: trimmed,
    });
  }
};

// ─── Skips ───

export const getSkips = async (userId) => {
  const { data, error } = await supabase
    .from('habit_skips')
    .select('habit_id, date, reason')
    .eq('user_id', userId);

  if (error) throw error;

  // Format: { "2026-04-04": [{ habitId: "...", reason: "..." }] }
  const map = {};
  data.forEach((row) => {
    if (!map[row.date]) map[row.date] = [];
    map[row.date].push({ habitId: row.habit_id, reason: row.reason });
  });
  return map;
};

export const skipHabit = async (userId, habitId, dateKey, reason) => {
  // Remove any existing completion first
  await supabase
    .from('completions')
    .delete()
    .eq('user_id', userId)
    .eq('habit_id', habitId)
    .eq('date', dateKey);

  const { error } = await supabase.from('habit_skips').insert({
    user_id: userId,
    habit_id: habitId,
    date: dateKey,
    reason,
  });
  if (error) throw error;
};

export const unskipHabit = async (userId, habitId, dateKey) => {
  await supabase
    .from('habit_skips')
    .delete()
    .eq('user_id', userId)
    .eq('habit_id', habitId)
    .eq('date', dateKey);
};

// ─── Categories ───

export const getCategories = async (userId) => {
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('user_id', userId)
    .order('position', { ascending: true });

  if (error) throw error;
  return data.map((row) => ({
    id: row.id,
    name: row.name,
    emoji: row.emoji,
    color: row.color,
    position: row.position,
  }));
};

export const insertCategory = async (userId, category, position) => {
  const { data, error } = await supabase
    .from('categories')
    .insert({
      user_id: userId,
      name: category.name,
      emoji: category.emoji,
      color: category.color,
      position,
    })
    .select()
    .single();

  if (error) throw error;
  return { id: data.id, name: data.name, emoji: data.emoji, color: data.color, position: data.position };
};

export const updateCategory = async (categoryId, changes) => {
  const { error } = await supabase
    .from('categories')
    .update(changes)
    .eq('id', categoryId);
  if (error) throw error;
};

export const deleteCategoryFromDB = async (categoryId) => {
  const { error } = await supabase
    .from('categories')
    .delete()
    .eq('id', categoryId);
  if (error) throw error;
};

// ─── Mapper ───
const mapHabitFromDB = (row) => ({
  id: row.id,
  name: row.name,
  emoji: row.emoji,
  color: row.color,
  frequency: row.frequency || [0, 1, 2, 3, 4, 5, 6],
  position: row.position,
  createdAt: row.created_at,
  categoryId: row.category_id || null,
  habitType: row.habit_type || 'checkbox',
  targetValue: row.target_value || null,
  targetUnit: row.target_unit || null,
});
