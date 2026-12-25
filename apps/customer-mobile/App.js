import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, DarkTheme, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { AuthProvider, useAuth } from './src/lib/auth';
import { CartProvider, useCart } from './src/lib/cart';
import { COLORS } from './src/lib/theme';
import LoginScreen from './src/screens/LoginScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import HomeScreen from './src/screens/HomeScreen';
import MenuScreen from './src/screens/MenuScreen';
import CartScreen from './src/screens/CartScreen';
import PaymentScreen from './src/screens/PaymentScreen';
import OrdersScreen from './src/screens/OrdersScreen';
import ProfileScreen from './src/screens/ProfileScreen';
import NotificationBanner from './src/components/NotificationBanner';
import { startStepTracking } from './src/lib/stepTracker';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const NavTheme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: COLORS.bg, card: COLORS.surface, text: COLORS.text, border: COLORS.border, primary: COLORS.brand },
};

function MainTabs() {
  const { itemCount } = useCart();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerStyle: { backgroundColor: COLORS.surface },
        headerTintColor: '#fff',
        tabBarStyle: { backgroundColor: '#000', borderTopColor: COLORS.border },
        tabBarActiveTintColor: COLORS.brand,
        tabBarInactiveTintColor: COLORS.muted,
        tabBarIcon: ({ color, size }) => {
          const icons = {
            Home: 'home-outline',
            Menu: 'restaurant-outline',
            Cart: 'cart-outline',
            Orders: 'time-outline',
            Profile: 'person-outline',
          };
          return <Ionicons name={icons[route.name]} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'FleetCart Home' }} />
      <Tab.Screen name="Menu" component={MenuScreen} options={{ title: 'Menu' }} />
      <Tab.Screen name="Cart" component={CartScreen} options={{ title: 'Cart', tabBarBadge: itemCount || undefined }} />
      <Tab.Screen name="Orders" component={OrdersScreen} options={{ title: 'Orders & Delivery' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'Profile' }} />
    </Tab.Navigator>
  );
}

function RootNavigator() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.bg, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator color={COLORS.brand} size="large" />
      </View>
    );
  }
  return (
    <Stack.Navigator screenOptions={{ headerStyle: { backgroundColor: COLORS.surface }, headerTintColor: '#fff' }}>
      {user ? (
        <>
          <Stack.Screen name="Main" component={MainTabs} options={{ headerShown: false }} />
          <Stack.Screen name="Payment" component={PaymentScreen} options={{ title: 'Payment' }} />
        </>
      ) : (
        <>
          <Stack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
          <Stack.Screen name="Register" component={RegisterScreen} options={{ title: 'Sign Up' }} />
        </>
      )}
    </Stack.Navigator>
  );
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <View style={{ flex: 1, backgroundColor: COLORS.bg, justifyContent: 'center', padding: 24 }}>
          <Text style={{ color: COLORS.danger, fontSize: 16, fontWeight: '700', marginBottom: 8 }}>App Error</Text>
          <Text style={{ color: COLORS.text, fontSize: 13 }}>{String(this.state.error?.message ?? this.state.error)}</Text>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const navRef = useNavigationContainerRef();
  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <AuthProvider>
          <CartProvider>
            <NavigationContainer ref={navRef} theme={NavTheme}>
              <StatusBar style="light" />
              <RootNavigator />
              <AuthenticatedBanner onOpenOrders={() => navRef.navigate('Main', { screen: 'Orders' })} />
            </NavigationContainer>
          </CartProvider>
        </AuthProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}

function AuthenticatedBanner({ onOpenOrders }) {
  const { user } = useAuth();
  React.useEffect(() => {
    if (!user) return undefined;
    let cleanup = () => {};
    startStepTracking({ goalName: user.goal }).then((stop) => { cleanup = stop; });
    return () => cleanup();
  }, [user]);
  return user ? <NotificationBanner onOpenOrders={onOpenOrders} /> : null;
}
