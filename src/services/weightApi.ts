import AsyncStorage from '@react-native-async-storage/async-storage';

import { enqueueCloudSync, flushCloudSync, hasPendingCloudSync } from '@/services/cloudSync';
import { supabase } from '@/services/supabase';

const LOCAL_ENTRIES_KEY = 'calorie_tracker:v1:weight_entries';
const LOCAL_TARGET_KEY = 'calorie_tracker:v1:weight_target';
const SYNCED_KEY = 'calorie_tracker:v1:weight_cloud_initialized';

export interface WeightEntry {
  id: string;
  weightKg: number;
  loggedAt: string;
}

export interface WeightSnapshot {
  entries: WeightEntry[];
  targetWeightKg: number | null;
}

function localKey(key: string, userId: string | null): string {
  return userId ? `calorie_tracker:user:${userId}:${key}` : key;
}

function createId(): string {
  return `weight_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function sortEntries(entries: WeightEntry[]): WeightEntry[] {
  return [...entries].sort(
    (left, right) => new Date(right.loggedAt).getTime() - new Date(left.loggedAt).getTime()
  );
}

async function readLocal(userId: string | null): Promise<WeightSnapshot> {
  const [rawEntries, rawTarget] = await Promise.all([
    AsyncStorage.getItem(localKey(LOCAL_ENTRIES_KEY, userId)),
    AsyncStorage.getItem(localKey(LOCAL_TARGET_KEY, userId)),
  ]);
  return {
    entries: rawEntries ? sortEntries(JSON.parse(rawEntries) as WeightEntry[]) : [],
    targetWeightKg: rawTarget ? Number(rawTarget) : null,
  };
}

async function writeLocal(userId: string | null, snapshot: WeightSnapshot): Promise<void> {
  await Promise.all([
    AsyncStorage.setItem(localKey(LOCAL_ENTRIES_KEY, userId), JSON.stringify(snapshot.entries)),
    snapshot.targetWeightKg === null
      ? AsyncStorage.removeItem(localKey(LOCAL_TARGET_KEY, userId))
      : AsyncStorage.setItem(
          localKey(LOCAL_TARGET_KEY, userId),
          String(snapshot.targetWeightKg)
        ),
  ]);
}

export const weightApi = {
  async load(userId: string | null): Promise<WeightSnapshot> {
    return readLocal(userId);
  },

  async sync(userId: string | null): Promise<WeightSnapshot> {
    const local = await readLocal(userId);
    if (!supabase || !userId) return local;

    await flushCloudSync(userId);
    if (await hasPendingCloudSync(userId)) return readLocal(userId);

    try {
      const [entriesResult, settingsResult] = await Promise.all([
        supabase.from('weight_entries').select('id, weight_kg, logged_at').eq('user_id', userId),
        supabase.from('weight_settings').select('target_weight_kg').eq('user_id', userId).maybeSingle(),
      ]);
      if (entriesResult.error) throw entriesResult.error;
      if (settingsResult.error) throw settingsResult.error;

      const remote: WeightSnapshot = {
        entries: (entriesResult.data ?? []).map((row) => ({
          id: row.id,
          weightKg: Number(row.weight_kg),
          loggedAt: row.logged_at,
        })),
        targetWeightKg: settingsResult.data?.target_weight_kg == null
          ? null
          : Number(settingsResult.data.target_weight_kg),
      };
      const syncedKey = `calorie_tracker:user:${userId}:${SYNCED_KEY}`;
      const alreadySynced = await AsyncStorage.getItem(syncedKey);

      if (alreadySynced === '1') {
        await writeLocal(userId, { ...remote, entries: sortEntries(remote.entries) });
        return readLocal(userId);
      }

      const guest = await readLocal(null);
      const mergedById = new Map<string, WeightEntry>();
      remote.entries.forEach((entry) => mergedById.set(entry.id, entry));
      [...guest.entries, ...local.entries].forEach((entry) => mergedById.set(entry.id, entry));
      const merged: WeightSnapshot = {
        entries: sortEntries([...mergedById.values()]),
        targetWeightKg: local.targetWeightKg ?? guest.targetWeightKg ?? remote.targetWeightKg,
      };
      await writeLocal(userId, merged);
      await Promise.all([
        ...merged.entries.map((entry) => enqueueCloudSync({
          userId,
          type: 'weight-entry-upsert',
          entryId: entry.id,
          weightKg: entry.weightKg,
          loggedAt: entry.loggedAt,
        })),
        enqueueCloudSync({ userId, type: 'weight-target', targetWeightKg: merged.targetWeightKg }),
      ]);
      await flushCloudSync(userId);
      if (!(await hasPendingCloudSync(userId))) await AsyncStorage.setItem(syncedKey, '1');
      return readLocal(userId);
    } catch (error) {
      console.warn('Weight data sync will retry later:', error);
      return readLocal(userId);
    }
  },

  async addEntry(userId: string | null, weightKg: number): Promise<WeightEntry> {
    const entry: WeightEntry = {
      id: createId(),
      weightKg,
      loggedAt: new Date().toISOString(),
    };
    const snapshot = await readLocal(userId);
    await writeLocal(userId, { ...snapshot, entries: sortEntries([entry, ...snapshot.entries]) });
    if (userId) await enqueueCloudSync({ userId, type: 'weight-entry-upsert', entryId: entry.id, weightKg, loggedAt: entry.loggedAt });
    return entry;
  },

  async updateEntry(userId: string | null, entryId: string, weightKg: number): Promise<void> {
    const snapshot = await readLocal(userId);
    const nextEntries = snapshot.entries.map((entry) =>
      entry.id === entryId ? { ...entry, weightKg } : entry
    );
    await writeLocal(userId, {
      ...snapshot,
      entries: nextEntries,
    });
    const updatedEntry = nextEntries.find((entry) => entry.id === entryId);
    if (userId && updatedEntry) await enqueueCloudSync({ userId, type: 'weight-entry-upsert', entryId, weightKg, loggedAt: updatedEntry.loggedAt });
  },

  async deleteEntry(userId: string | null, entryId: string): Promise<void> {
    const snapshot = await readLocal(userId);
    await writeLocal(userId, {
      ...snapshot,
      entries: snapshot.entries.filter((entry) => entry.id !== entryId),
    });
    if (userId) await enqueueCloudSync({ userId, type: 'weight-entry-delete', entryId });
  },

  async saveTarget(userId: string | null, targetWeightKg: number | null): Promise<void> {
    const snapshot = await readLocal(userId);
    await writeLocal(userId, { ...snapshot, targetWeightKg });
    if (userId) await enqueueCloudSync({ userId, type: 'weight-target', targetWeightKg });
  },
};
