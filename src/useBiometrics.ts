import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

import type { BiometricsKit } from "./BiometricsKit";
import { defaultKit } from "./defaultKit";
import type { AuthenticateOptions, AuthResult, Availability, PromptOptions } from "./types";

export type BiometricsAction =
  | "authenticate"
  | "authenticateWithDeviceCredential"
  | "createEnrollmentKey"
  | "deleteEnrollmentKey";

export type UseBiometricsOptions = {
  refreshOnForeground?: boolean;
  kit?: BiometricsKit;
};

export type UseBiometrics = {
  availability: Availability | null;
  loading: boolean;
  pending: BiometricsAction | null;
  busy: boolean;
  refresh: () => Promise<void>;
  authenticate: (options: AuthenticateOptions) => Promise<AuthResult>;
  isDeviceCredentialAvailable: () => Promise<boolean>;
  authenticateWithDeviceCredential: (options: PromptOptions) => Promise<AuthResult>;
  createEnrollmentKey: (name: string, options: PromptOptions) => Promise<AuthResult>;
  isEnrollmentKeyValid: (name: string) => Promise<boolean>;
  deleteEnrollmentKey: (name: string) => Promise<void>;
  cancel: () => void;
};

export const useBiometrics = (options: UseBiometricsOptions = {}): UseBiometrics => {
  const kit = options.kit ?? defaultKit;
  const refreshOnForeground = options.refreshOnForeground ?? true;
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<BiometricsAction | null>(null);
  const mounted = useRef(true);
  const refreshSeq = useRef(0);
  const pendingRef = useRef<BiometricsAction | null>(null);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    const seq = ++refreshSeq.current;
    const next = await kit.getAvailability();
    if (!mounted.current || seq !== refreshSeq.current) return;
    setAvailability(next);
    setLoading(false);
  }, [kit]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    if (!refreshOnForeground) return undefined;
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active" && pendingRef.current === null) refresh();
    });
    return () => subscription?.remove();
  }, [refresh, refreshOnForeground]);

  const track = useCallback(
    async <T>(action: BiometricsAction, work: () => Promise<T>): Promise<T> => {
      pendingRef.current = action;
      if (mounted.current) setPending(action);
      try {
        return await work();
      } finally {
        pendingRef.current = null;
        if (mounted.current) setPending(null);
      }
    },
    [],
  );

  const authenticate = useCallback(
    (prompt: AuthenticateOptions) =>
      track("authenticate", async () => {
        const result = await kit.authenticate(prompt);
        if (!result.success && (result.reason === "lockout" || result.reason === "unavailable")) {
          await refresh();
        }
        return result;
      }),
    [kit, refresh, track],
  );

  const authenticateWithDeviceCredential = useCallback(
    (prompt: PromptOptions) =>
      track("authenticateWithDeviceCredential", async () => {
        const result = await kit.authenticateWithDeviceCredential(prompt);
        if (result.success) refresh();
        return result;
      }),
    [kit, refresh, track],
  );

  const createEnrollmentKey = useCallback(
    (name: string, prompt: PromptOptions) =>
      track("createEnrollmentKey", () => kit.createEnrollmentKey(name, prompt)),
    [kit, track],
  );

  const deleteEnrollmentKey = useCallback(
    (name: string) => track("deleteEnrollmentKey", () => kit.deleteEnrollmentKey(name)),
    [kit, track],
  );

  return {
    availability,
    loading,
    pending,
    busy: pending !== null,
    refresh,
    authenticate,
    isDeviceCredentialAvailable: kit.isDeviceCredentialAvailable,
    authenticateWithDeviceCredential,
    createEnrollmentKey,
    isEnrollmentKeyValid: kit.isEnrollmentKeyValid,
    deleteEnrollmentKey,
    cancel: kit.cancel,
  };
};
