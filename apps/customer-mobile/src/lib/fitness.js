import AsyncStorage from '@react-native-async-storage/async-storage';

const ACTIVITY_KEY = '@FleetCart_activity_v1';

export function calculateNutritionFromSteps({ steps = 8000, weightKg = 70, goal = 'Muscle gain' }) {
  const safeSteps = Math.max(0, Math.min(40000, Number(steps || 0)));
  const safeWeight = Math.max(35, Math.min(180, Number(weightKg || 70)));
  const burnKcal = Math.round(safeSteps * 0.04);
  const g = String(goal || '').toLowerCase();

  const bmrBase = safeWeight * 24;
  let rawKcal;
  let proteinPerKg;

  if (g.includes('fat') || g.includes('loss') || g.includes('cut')) {
    rawKcal = bmrBase * 1.15 - 250 + burnKcal * 0.65;
    proteinPerKg = 1.8;
  } else if (g.includes('muscle') || g.includes('bulk') || g.includes('gain')) {
    rawKcal = bmrBase * 1.25 + 300 + burnKcal * 0.85;
    proteinPerKg = 2.0;
  } else {
    rawKcal = bmrBase * 1.2 + burnKcal * 0.75;
    proteinPerKg = 1.4;
  }

  const recommendedKcal = Math.min(4500, Math.max(1400, Math.round(rawKcal / 50) * 50));
  const proteinG = Math.round(safeWeight * proteinPerKg);
  const fatG = Math.round((recommendedKcal * 0.25) / 9);
  const carbsG = Math.max(50, Math.round((recommendedKcal - proteinG * 4 - fatG * 9) / 4));

  return {
    steps: safeSteps,
    weightKg: safeWeight,
    burnKcal,
    recommendedKcal,
    proteinG,
    carbsG,
    fatG,
  };
}

export async function loadActivityPrefs() {
  try {
    const raw = await AsyncStorage.getItem(ACTIVITY_KEY);
    if (!raw) return { steps: 8000, weightKg: 70 };
    const parsed = JSON.parse(raw);
    return {
      steps: Number(parsed?.steps ?? 8000),
      weightKg: Number(parsed?.weightKg ?? 70),
    };
  } catch {
    return { steps: 8000, weightKg: 70 };
  }
}

export async function saveActivityPrefs(prefs) {
  try {
    await AsyncStorage.setItem(ACTIVITY_KEY, JSON.stringify({
      steps: Number(prefs.steps ?? 8000),
      weightKg: Number(prefs.weightKg ?? 70),
    }));
  } catch {
    // ignore storage errors
  }
}
