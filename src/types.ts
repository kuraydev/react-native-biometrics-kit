export type BiometryType =
  | "faceID"
  | "touchID"
  | "opticID"
  | "fingerprint"
  | "face"
  | "iris"
  | "multiple"
  | "none";

export type AvailabilityReason = "notEnrolled" | "noHardware" | "lockout" | "weakOnly" | "unknown";

export type Availability = {
  available: boolean;
  biometryType: BiometryType;
  reason?: AvailabilityReason;
};

export type BiometricStrength = "strong" | "weak";

export type AuthFailureReason =
  | "cancelled"
  | "fallback"
  | "failed"
  | "lockout"
  | "unavailable"
  | "unsupported"
  | "timeout"
  | "busy"
  | "error";

export type AuthResult =
  | { success: true }
  | { success: false; reason: AuthFailureReason; message?: string };

export type PromptOptions = {
  title: string;
  subtitle?: string;
  cancelLabel?: string;
  fallbackLabel?: string;
  timeoutMs?: number;
};

export type AuthenticateOptions = PromptOptions & {
  strength?: BiometricStrength;
  allowDeviceCredential?: boolean;
};
