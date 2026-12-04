import { create } from 'zustand';
import * as GuardController from '../crypto/guardController';
import * as BiometricGate from '../crypto/biometricGate';
import * as SecureVaultStore from '../crypto/secureVaultStore';
import { purgeTmp } from '../storage/fileIO';
import { STRINGS, detectDeviceLang, type Lang, type Strings } from '../i18n/strings';

export type AppScreen =
  | 'loading'
  | 'setup'
  | 'locked'
  | 'recovery'
  | 'forceChangePassword'
  | 'recoveryKey'
  | 'vaultHome'
  | 'hiddenGallery'
  | 'privateVault'
  | 'pro'
  | 'settings';

/** Error messages are stored as string KEYS so they re-render on language switch. */
type ErrorKey = {
  [K in keyof Strings]: Strings[K] extends string ? K : never;
}[keyof Strings];

const UNLOCKED_SCREENS: AppScreen[] = [
  'vaultHome',
  'settings',
  'hiddenGallery',
  'privateVault',
  'pro',
  'forceChangePassword',
  'recoveryKey'
];

const MIN_PASSWORD_LENGTH = 8;

/**
 * setup   — first key for a new vault
 * upgrade — replaces a pre-1.1.0 shared master password
 * used    — previous key was just used for recovery and is now dead
 * manual  — user asked for a new key in Settings
 * resume  — a previously issued key was never confirmed as saved
 */
export type RecoveryKeyReason = 'setup' | 'upgrade' | 'used' | 'manual' | 'resume';

interface GuardState {
  screen: AppScreen;
  lang: Lang;
  error: ErrorKey | null;
  errorDetail: string | null;
  /** True while scrypt runs — drives loading indicators. */
  busy: boolean;
  /** Held ONLY while unlocked. Wiped on lock/background — never persisted. */
  vaultKey: Buffer | null;
  /** Display-formatted recovery key, held only until the user confirms they saved it. */
  pendingRecoveryKey: string | null;
  /** Why a new recovery key is being shown — drives the explanatory note. */
  pendingRecoveryReason: RecoveryKeyReason;
  /** Recovery screen mode: legacy master password vs recovery key. */
  legacyRecovery: boolean;

  init: () => Promise<void>;
  setLang: (lang: Lang) => Promise<void>;
  completeSetup: (password: string, confirm: string) => Promise<void>;
  unlock: (password: string) => Promise<void>;
  unlockWithBiometric: () => Promise<void>;
  goToRecovery: () => Promise<void>;
  unlockWithRecovery: (input: string) => Promise<void>;
  completeForcedPasswordChange: (newPassword: string, confirm: string) => Promise<void>;
  confirmRecoveryKeySaved: () => Promise<void>;
  regenerateRecoveryKey: () => Promise<void>;
  openSettings: () => void;
  openHiddenGallery: () => void;
  openPrivateVault: () => void;
  openPro: () => void;
  backToVaultHome: () => void;
  cancelRecovery: () => void;
  lockAndClearSession: () => void;
  clearError: () => void;
}

