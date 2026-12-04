import * as SecureStore from 'expo-secure-store';
import Purchases, {
  LOG_LEVEL,
  PURCHASES_ERROR_CODE,
  type CustomerInfo,
  type PurchasesPackage
} from 'react-native-purchases';
import { create } from 'zustand';
import { CAPS, PRO_ENTITLEMENT, REVENUECAT_ANDROID_KEY } from './config';

/**
 * Pro subscription + ad-free state.
 *
 * Offline-first: nothing in NaviGuard is ever gated behind Pro or the
 * network. Pro only removes ads. When the phone is offline:
 *   - RevenueCat serves its on-device cached CustomerInfo;
 *   - we also keep our own cached expiry in SecureStore, so a paying user
 *     stays ad-free even if RevenueCat has no cache yet;
 *   - free users simply get no ads (ads can't load without network).
 */

const KEY_PRO_UNTIL = 'ng_pro_until'; // ms epoch, or 'lifetime'
const KEY_ADFREE_UNTIL = 'ng_adfree_until'; // ms epoch (rewarded video)

interface MonetizationState {
  ready: boolean;
  isPro: boolean;
  proExpires: number | null;
  adFreeUntil: number;
  pkg: PurchasesPackage | null;
  purchasing: boolean;
  init: () => Promise<void>;
  refreshOffering: () => Promise<void>;
  purchase: () => Promise<'ok' | 'cancelled' | 'error'>;
  restore: () => Promise<boolean>;
  grantRewardedAdFree: () => Promise<void>;
}

let configured = false;

async function readNumber(key: string): Promise<number> {
  try {
    const raw = await SecureStore.getItemAsync(key);
    return raw ? Number(raw) || 0 : 0;
  } catch {
    return 0;
  }
}

function proFromInfo(info: CustomerInfo): { isPro: boolean; expires: number | null } {
  const ent = info.entitlements.active[PRO_ENTITLEMENT];
  if (!ent) return { isPro: false, expires: null };
  const exp = ent.expirationDate ? Date.parse(ent.expirationDate) : null;
  return { isPro: true, expires: exp };
}

export const useMonetization = create<MonetizationState>((set, get) => {
  async function applyInfo(info: CustomerInfo) {
    const { isPro, expires } = proFromInfo(info);
    set({ isPro, proExpires: expires });
    try {
      if (isPro) await SecureStore.setItemAsync(KEY_PRO_UNTIL, String(expires ?? Number.MAX_SAFE_INTEGER));
      else await SecureStore.deleteItemAsync(KEY_PRO_UNTIL);
    } catch {
      /* cache is best-effort */
    }
  }

  return {
    ready: false,
    isPro: false,
    proExpires: null,
    adFreeUntil: 0,
    pkg: null,
    purchasing: false,

    init: async () => {
      // 1. Local cache first — instant and works offline.
      const [proUntil, adFreeUntil] = await Promise.all([readNumber(KEY_PRO_UNTIL), readNumber(KEY_ADFREE_UNTIL)]);
      set({ isPro: proUntil > Date.now(), proExpires: proUntil || null, adFreeUntil });

      // 2. RevenueCat (cached CustomerInfo offline, fresh when online).
      try {
        if (!configured) {
          if (__DEV__) await Purchases.setLogLevel(LOG_LEVEL.WARN);
          Purchases.configure({ apiKey: REVENUECAT_ANDROID_KEY });
          Purchases.addCustomerInfoUpdateListener((info) => {
            applyInfo(info).catch(() => undefined);
          });
          configured = true;
        }
        await applyInfo(await Purchases.getCustomerInfo());
      } catch {
        // Offline with no RevenueCat cache: keep the SecureStore value.
      }
      set({ ready: true });
      get().refreshOffering().catch(() => undefined);
    },

    refreshOffering: async () => {
      if (!configured) return;
      try {
        const offerings = await Purchases.getOfferings();
        const pkg = offerings.current?.sixMonth ?? offerings.current?.availablePackages[0] ?? null;
        set({ pkg });
      } catch {
        set({ pkg: null });
      }
    },

    purchase: async () => {
      const { pkg } = get();
      if (!pkg) return 'error';
      set({ purchasing: true });
      try {
        const { customerInfo } = await Purchases.purchasePackage(pkg);
        await applyInfo(customerInfo);
        return proFromInfo(customerInfo).isPro ? 'ok' : 'error';
      } catch (e) {
        const err = e as { code?: string; userCancelled?: boolean | null };
        if (err.userCancelled || err.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return 'cancelled';
        return 'error';
      } finally {
        set({ purchasing: false });
      }
    },

    restore: async () => {
      if (!configured) return false;
      try {
        const info = await Purchases.restorePurchases();
        await applyInfo(info);
        return proFromInfo(info).isPro;
      } catch {
        return false;
      }
    },

    grantRewardedAdFree: async () => {
      const until = Math.max(Date.now(), get().adFreeUntil) + CAPS.rewardAdFreeMs;
      set({ adFreeUntil: until });
      try {
        await SecureStore.setItemAsync(KEY_ADFREE_UNTIL, String(until));
      } catch {
        /* best-effort */
      }
    }
  };
});

/** True when this user should see ads right now. */
export function adsAllowedNow(): boolean {
  const s = useMonetization.getState();
  return !s.isPro && Date.now() >= s.adFreeUntil;
}

/** Reactive version for components. */
export function useAdsAllowed(): boolean {
  const isPro = useMonetization((s) => s.isPro);
  const adFreeUntil = useMonetization((s) => s.adFreeUntil);
  return !isPro && Date.now() >= adFreeUntil;
}
