import AsyncStorage from '@react-native-async-storage/async-storage';

import { supabase } from '@/services/supabase';
import type { DailyGoals, MealEntry, SavedMeal } from '@/types/nutrition';

const QUEUE_KEY = 'calorie_tracker:v1:cloud_sync_queue';

type CloudSyncJob =
  | { id: string; userId: string; type: 'nutrition-day'; dateKey: string; meals: MealEntry[] }
  | { id: string; userId: string; type: 'nutrition-goals'; goals: DailyGoals }
  | { id: string; userId: string; type: 'saved-meal-upsert'; meal: SavedMeal }
  | { id: string; userId: string; type: 'saved-meal-delete'; savedIds: string[] }
  | { id: string; userId: string; type: 'weight-entry-upsert'; entryId: string; weightKg: number; loggedAt: string }
  | { id: string; userId: string; type: 'weight-entry-delete'; entryId: string }
  | { id: string; userId: string; type: 'weight-target'; targetWeightKg: number | null };

type NewCloudSyncJob = CloudSyncJob extends infer Job
  ? Job extends { id: string } ? Omit<Job, 'id'> : never
  : never;

let flushInProgress = false;
let queueWrite: Promise<void> = Promise.resolve();

function serializeQueueWrite<T>(write: () => Promise<T>): Promise<T> {
  const result = queueWrite.then(write, write);
  queueWrite = result.then(() => undefined, () => undefined);
  return result;
}

async function readQueue(): Promise<CloudSyncJob[]> {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  return raw ? (JSON.parse(raw) as CloudSyncJob[]) : [];
}

async function updateQueue(update: (jobs: CloudSyncJob[]) => CloudSyncJob[]): Promise<void> {
  await serializeQueueWrite(async () => {
    const next = update(await readQueue());
    if (next.length === 0) await AsyncStorage.removeItem(QUEUE_KEY);
    else await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(next));
  });
}

function jobKey(job: CloudSyncJob): string {
  switch (job.type) {
    case 'nutrition-day': return `${job.userId}:nutrition-day:${job.dateKey}`;
    case 'nutrition-goals': return `${job.userId}:nutrition-goals`;
    case 'saved-meal-upsert': return `${job.userId}:saved-meal:${job.meal.id}`;
    case 'saved-meal-delete': return `${job.userId}:saved-delete:${job.savedIds.join(',')}`;
    case 'weight-entry-upsert':
    case 'weight-entry-delete': return `${job.userId}:weight-entry:${job.entryId}`;
    case 'weight-target': return `${job.userId}:weight-target`;
  }
}

export async function enqueueCloudSync(job: NewCloudSyncJob): Promise<void> {
  const nextJob = { ...job, id: `${Date.now()}_${Math.random().toString(36).slice(2, 9)}` } as CloudSyncJob;
  const key = jobKey(nextJob);
  await updateQueue((jobs) => [
    ...jobs.filter((existing) => jobKey(existing) !== key),
    nextJob,
  ]);
  void flushCloudSync(nextJob.userId).catch((error: unknown) => {
    console.warn('Cloud sync will retry later:', error);
  });
}

export async function hasPendingCloudSync(userId: string): Promise<boolean> {
  return (await readQueue()).some((job) => job.userId === userId);
}

async function sendJob(job: CloudSyncJob): Promise<void> {
  if (!supabase) return;
  switch (job.type) {
    case 'nutrition-day': {
      if (job.meals.length === 0) {
        const { error } = await supabase.from('daily_logs').delete()
          .eq('user_id', job.userId).eq('log_date', job.dateKey);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('daily_logs').upsert({
          user_id: job.userId,
          log_date: job.dateKey,
          meals: job.meals,
          updated_at: new Date().toISOString(),
        }, { onConflict: 'user_id,log_date' });
        if (error) throw error;
      }
      return;
    }
    case 'nutrition-goals': {
      const { error } = await supabase.from('user_settings').upsert({
        user_id: job.userId,
        daily_calories: job.goals.calories,
        carbs_percent: job.goals.carbsPercent,
        protein_percent: job.goals.proteinPercent,
        fat_percent: job.goals.fatPercent,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id' });
      if (error) throw error;
      return;
    }
    case 'saved-meal-upsert': {
      const { error } = await supabase.from('saved_meals').upsert({
        user_id: job.userId,
        id: job.meal.id,
        items: job.meal.items,
        created_at: job.meal.createdAt,
      }, { onConflict: 'user_id,id' });
      if (error) throw error;
      return;
    }
    case 'saved-meal-delete': {
      const { error } = await supabase.from('saved_meals').delete()
        .eq('user_id', job.userId).in('id', job.savedIds);
      if (error) throw error;
      return;
    }
    case 'weight-entry-upsert': {
      const { error } = await supabase.from('weight_entries').upsert({
        user_id: job.userId,
        id: job.entryId,
        weight_kg: job.weightKg,
        logged_at: job.loggedAt,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id,id' });
      if (error) throw error;
      return;
    }
    case 'weight-entry-delete': {
      const { error } = await supabase.from('weight_entries').delete()
        .eq('user_id', job.userId).eq('id', job.entryId);
      if (error) throw error;
      return;
    }
    case 'weight-target': {
      const { error } = await supabase.from('weight_settings').upsert({
        user_id: job.userId,
        target_weight_kg: job.targetWeightKg,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'user_id' });
      if (error) throw error;
    }
  }
}

export async function flushCloudSync(userId?: string | null): Promise<void> {
  if (!supabase || flushInProgress) return;
  flushInProgress = true;
  try {
    const { data } = await supabase.auth.getSession();
    const currentUserId = data.session?.user.id;
    if (!currentUserId || (userId && userId !== currentUserId)) return;

    while (true) {
      const job = (await readQueue()).find((queued) => queued.userId === currentUserId);
      if (!job) break;
      try {
        await sendJob(job);
      } catch (error) {
        console.warn('Cloud sync will retry later:', error);
        break;
      }
      await updateQueue((jobs) => jobs.filter((queued) => queued.id !== job.id));
    }
  } finally {
    flushInProgress = false;
  }
}
