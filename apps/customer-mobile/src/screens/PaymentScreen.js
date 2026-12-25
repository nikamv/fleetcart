import { useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { api, logMobileEvent } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useCart } from '../lib/cart';
import { COLORS } from '../lib/theme';

export default function PaymentScreen({ route, navigation }) {
  const { deliveryAddress, deliverySlot, deliveryLat, deliveryLng, quote } = route.params ?? {};
  const { user } = useAuth();
  const { items, orderType, clearCart, totalPrice, totalCalories, itemCount } = useCart();
  const payableAmount = quote ? Number(quote.totalAmount) : totalPrice;

  const [method, setMethod] = useState('ONLINE'); // 'ONLINE' | 'COD'
  const [checkoutUrl, setCheckoutUrl] = useState('');
  const [currentOrderId, setCurrentOrderId] = useState('');
  const [razorpayMode, setRazorpayMode] = useState('test');
  const [gatewayOpen, setGatewayOpen] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => setError(''), 5000);
    return () => clearTimeout(t);
  }, [error]);

  const placeOrder = async (extra = {}) => {
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/customer/orders', {
        orderType,
        deliveryAddress,
        deliveryLocationUrl: user?.locationUrl || null,
        deliveryLat: deliveryLat ?? null,
        deliveryLng: deliveryLng ?? null,
        deliverySlot,
        paymentMethod: method,
        paymentProvider: method === 'ONLINE' ? 'RAZORPAY' : 'COD',
        items: items.map((i) => ({ productId: i.productId, quantity: i.quantity, optionIds: i.optionIds })),
        ...extra,
      });
      clearCart();
      setGatewayOpen(false);
      setCheckoutUrl('');
      setConfirmedOrder(res.data.data?.[0] ?? { paymentMethod: method, paymentStatus: method === 'ONLINE' ? 'PAID' : 'PENDING' });
    } catch (e) {
      setGatewayOpen(false);
      setCheckoutUrl('');
      setError(e.userMessage ?? 'Order failed');
    } finally {
      setBusy(false);
    }
  };

  const handlePayPress = async () => {
    setError('');
    if (!items.length) return setError('Your cart is empty');
    if (method === 'COD') {
      await placeOrder();
      return;
    }

    setBusy(true);
    try {
      const res = await api.post('/customer/payments/create-intent', {
        orderType,
        amount: payableAmount,
        items: items.map((i) => ({ productId: i.productId, quantity: i.quantity, optionIds: i.optionIds })),
      });
      const intent = res.data.data;
      if (intent.mode === 'RAZORPAY') {
        setCurrentOrderId(intent.gatewayOrderId);
        setRazorpayMode(intent.razorpayMode ?? 'test');
        logMobileEvent('INFO', 'OPEN_RAZORPAY_CHECKOUT', {
          orderId: intent.gatewayOrderId,
          razorpayMode: intent.razorpayMode ?? 'test',
          amount: intent.amount,
        }, 'PaymentScreen');
        const params = new URLSearchParams({
          orderId: intent.gatewayOrderId,
          amount: String(intent.amount),
          name: user?.fullName ?? 'Customer',
          email: user?.email ?? '',
          contact: user?.phone ?? '',
        });
        setCheckoutUrl(`${api.defaults.baseURL}/customer/payments/checkout?${params.toString()}`);
        setGatewayOpen(true);
      } else {
        await placeOrder({ transactionRef: `TEST-${Date.now().toString(36).toUpperCase()}` });
      }
    } catch (e) {
      setError(e.userMessage ?? 'Could not start Razorpay checkout');
    } finally {
      setBusy(false);
    }
  };

  const onWebMessage = (event) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      logMobileEvent('INFO', 'WEBVIEW_MESSAGE', msg, 'PaymentScreen');
      if (msg.type === 'WEB_LOG') return;
      if (msg.type === 'SUCCESS') {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = msg.data ?? {};
        placeOrder({
          razorpayOrderId: razorpay_order_id || currentOrderId,
          razorpayPaymentId: razorpay_payment_id,
          razorpaySignature: razorpay_signature,
        });
      } else if (msg.type === 'CANCELLED') {
        setGatewayOpen(false);
        setCheckoutUrl('');
        setError('Payment cancelled');
      } else if (msg.type === 'FAILED' || msg.type === 'WEB_JS_ERROR') {
        setGatewayOpen(false);
        setCheckoutUrl('');
        setError(msg.error || 'Payment failed');
      }
    } catch {
      // ignore non-JSON messages
    }
  };

  if (confirmedOrder) {
    return (
      <View style={styles.successWrap}>
        <View style={styles.successCircle}>
          <Ionicons name="checkmark" size={40} color="#fff" />
        </View>
        <Text style={styles.successTitle}>
          {confirmedOrder.paymentStatus === 'PAID' ? 'Payment Successful & Order Placed!' : 'COD Order Placed!'}
        </Text>
        <Text style={styles.successSub}>
          Order #{confirmedOrder.id?.slice(0, 8)} · {confirmedOrder.paymentMethod} ({confirmedOrder.paymentStatus})
        </Text>
        <Text style={styles.successMeta}>Delivery: {deliverySlot}</Text>
        <Pressable
          style={styles.successBtn}
          onPress={() => {
            setConfirmedOrder(null);
            navigation.navigate('Main', { screen: 'Orders' });
          }}
        >
          <Text style={styles.payBtnText}>Track Order & Delivery →</Text>
        </Pressable>
      </View>
    );
  }

  const handleShouldStartLoad = (req) => {
    const url = req.url ?? '';
    if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('about:')) {
      return true;
    }
    logMobileEvent('WARN', 'WEBVIEW_NON_HTTP_URL', { url, razorpayMode }, 'PaymentScreen');
    if (razorpayMode === 'test' || url.toLowerCase().includes('razopay') || url.toLowerCase().includes('razorpay')) {
      setGatewayOpen(false);
      setCheckoutUrl('');
      setError('Test Mode: Real UPI apps (GPay/PhonePe/Paytm) only work in Live Mode. In Test Mode use Apps & UPI ID (success@razorpay), Domestic Card (4100 2800 0000 1007, OTP 1234), or Netbanking.');
      return false;
    }
    Linking.openURL(url).catch((err) => {
      logMobileEvent('ERROR', 'UPI_LINK_OPEN_FAILED', { url, message: err?.message }, 'PaymentScreen');
      setError('Could not open that UPI app.');
    });
    return false;
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.bg }}>
      {!!error && (
        <View style={styles.toast}>
          <Ionicons name="alert-circle" size={20} color="#fecaca" />
          <Text style={styles.toastText}>{error}</Text>
          <Pressable onPress={() => setError('')} hitSlop={8}>
            <Ionicons name="close" size={18} color="#fecaca" />
          </Pressable>
        </View>
      )}
      <ScrollView style={styles.scroll} contentContainerStyle={styles.container}>
      <View style={styles.summaryCard}>
        <Text style={styles.eyebrow}>ORDER SUMMARY</Text>
        <Text style={styles.amount}>₹{payableAmount.toFixed(0)}</Text>
        <Text style={styles.meta}>{itemCount} item{itemCount > 1 ? 's' : ''} · {Math.round(totalCalories)} kcal</Text>
        <View style={styles.divider} />
        <Text style={styles.detail}><Text style={styles.bold}>Delivery ETA: </Text>{deliverySlot}</Text>
        <Text style={styles.detail}><Text style={styles.bold}>Address: </Text>{deliveryAddress}</Text>
        {quote?.gstMode && quote.gstMode !== 'NONE' && (
          <Text style={styles.detail}>
            <Text style={styles.bold}>GST ({quote.gstPercent}%): </Text>
            {quote.gstMode === 'INCLUDE' ? `Included (₹${Number(quote.gstAmount).toFixed(2)})` : `+₹${Number(quote.gstAmount).toFixed(2)}`}
          </Text>
        )}
        {Number(quote?.deliveryCharge ?? 0) > 0 && (
          <Text style={styles.detail}><Text style={styles.bold}>Delivery Fee: </Text>₹{Number(quote.deliveryCharge).toFixed(2)}</Text>
        )}
      </View>

      <Text style={styles.section}>Choose Payment Method</Text>

      <Pressable
        onPress={() => setMethod('ONLINE')}
        style={[styles.methodCard, method === 'ONLINE' && styles.methodCardOn]}
      >
        <View style={styles.methodHead}>
          <Ionicons name="card-outline" size={22} color={method === 'ONLINE' ? COLORS.brand : COLORS.muted} />
          <View style={{ flex: 1 }}>
            <Text style={styles.methodTitle}>Pay Online (Razorpay · UPI / Card)</Text>
            <Text style={styles.methodSub}>Opens Razorpay Checkout for UPI, Cards, Netbanking & Wallets</Text>
          </View>
          <View style={[styles.radio, method === 'ONLINE' && styles.radioOn]} />
        </View>
      </Pressable>

      <Pressable
        onPress={() => setMethod('COD')}
        style={[styles.methodCard, method === 'COD' && styles.methodCardOn]}
      >
        <View style={styles.methodHead}>
          <Ionicons name="cash-outline" size={22} color={method === 'COD' ? COLORS.brand : COLORS.muted} />
          <View style={{ flex: 1 }}>
            <Text style={styles.methodTitle}>Cash on Delivery (COD)</Text>
            <Text style={styles.methodSub}>Pay cash to our delivery partner when your meal arrives</Text>
          </View>
          <View style={[styles.radio, method === 'COD' && styles.radioOn]} />
        </View>
      </Pressable>

      <Pressable style={styles.payBtn} onPress={handlePayPress} disabled={busy}>
        {busy ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.payBtnText}>
            {method === 'ONLINE' ? `Pay ₹${payableAmount.toFixed(0)} with Razorpay` : `Confirm COD Order · ₹${payableAmount.toFixed(0)}`}
          </Text>
        )}
      </Pressable>
      </ScrollView>

      {/* Razorpay Hosted Checkout WebView */}
      <Modal visible={gatewayOpen} animationType="slide" onRequestClose={() => setGatewayOpen(false)}>
        <View style={styles.webWrap}>
          <View style={styles.webHeader}>
            <Text style={styles.webTitle}>Razorpay Secure Checkout</Text>
            <Pressable onPress={() => { setGatewayOpen(false); setCheckoutUrl(''); }}>
              <Ionicons name="close" size={24} color="#fff" />
            </Pressable>
          </View>
          {!!checkoutUrl && (
            <WebView
              source={{ uri: checkoutUrl }}
              originWhitelist={['*']}
              mixedContentMode="always"
              setSupportMultipleWindows={false}
              javaScriptCanOpenWindowsAutomatically
              thirdPartyCookiesEnabled
              sharedCookiesEnabled
              onShouldStartLoadWithRequest={handleShouldStartLoad}
              onMessage={onWebMessage}
              onError={(e) => logMobileEvent('ERROR', 'WEBVIEW_LOAD_ERROR', e.nativeEvent, 'PaymentScreen')}
              onHttpError={(e) => logMobileEvent('ERROR', 'WEBVIEW_HTTP_ERROR', e.nativeEvent, 'PaymentScreen')}
              injectedJavaScript={`
                (function() {
                  if (window.__gfHooked) return;
                  window.__gfHooked = true;
                  var origErr = console.error;
                  console.error = function() {
                    try {
                      if (window.ReactNativeWebView) {
                        window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'WEB_LOG', level: 'console.error', args: Array.from(arguments).map(String).slice(0, 3) }));
                      }
                    } catch (e) {}
                    return origErr.apply(console, arguments);
                  };
                })();
                true;
              `}
              javaScriptEnabled
              domStorageEnabled
              startInLoadingState
              renderLoading={() => (
                <View style={styles.webLoad}>
                  <ActivityIndicator color={COLORS.brand} size="large" />
                </View>
              )}
            />
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: COLORS.bg },
  container: { padding: 16, paddingBottom: 40 },
  summaryCard: { backgroundColor: COLORS.surface, borderColor: COLORS.border, borderWidth: 1, borderRadius: 16, padding: 16, marginBottom: 20 },
  eyebrow: { color: COLORS.brand, fontSize: 11, fontWeight: '800', letterSpacing: 1 },
  amount: { color: '#fff', fontSize: 32, fontWeight: '800', marginTop: 4 },
  meta: { color: COLORS.muted, fontSize: 13, marginTop: 2 },
  divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 12 },
  detail: { color: COLORS.muted, fontSize: 13, marginTop: 3 },
  bold: { color: '#fff', fontWeight: '700' },

  section: { color: '#fff', fontSize: 16, fontWeight: '800', marginBottom: 12 },
  methodCard: { backgroundColor: COLORS.surface, borderColor: COLORS.border, borderWidth: 1, borderRadius: 14, padding: 14, marginBottom: 12 },
  methodCardOn: { borderColor: COLORS.brand, backgroundColor: 'rgba(16,185,129,0.08)' },
  methodHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  methodTitle: { color: '#fff', fontSize: 15, fontWeight: '700' },
  methodSub: { color: COLORS.muted, fontSize: 12, marginTop: 2 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: COLORS.muted },
  radioOn: { borderColor: COLORS.brand, backgroundColor: COLORS.brand },

  error: { color: COLORS.danger, fontSize: 13, marginTop: 6 },
  payBtn: { backgroundColor: COLORS.brandDark, borderRadius: 12, paddingVertical: 15, alignItems: 'center', marginTop: 16 },
  payBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },

  webWrap: { flex: 1, backgroundColor: COLORS.bg },
  webHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, paddingTop: 46, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderColor: COLORS.border },
  webTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
  webLoad: { position: 'absolute', inset: 0, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.bg },
  successWrap: { flex: 1, backgroundColor: COLORS.bg, justifyContent: 'center', alignItems: 'center', padding: 24 },
  successCircle: { width: 76, height: 76, borderRadius: 38, backgroundColor: COLORS.brandDark, justifyContent: 'center', alignItems: 'center', marginBottom: 18 },
  successTitle: { color: '#fff', fontSize: 22, fontWeight: '800', textAlign: 'center' },
  successSub: { color: COLORS.brand, fontSize: 14, fontWeight: '700', marginTop: 8 },
  successMeta: { color: COLORS.muted, fontSize: 13, marginTop: 4 },
  successBtn: { backgroundColor: COLORS.brandDark, borderRadius: 12, paddingHorizontal: 22, paddingVertical: 14, marginTop: 24 },
  toast: {
    position: 'absolute', top: 12, left: 16, right: 16, zIndex: 50,
    backgroundColor: '#7f1d1d', borderColor: COLORS.danger, borderWidth: 1,
    borderRadius: 12, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10, elevation: 8,
  },
  toastText: { flex: 1, color: '#fee2e2', fontSize: 13, fontWeight: '600' },
});
