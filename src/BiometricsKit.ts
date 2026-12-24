import type { NativeAuthResult, NativeAvailability, Spec } from "./NativeBiometricsKit";
import type {
  AuthenticateOptions,
  AuthFailureReason,
  AuthResult,
  Availability,
  AvailabilityReason,
  BiometricStrength,
  BiometryType,
  PromptOptions,
} from "./types";

export const DEFAULT_PROMPT_TIMEOUT_MS = 60_000;
export const DEFAULT_QUERY_TIMEOUT_MS = 5_000;
export const MAX_TIMEOUT_MS = 2_147_483_647;
export const ENROLLMENT_KEY_NAME_PATTERN = /^[A-Za-z0-9._-]{1,128}$/;

const BIOMETRY_TYPES: readonly BiometryType[] = [
  "faceID",
  "touchID",
  "opticID",
  "fingerprint",
  "face",
  "iris",
  "multiple",
  "none",
];

const AVAILABILITY_REASONS: readonly AvailabilityReason[] = [
  "notEnrolled",
  "noHardware",
  "lockout",
  "weakOnly",
  "unknown",
];

const FAILURE_REASONS: readonly AuthFailureReason[] = [
  "cancelled",
  "fallback",
  "failed",
  "lockout",
  "unavailable",
  "unsupported",
  "timeout",
  "busy",
  "error",
];

const STRENGTHS: readonly BiometricStrength[] = ["strong", "weak"];

const TIMED_OUT = Symbol("timedOut");

export type BiometricsKitConfig = {
  queryTimeoutMs?: number;
};

export type BiometricsKit = {
  getAvailability(): Promise<Availability>;
  authenticate(options: AuthenticateOptions): Promise<AuthResult>;
  isDeviceCredentialAvailable(): Promise<boolean>;
  authenticateWithDeviceCredential(options: PromptOptions): Promise<AuthResult>;
  cancel(): void;
  createEnrollmentKey(name: string, options: PromptOptions): Promise<AuthResult>;
  isEnrollmentKeyValid(name: string): Promise<boolean>;
  deleteEnrollmentKey(name: string): Promise<void>;
};

const promptOnly = (options: PromptOptions): AuthenticateOptions =>
  options !== null && typeof options === "object"
    ? { ...options, strength: undefined, allowDeviceCredential: undefined }
    : options;

const isOneOf = <T extends string>(list: readonly T[], value: unknown): value is T =>
  typeof value === "string" && (list as readonly string[]).includes(value);

const isPositiveFinite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value) && value > 0;

export const resolveTimeout = (value: unknown, fallback: number): number =>
  isPositiveFinite(value) ? Math.min(value, MAX_TIMEOUT_MS) : fallback;

export const isValidKeyName = (name: unknown): name is string =>
  typeof name === "string" && ENROLLMENT_KEY_NAME_PATTERN.test(name);

const messageOf = (error: unknown): string | undefined => {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return undefined;
};

const failure = (reason: AuthFailureReason, message?: string): AuthResult =>
  message === undefined ? { success: false, reason } : { success: false, reason, message };

const unavailableAvailability = (reason: AvailabilityReason): Availability => ({
  available: false,
  biometryType: "none",
  reason,
});

const withTimeout = <T>(work: () => Promise<T>, ms: number): Promise<T | typeof TIMED_OUT> =>
  new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve(TIMED_OUT);
    }, ms);
    let pending: Promise<T>;
    try {
      pending = Promise.resolve(work());
    } catch (error) {
      settled = true;
      clearTimeout(timer);
      reject(error);
      return;
    }
    pending.then(
      (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(error);
      },
    );
  });

export const normalizeAvailability = (raw: unknown): Availability => {
  if (raw === null || typeof raw !== "object") return unavailableAvailability("unknown");
  const value = raw as Partial<NativeAvailability>;
  const available = value.available === true;
  const biometryType = isOneOf(BIOMETRY_TYPES, value.biometryType) ? value.biometryType : "none";
  if (available) return { available: true, biometryType };
  const reason = isOneOf(AVAILABILITY_REASONS, value.reason) ? value.reason : "unknown";
  return { available: false, biometryType, reason };
};

export const normalizeResult = (raw: unknown): AuthResult => {
  if (raw === null || typeof raw !== "object") return failure("error", "Malformed native result");
  const value = raw as Partial<NativeAuthResult>;
  if (value.success === true) return { success: true };
  const reason = isOneOf(FAILURE_REASONS, value.reason) ? value.reason : "error";
  const message =
    typeof value.message === "string" && value.message.length > 0 ? value.message : undefined;
  return failure(reason, message);
};

