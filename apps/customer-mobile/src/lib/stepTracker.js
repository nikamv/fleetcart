import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Pedometer } from 'expo-sensors';
import { calculateNutritionFromSteps, loadActivityPrefs } from './fitness';

const TODAY_STEPS_KEY = '@FleetCart_today_steps_v1';

const getDateKey = () => new Date().toISOString().slice(0, 10);

async function readStoredSteps() {
  try {
    const raw = await AsyncStorage.getItem(TODAY_STEPS_KEY);
    if (!raw) return { date: getDateKey(), steps: 0, notified: [] };
    const parsed = JSON.parse(raw);
    if (parsed?.date !== getDateKey()) {
      return { date: getDateKey(), steps: 0, notified: [] };
    }
    return {
      date: parsed.date,
      steps: Number(parsed.steps || 0),
      notified: Array.isArray(parsed.notified) ? parsed.notified : [],
    };
  } catch {
    return { date: getDateKey(), steps: 0, notified: [] };
  }
}

async function writeStoredSteps(state) {
  try {
    await AsyncStorage.setItem(TODAY_STEPS_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

async function checkMilestones(walked, goalName) {
  const prefs = await loadActivityPrefs();
  const target = Math.max(1000, Number(prefs.steps || 8000));
  const state = await readStoredSteps();
  const notified = new Set(state.notified);
  let changed = false;

  const half = Math.round(target * 0.5);
  if (walked >= half && !notified.has('HALF')) {
    notified.add('HALF');
    changed = true;
    const burn = Math.round(walked * 0.04);
    Notifications.scheduleNotificationAsync({
      content: {
        title: 'Halfway to your Step Goal!',
        body: `You walked ${walked.toLocaleString()} / ${target.toLocaleString()} steps today (~${burn} kcal burned).`,
        sound: 'default',
      },
      trigger: null,
    }).catch(() => {});
  }

  if (walked >= target && !notified.has('GOAL')) {
    notified.add('GOAL');
    changed = true;
    const plan = calculateNutritionFromSteps({ steps: walked, weightKg: prefs.weightKg, goal: goalName });
    Notifications.scheduleNotificationAsync({
      content: {
        title: 'Daily Step Goal Reached!',
        body: `${walked.toLocaleString()} steps walked (~${plan.burnKcal} kcal burned). Recommended today: ${plan.recommendedKcal} kcal & ${plan.proteinG}g protein!`,
        sound: 'default',
      },
      trigger: null,
    }).catch(() => {});
  }

  const next = { date: getDateKey(), steps: walked, notified: [...notified] };
  if (changed || walked !== state.steps) {
    await writeStoredSteps(next);
  }
  return next;
}

export async function getTodaySteps() {
  const stored = await readStoredSteps();
  return stored.steps;
}

export async function addManualSteps(delta, goalName) {
  const stored = await readStoredSteps();
  const nextSteps = Math.max(0, stored.steps + Number(delta || 0));
  const updated = await checkMilestones(nextSteps, goalName);
  return updated.steps;
}

export async function startStepTracking({ goalName, onSteps }) {
  let sub = null;
  const stored = await readStoredSteps();
  let baseSteps = stored.steps;
  onSteps?.(baseSteps);

  try {
    const available = await Pedometer.isAvailableAsync();
    if (!available) return () => {};

    if (typeof Pedometer.requestPermissionsAsync === 'function') {
      const perm = await Pedometer.requestPermissionsAsync().catch(() => ({ granted: true }));
      if (perm && perm.granted === false) return () => {};
    }

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    try {
      const hist = await Pedometer.getStepCountAsync(startOfDay, new Date());
      if (typeof hist?.steps === 'number' && hist.steps > baseSteps) {
        baseSteps = hist.steps;
        await checkMilestones(baseSteps, goalName);
        onSteps?.(baseSteps);
      }
    } catch {
      // Android devices that don't support historical query fall back to live watchStepCount
    }

    sub = Pedometer.watchStepCount(async ({ steps }) => {
      const total = baseSteps + Number(steps || 0);
      await checkMilestones(total, goalName);
      onSteps?.(total);
    });
  } catch {
    // keep stored steps if sensor fails
  }

  return () => {
    try {
      sub?.remove?.();
    } catch {
      // ignore cleanup error
    }
  };
}