function detail(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

export const useGuardStore = create<GuardState>((set, get) => {
  /**
   * Single post-unlock path for password, biometric and recovery unlocks:
   * forced password change first, then make sure the vault has an
   * acknowledged per-install recovery key (migrates legacy vaults).
   */
  async function afterUnlock(
    vaultKey: Buffer,
    mustChangePassword: boolean,
    viaRecovery = false
  ): Promise<void> {
    if (mustChangePassword) {
      set({ vaultKey, busy: false, error: null, errorDetail: null, screen: 'forceChangePassword' });
      return;
    }
    const versionBefore = await SecureVaultStore.getRecoveryVersion();
    const key = await GuardController.recoveryKeyToIssue(vaultKey);
    if (key) {
      set({
        vaultKey,
        busy: false,
        error: null,
        errorDetail: null,
        pendingRecoveryKey: key,
        pendingRecoveryReason: versionBefore === null ? 'upgrade' : viaRecovery ? 'used' : 'resume',
        screen: 'recoveryKey'
      });
      return;
    }
    set({ vaultKey, busy: false, error: null, errorDetail: null, screen: 'vaultHome' });
  }

  return {
    screen: 'loading',
    lang: 'en',
    error: null,
    errorDetail: null,
    busy: false,
    vaultKey: null,
    pendingRecoveryKey: null,
    pendingRecoveryReason: 'setup',
    legacyRecovery: false,

    init: async () => {
      purgeTmp();
      try {
        const stored = await SecureVaultStore.getLanguage();
        const lang: Lang = stored === 'bn' || stored === 'en' ? stored : detectDeviceLang();
        const setUp = await GuardController.isSetUp();
        set({ lang, screen: setUp ? 'locked' : 'setup' });
      } catch (err) {
        set({ screen: 'setup', error: 'errGeneric', errorDetail: detail(err) });
      }
    },

    setLang: async (lang) => {
      set({ lang });
      await SecureVaultStore.setLanguage(lang);
    },

    completeSetup: async (password, confirm) => {
      if (password !== confirm) return set({ error: 'errPasswordsDontMatch', errorDetail: null });
      if (password.length < MIN_PASSWORD_LENGTH) return set({ error: 'errPasswordTooShort', errorDetail: null });
      set({ busy: true, error: null, errorDetail: null });
      try {
        const { vaultKey, recoveryKey } = await GuardController.setupVault(password);
        set({
          vaultKey,
          busy: false,
          pendingRecoveryKey: recoveryKey,
          pendingRecoveryReason: 'setup',
          screen: 'recoveryKey'
        });
      } catch (err) {
        set({ error: 'errSetupFailed', errorDetail: detail(err), busy: false });
      }
    },

    unlock: async (password) => {
      set({ busy: true, error: null, errorDetail: null });
      try {
        const result = await GuardController.unlockWithPassword(password);
        if (result.type === 'success') {
          await afterUnlock(result.vaultKey, result.mustChangePassword);
        } else if (result.type === 'wrongCredential') {
          set({ error: 'errIncorrectPassword', busy: false });
        } else {
          set({ screen: 'setup', busy: false });
        }
      } catch (err) {
        set({ error: 'errGeneric', errorDetail: detail(err), busy: false });
      }
    },

    unlockWithBiometric: async () => {
      const vk = await BiometricGate.unlockWithBiometric(STRINGS[get().lang].biometricPromptUnlock);
      if (!vk) return;
      set({ busy: true });
      try {
        const forced = await GuardController.isPasswordChangeForced();
        await afterUnlock(vk, forced);
      } catch (err) {
        set({ error: 'errGeneric', errorDetail: detail(err), busy: false });
      }
    },

    goToRecovery: async () => {
      const version = await SecureVaultStore.getRecoveryVersion();
      set({ error: null, errorDetail: null, legacyRecovery: version === null, screen: 'recovery' });
    },

    unlockWithRecovery: async (input) => {
      set({ busy: true, error: null, errorDetail: null });
      try {
        const result = await GuardController.unlockWithRecoveryInput(input);
        if (result.type === 'success') {
          await afterUnlock(result.vaultKey, true);
        } else if (result.type === 'invalidFormat') {
          set({ error: 'errRecoveryFormat', busy: false });
        } else if (result.type === 'wrongCredential') {
          set({ error: 'errIncorrectRecovery', busy: false });
        } else {
          set({ screen: 'setup', busy: false });
        }
      } catch (err) {
        set({ error: 'errGeneric', errorDetail: detail(err), busy: false });
      }
    },

    completeForcedPasswordChange: async (newPassword, confirm) => {
      if (newPassword !== confirm) return set({ error: 'errPasswordsDontMatch', errorDetail: null });
      if (newPassword.length < MIN_PASSWORD_LENGTH) return set({ error: 'errPasswordTooShort', errorDetail: null });
      const vk = get().vaultKey;
      if (!vk) return set({ error: 'errSessionExpired', screen: 'locked' });
      set({ busy: true, error: null, errorDetail: null });
      try {
        await GuardController.rotatePassword(vk, newPassword);
        // This screen is only reachable through a recovery unlock (or its
        // interrupted continuation), so the old key has just been used.
        await afterUnlock(vk, false, true);
      } catch (err) {
        set({ error: 'errGeneric', errorDetail: detail(err), busy: false });
      }
    },

    confirmRecoveryKeySaved: async () => {
      await GuardController.acknowledgeRecoveryKey();
      set({ pendingRecoveryKey: null, pendingRecoveryReason: 'setup', screen: 'vaultHome' });
    },

    regenerateRecoveryKey: async () => {
      const vk = get().vaultKey;
      if (!vk) return set({ error: 'errSessionExpired', screen: 'locked' });
      set({ busy: true });
      try {
        const key = await GuardController.issueRecoveryKey(vk);
        set({ busy: false, pendingRecoveryKey: key, pendingRecoveryReason: 'manual', screen: 'recoveryKey' });
      } catch (err) {
        set({ error: 'errGeneric', errorDetail: detail(err), busy: false });
      }
    },

    openSettings: () => set({ screen: 'settings', error: null, errorDetail: null }),
    openHiddenGallery: () => set({ screen: 'hiddenGallery', error: null, errorDetail: null }),
    openPrivateVault: () => set({ screen: 'privateVault', error: null, errorDetail: null }),
    openPro: () => set({ screen: 'pro', error: null, errorDetail: null }),
    backToVaultHome: () => set({ screen: 'vaultHome', error: null, errorDetail: null }),
    cancelRecovery: () => set({ error: null, errorDetail: null, screen: 'locked' }),

    lockAndClearSession: () => {
      const { screen, vaultKey } = get();
      vaultKey?.fill(0);
      // Decrypted temp files (video previews, open-with copies) never outlive the session.
      purgeTmp();
      set({
        vaultKey: null,
        pendingRecoveryKey: null,
        busy: false,
        screen: UNLOCKED_SCREENS.includes(screen) ? 'locked' : screen
      });
    },

    clearError: () => set({ error: null, errorDetail: null })
  };
});

/** Current language's strings. */
export function useT(): Strings {
  const lang = useGuardStore((s) => s.lang);
  return STRINGS[lang];
}
