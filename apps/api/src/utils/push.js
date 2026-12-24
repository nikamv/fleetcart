/**
 * Send push notifications via Expo's Push API (works for built Android/iOS apps with FCM/APNs).
 * Never throws so push delivery issues never break order or product operations.
 * @param {string|string[]} tokens
 * @param {{ title: string, body: string, data?: object }} payload
 */
export async function sendExpoPush(tokens, { title, body, data }) {
  const list = (Array.isArray(tokens) ? tokens : [tokens]).filter(
    (t) => typeof t === 'string' && t.startsWith('ExponentPushToken['),
  );
  if (!list.length) return;

  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(
        list.map((to) => ({ to, sound: 'default', title, body, data, channelId: 'order-updates' })),
      ),
    });
  } catch (err) {
    console.error('Expo push send failed:', err.message);
  }
}
