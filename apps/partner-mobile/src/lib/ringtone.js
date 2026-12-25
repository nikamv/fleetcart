import { Platform, Vibration } from 'react-native';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Notifications from 'expo-notifications';

import RINGTONE_ASSET from '../../assets/ringtone.wav';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

let player = null;
let ringing = false;

export async function initPartnerAlerts() {
  if (Platform.OS === 'web') return;
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: 'duckOthers',
      shouldPlayInBackground: false,
    });
  } catch {
    // ignore audio mode errors
  }

  try {
    await Notifications.requestPermissionsAsync();
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('new-delivery-offers', {
        name: 'New Delivery Offers',
        importance: Notifications.AndroidImportance.MAX,
        sound: 'default',
        vibrationPattern: [0, 500, 300, 500],
      });
    }
  } catch {
    // ignore notification permission errors
  }
}

export async function startRingtone() {
  if (ringing) return;
  ringing = true;

  if (Platform.OS !== 'web') {
    Vibration.vibrate([0, 500, 300, 500], true);
  }

  try {
    if (!player) {
      player = createAudioPlayer(RINGTONE_ASSET);
      player.loop = true;
    }
    player.seekTo?.(0);
    player.play();
  } catch {
    // fallback to vibration/notification only
  }
}

export function stopRingtone() {
  ringing = false;
  if (Platform.OS !== 'web') {
    Vibration.cancel();
  }
  try {
    if (player) {
      player.pause();
    }
  } catch {
    // ignore
  }
}

export async function notifyNewOffer(offer) {
  if (Platform.OS === 'web' || !offer) return;
  try {
    const branchName = offer.kitchen?.name || offer.order?.kitchen?.name || 'Branch';
    const payout = Number(offer.payoutAmount ?? offer.order?.partnerPayoutAmount ?? 40).toFixed(0);
    await Notifications.scheduleNotificationAsync({
      content: {
        title: `New Delivery Offer · ₹${payout}`,
        body: `Pickup from ${branchName}${offer.distanceKm != null ? ` (${offer.distanceKm} km)` : ''}`,
        sound: 'default',
      },
      trigger: null,
    });
  } catch {
    // ignore
  }
}
