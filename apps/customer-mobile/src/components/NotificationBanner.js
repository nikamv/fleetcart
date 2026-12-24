import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, Vibration, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../lib/api';
import { COLORS } from '../lib/theme';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

/**
 * Polls /customer/notifications while signed in, triggers a real device notification
 * via expo-notifications, and displays an in-app banner when order stage changes.
 */
export default function NotificationBanner({ onOpenOrders }) {
  const [notice, setNotice] = useState(null);
  const seenIds = useRef(new Set());

  useEffect(() => {
    if (Platform.OS !== 'web') {
      (async () => {
        try {
          const { status } = await Notifications.requestPermissionsAsync();
          if (Platform.OS === 'android') {
            await Notifications.setNotificationChannelAsync('order-updates', {
              name: 'Order Updates',
              importance: Notifications.AndroidImportance.HIGH,
              sound: 'default',
            });
          }
          // Remote push tokens work in standalone/dev builds (Expo Go Android does not support remote FCM tokens)
          const isExpoGo = Constants.appOwnership === 'expo';
          if (status === 'granted' && !isExpoGo) {
            const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
            const tokenRes = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
            if (tokenRes?.data) {
              await api.post('/customer/push-token', { pushToken: tokenRes.data }).catch(() => {});
            }
          }
        } catch {
          // ignore in Expo Go
        }
      })();
    }

    let active = true;
    const poll = async () => {
      try {
        const res = await api.get('/customer/notifications');
        const unread = (res.data.data ?? []).filter((n) => !n.isRead);
        if (!active || !unread.length) return;
        const latest = unread[0];
        if (!seenIds.current.has(latest.id)) {
          seenIds.current.add(latest.id);
          setNotice(latest);
          Vibration.vibrate(200);
          if (Platform.OS !== 'web') {
            Notifications.scheduleNotificationAsync({
              content: { title: latest.title, body: latest.message, sound: 'default' },
              trigger: null,
            }).catch(() => {});
          }
          await api.patch('/customer/notifications/read').catch(() => {});
        }
      } catch {
        // ignore transient errors
      }
    };

    poll();
    const timer = setInterval(poll, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  if (!notice) return null;

  return (
    <Pressable
      style={styles.banner}
      onPress={() => {
        setNotice(null);
        onOpenOrders?.();
      }}
    >
      <Ionicons name="notifications" size={20} color="#fff" />
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{notice.title}</Text>
        <Text style={styles.msg}>{notice.message}</Text>
      </View>
      <Pressable onPress={() => setNotice(null)} hitSlop={8}>
        <Ionicons name="close" size={18} color="#fff" />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    position: 'absolute', top: 44, left: 14, right: 14, zIndex: 99,
    backgroundColor: COLORS.brandDark, borderRadius: 14, padding: 14,
    flexDirection: 'row', alignItems: 'center', gap: 10, elevation: 10,
    borderWidth: 1, borderColor: COLORS.brand,
  },
  title: { color: '#fff', fontWeight: '800', fontSize: 14 },
  msg: { color: '#ecfdf5', fontSize: 12, marginTop: 2 },
});
