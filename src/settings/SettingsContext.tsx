import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setDefaultCurrency } from '../utils/format';

const CURRENCY_KEY = 'finzera_currency';

export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD'] as const;
export const DEFAULT_CURRENCY = 'INR';

type SettingsState = {
  /** Currency used for new transactions, imports and new accounts. */
  currency: string;
  setCurrency: (code: string) => Promise<void>;
};

const SettingsContext = createContext<SettingsState | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [currency, setCurrencyState] = useState<string>(DEFAULT_CURRENCY);

  useEffect(() => {
    AsyncStorage.getItem(CURRENCY_KEY)
      .then((saved) => {
        if (saved && /^[A-Z]{3}$/.test(saved)) {
          setCurrencyState(saved);
          setDefaultCurrency(saved);
        }
      })
      .catch(() => undefined);
  }, []);

  const setCurrency = useCallback(async (code: string) => {
    setCurrencyState(code);
    setDefaultCurrency(code);
    await AsyncStorage.setItem(CURRENCY_KEY, code);
  }, []);

  const value = useMemo(() => ({ currency, setCurrency }), [currency, setCurrency]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
  return ctx;
}
