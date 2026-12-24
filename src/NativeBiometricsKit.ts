import type { TurboModule } from "react-native";
import { TurboModuleRegistry } from "react-native";

export type NativeAvailability = {
  available: boolean;
  biometryType: string;
  reason?: string;
};

export type NativeAuthResult = {
  success: boolean;
  reason?: string;
  message?: string;
};

export interface Spec extends TurboModule {
  getAvailability(): Promise<NativeAvailability>;
  authenticate(
    title: string,
    subtitle: string,
    cancelLabel: string,
    fallbackLabel: string,
    strength: string,
    allowDeviceCredential: boolean,
  ): Promise<NativeAuthResult>;
  isDeviceCredentialAvailable(): Promise<boolean>;
  authenticateWithDeviceCredential(
    title: string,
    subtitle: string,
    cancelLabel: string,
  ): Promise<NativeAuthResult>;
  cancel(): void;
  createEnrollmentKey(
    name: string,
    title: string,
    subtitle: string,
    cancelLabel: string,
    fallbackLabel: string,
  ): Promise<NativeAuthResult>;
  isEnrollmentKeyValid(name: string): Promise<boolean>;
  deleteEnrollmentKey(name: string): Promise<void>;
}

export default TurboModuleRegistry.get<Spec>("BiometricsKit");
