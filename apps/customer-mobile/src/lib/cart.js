import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const CART_STORAGE_KEY = '@FleetCart_cart_v1';
const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const [orderType, setOrderType] = useState('B2C'); // 'B2C' | 'B2B'
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(CART_STORAGE_KEY)
      .then((raw) => {
        if (!active || !raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setItems(parsed);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setHydrated(true);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    AsyncStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items)).catch(() => {});
  }, [items, hydrated]);

  const addItem = useCallback((entry) => {
    const optKey = [...entry.optionIds].sort().join(',');
    const key = `${entry.productId}::${optKey}`;
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.key === key);
      if (idx >= 0) {
        return prev.map((i, n) => (n === idx ? { ...i, quantity: i.quantity + entry.quantity } : i));
      }
      return [...prev, { ...entry, key }];
    });
  }, []);

  const updateQty = useCallback((key, delta) => {
    setItems((prev) =>
      prev
        .map((i) => (i.key === key ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0),
    );
  }, []);

  const removeItem = useCallback((key) => {
    setItems((prev) => prev.filter((i) => i.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    AsyncStorage.removeItem(CART_STORAGE_KEY).catch(() => {});
  }, []);

  const summary = useMemo(() => {
    let totalPrice = 0;
    let totalCalories = 0;
    let itemCount = 0;
    for (const i of items) {
      const effectiveUnit = orderType === 'B2B' && i.b2bPrice != null ? Number(i.b2bPrice) : Number(i.unitPrice);
      totalPrice += effectiveUnit * i.quantity;
      totalCalories += i.unitCalories * i.quantity;
      itemCount += i.quantity;
    }
    return { totalPrice, totalCalories, itemCount };
  }, [items, orderType]);

  return (
    <CartContext.Provider value={{ items, orderType, setOrderType, hydrated, addItem, updateQty, removeItem, clearCart, ...summary }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