export const validatePrompt = (options: unknown): string | null => {
  if (options === null || typeof options !== "object") return "Prompt options are required";
  const value = options as Partial<AuthenticateOptions>;
  if (typeof value.title !== "string" || value.title.trim().length === 0) {
    return "Prompt title must be a non-empty string";
  }
  for (const key of ["subtitle", "cancelLabel", "fallbackLabel"] as const) {
    if (value[key] !== undefined && typeof value[key] !== "string") {
      return `Prompt ${key} must be a string`;
    }
  }
  if (value.strength !== undefined && !isOneOf(STRENGTHS, value.strength)) {
    return "Prompt strength must be 'strong' or 'weak'";
  }
  if (
    value.allowDeviceCredential !== undefined &&
    typeof value.allowDeviceCredential !== "boolean"
  ) {
    return "Prompt allowDeviceCredential must be a boolean";
  }
  return null;
};

export const createBiometricsKit = (
  native: Spec | null | undefined,
  config: BiometricsKitConfig = {},
): BiometricsKit => {
  const queryTimeoutMs = resolveTimeout(config.queryTimeoutMs, DEFAULT_QUERY_TIMEOUT_MS);
  let promptInFlight = false;

  const cancel = () => {
    if (!native) return;
    try {
      native.cancel();
    } catch {}
  };

  const getAvailability = async (): Promise<Availability> => {
    if (!native) return unavailableAvailability("unknown");
    try {
      const raw = await withTimeout(() => native.getAvailability(), queryTimeoutMs);
      if (raw === TIMED_OUT) return unavailableAvailability("unknown");
      return normalizeAvailability(raw);
    } catch {
      return unavailableAvailability("unknown");
    }
  };

  const isDeviceCredentialAvailable = async (): Promise<boolean> => {
    if (!native) return false;
    try {
      const raw = await withTimeout(() => native.isDeviceCredentialAvailable(), queryTimeoutMs);
      return raw === true;
    } catch {
      return false;
    }
  };

  const isEnrollmentKeyValid = async (name: string): Promise<boolean> => {
    if (!native || !isValidKeyName(name)) return false;
    try {
      const raw = await withTimeout(() => native.isEnrollmentKeyValid(name), queryTimeoutMs);
      return raw === true;
    } catch {
      return false;
    }
  };

  const deleteEnrollmentKey = async (name: string): Promise<void> => {
    if (!native || !isValidKeyName(name)) return;
    try {
      await withTimeout(() => native.deleteEnrollmentKey(name), queryTimeoutMs);
    } catch {}
  };

  const runPrompt = async (
    options: AuthenticateOptions,
    start: (module: Spec) => Promise<NativeAuthResult>,
    onLateSuccess?: () => void,
  ): Promise<AuthResult> => {
    if (!native) return failure("unavailable", "Native module BiometricsKit is not linked");
    const invalid = validatePrompt(options);
    if (invalid) return failure("error", invalid);
    if (promptInFlight) return failure("busy", "Another biometric prompt is already in progress");
    promptInFlight = true;
    const timeoutMs = resolveTimeout(options.timeoutMs, DEFAULT_PROMPT_TIMEOUT_MS);
    try {
      const pending = Promise.resolve(start(native));
      const raw = await withTimeout(() => pending, timeoutMs);
      if (raw === TIMED_OUT) {
        cancel();
        if (onLateSuccess) {
          pending.then(
            (late) => {
              if (normalizeResult(late).success) onLateSuccess();
            },
            () => undefined,
          );
        }
        return failure("timeout", `Biometric prompt timed out after ${timeoutMs}ms`);
      }
      return normalizeResult(raw);
    } catch (error) {
      return failure("error", messageOf(error));
    } finally {
      promptInFlight = false;
    }
  };

  const authenticate = (options: AuthenticateOptions): Promise<AuthResult> =>
    runPrompt(options, (module) =>
      module.authenticate(
        options.title,
        options.subtitle ?? "",
        options.cancelLabel ?? "",
        options.fallbackLabel ?? "",
        options.strength ?? "strong",
        options.allowDeviceCredential === true,
      ),
    );

  const authenticateWithDeviceCredential = (options: PromptOptions): Promise<AuthResult> => {
    const prompt = promptOnly(options);
    return runPrompt(prompt, (module) =>
      module.authenticateWithDeviceCredential(
        prompt.title,
        prompt.subtitle ?? "",
        prompt.cancelLabel ?? "",
      ),
    );
  };

  const createEnrollmentKey = async (name: string, options: PromptOptions): Promise<AuthResult> => {
    if (!native) return failure("unavailable", "Native module BiometricsKit is not linked");
    if (!isValidKeyName(name)) {
      return failure(
        "error",
        "Key name must be 1-128 characters of A-Z, a-z, 0-9, '.', '_' or '-'",
      );
    }
    const prompt = promptOnly(options);
    return runPrompt(
      prompt,
      (module) =>
        module.createEnrollmentKey(
          name,
          prompt.title,
          prompt.subtitle ?? "",
          prompt.cancelLabel ?? "",
          prompt.fallbackLabel ?? "",
        ),
      () => {
        deleteEnrollmentKey(name);
      },
    );
  };

  return {
    getAvailability,
    authenticate,
    isDeviceCredentialAvailable,
    authenticateWithDeviceCredential,
    cancel,
    createEnrollmentKey,
    isEnrollmentKeyValid,
    deleteEnrollmentKey,
  };
};
