import { defaultKit } from "./defaultKit";
import type { AuthenticateOptions, AuthResult, Availability, PromptOptions } from "./types";

export const getAvailability = (): Promise<Availability> => defaultKit.getAvailability();
export const authenticate = (options: AuthenticateOptions): Promise<AuthResult> =>
  defaultKit.authenticate(options);
export const isDeviceCredentialAvailable = (): Promise<boolean> =>
  defaultKit.isDeviceCredentialAvailable();
export const authenticateWithDeviceCredential = (options: PromptOptions): Promise<AuthResult> =>
  defaultKit.authenticateWithDeviceCredential(options);
export const cancel = (): void => defaultKit.cancel();
export const createEnrollmentKey = (name: string, options: PromptOptions): Promise<AuthResult> =>
  defaultKit.createEnrollmentKey(name, options);
export const isEnrollmentKeyValid = (name: string): Promise<boolean> =>
  defaultKit.isEnrollmentKeyValid(name);
export const deleteEnrollmentKey = (name: string): Promise<void> =>
  defaultKit.deleteEnrollmentKey(name);

export {
  createBiometricsKit,
  DEFAULT_PROMPT_TIMEOUT_MS,
  DEFAULT_QUERY_TIMEOUT_MS,
  ENROLLMENT_KEY_NAME_PATTERN,
  isValidKeyName,
  MAX_TIMEOUT_MS,
} from "./BiometricsKit";
export type { BiometricsKit, BiometricsKitConfig } from "./BiometricsKit";
export { useBiometrics } from "./useBiometrics";
export type { BiometricsAction, UseBiometrics, UseBiometricsOptions } from "./useBiometrics";
export type {
  AuthenticateOptions,
  AuthFailureReason,
  AuthResult,
  Availability,
  AvailabilityReason,
  BiometricStrength,
  BiometryType,
  PromptOptions,
} from "./types";

const BiometricsKitModule = {
  getAvailability,
  authenticate,
  isDeviceCredentialAvailable,
  authenticateWithDeviceCredential,
  cancel,
  createEnrollmentKey,
  isEnrollmentKeyValid,
  deleteEnrollmentKey,
};

export default BiometricsKitModule;
