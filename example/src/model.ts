import type {
  AuthFailureReason,
  AuthResult,
  Availability,
  AvailabilityReason,
  BiometryType,
} from "react-native-biometrics-kit";

import type { IconName } from "./icons";
import type { Tone } from "./theme";

export const KEY_NAME = "com.example.biometricsdemo";

export const OP_AUTHENTICATE = "Authenticate";
export const OP_VERIFY = "Verify with key";
export const OP_CREATE = "Create key";
export const OP_STATUS = "Key status";
export const OP_DELETE = "Delete key";
export const OP_AVAILABILITY = "Availability";

export type KeyState = "unchecked" | "valid" | "invalid" | "unavailable";

export type Entry = {
  id: number;
  op: string;
  time: string;
  success: boolean | null;
  reason?: AuthFailureReason;
  message?: string;
  value?: string;
  tone: Tone;
  seconds: number;
};

export type Hero = {
  tone: Tone;
  busy: boolean;
  glyph: IconName;
  title: string;
  subtitle: string;
};

const TYPE_NAMES: Record<BiometryType, string> = {
  faceID: "Face ID",
  touchID: "Touch ID",
  opticID: "Optic ID",
  fingerprint: "Fingerprint",
  face: "Face unlock",
  iris: "Iris",
  multiple: "Biometrics",
  none: "Biometrics",
};

const FAILURE_TEXT: Record<AuthFailureReason, string> = {
  cancelled: "Prompt cancelled",
  fallback: "User chose fallback",
  failed: "Not recognised",
  lockout: "Biometrics locked out",
  unavailable: "Biometrics unavailable",
  unsupported: "Not supported here",
  timeout: "Prompt timed out",
  busy: "Another prompt is in flight",
  error: "Platform error",
};

const FAILURE_TONE: Record<AuthFailureReason, Tone> = {
  cancelled: "neutral",
  fallback: "neutral",
  failed: "warn",
  busy: "warn",
  timeout: "warn",
  lockout: "bad",
  unavailable: "bad",
  unsupported: "bad",
  error: "bad",
};

const KEY_LABELS: Record<KeyState, string> = {
  unchecked: "Unchecked",
  valid: "Valid",
  invalid: "Not valid",
  unavailable: "Unavailable",
};

const KEY_TONES: Record<KeyState, Tone> = {
  unchecked: "neutral",
  valid: "ok",
  invalid: "warn",
  unavailable: "bad",
};

export const typeName = (type: BiometryType | undefined): string =>
  type ? TYPE_NAMES[type] : "Biometrics";

export const failureText = (reason: AuthFailureReason): string => FAILURE_TEXT[reason];
export const failureTone = (reason: AuthFailureReason): Tone => FAILURE_TONE[reason];
export const keyLabel = (state: KeyState): string => KEY_LABELS[state];
export const keyTone = (state: KeyState): Tone => KEY_TONES[state];

export const availabilityText = (reason: AvailabilityReason, type: BiometryType): string => {
  switch (reason) {
    case "notEnrolled":
      if (type === "faceID") return "No face is set up. Add one in Settings › Face ID & Passcode.";
      if (type === "touchID")
        return "No fingerprint is set up. Add one in Settings › Touch ID & Passcode.";
      return "Nothing is enrolled. Add a fingerprint or face in Settings.";
    case "noHardware":
      return "This device has no biometric sensor.";
    case "lockout":
      return "Too many failed attempts. Unlock the device with the passcode first.";
    case "weakOnly":
      return 'Only Class 2 biometrics. Turn on "Weak" to allow them.';
    default:
      return "The platform did not say why.";
  }
};

export const formatSeconds = (seconds: number): string => `${seconds.toFixed(1)} s`;

export const formatTime = (date: Date): string =>
  [date.getHours(), date.getMinutes(), date.getSeconds()]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");

export const showsFingerprint = (type: BiometryType | undefined, android: boolean): boolean => {
  if (type === "fingerprint" || type === "touchID") return true;
  return android && (type === undefined || type === "none" || type === "multiple");
};

let nextId = 1;

export const resultEntry = (
  op: string,
  result: AuthResult,
  seconds: number,
  now: Date = new Date(),
): Entry => {
  if (result.success) {
    return { id: nextId++, op, time: formatTime(now), success: true, tone: "ok", seconds };
  }
  return {
    id: nextId++,
    op,
    time: formatTime(now),
    success: false,
    reason: result.reason,
    message: result.message,
    tone: failureTone(result.reason),
    seconds,
  };
};

export const infoEntry = (
  op: string,
  value: string,
  tone: Tone,
  now: Date = new Date(),
): Entry => ({
  id: nextId++,
  op,
  time: formatTime(now),
  success: null,
  value,
  tone,
  seconds: 0,
});

export const availabilityEntry = (availability: Availability): Entry =>
  infoEntry(
    OP_AVAILABILITY,
    availability.available
      ? `Available, ${availability.biometryType}`
      : `Unavailable, ${availability.reason ?? "unknown"}`,
    availability.available ? "ok" : "bad",
  );

export const isAuthentication = (entry: Entry): boolean =>
  entry.success !== null && (entry.op === OP_AUTHENTICATE || entry.op === OP_VERIFY);

export const entryGlyph = (entry: Entry): IconName => {
  if (entry.success === true) return "check";
  if (entry.success === null) return entry.tone === "bad" ? "x" : "info";
  if (entry.tone === "neutral") return "dash";
  if (entry.tone === "warn") return "clock";
  return "x";
};

export const computeHero = (input: {
  availability: Availability | null;
  busy: string | null;
  latest: Entry | undefined;
  weak: boolean;
  passcode: boolean;
  android: boolean;
}): Hero => {
  const { availability, busy, latest, weak, passcode, android } = input;
  const type = availability?.biometryType;
  const name = typeName(type);
  const idleGlyph: IconName = showsFingerprint(type, android) ? "fingerprint-thin" : "faceid-thin";

  if (busy !== null) {
    const promptOnScreen = busy === OP_AUTHENTICATE || busy === OP_VERIFY || busy === OP_CREATE;
    if (promptOnScreen) {
      return {
        tone: "accent",
        busy: true,
        glyph: idleGlyph,
        title: busy === OP_CREATE ? "Creating key…" : `Waiting for ${name}…`,
        subtitle: "The system prompt is on screen.",
      };
    }
  }

  const unavailable = availability !== null && !availability.available;
  const auth = latest && isAuthentication(latest) ? latest : undefined;
  const why = availability?.reason
    ? availabilityText(availability.reason, availability.biometryType)
    : "";

  if (!auth && unavailable) {
    return {
      tone: "neutral",
      busy: false,
      glyph: idleGlyph,
      title: `${name} not set up`,
      subtitle: availabilityText(
        availability?.reason ?? "unknown",
        availability?.biometryType ?? "none",
      ),
    };
  }

  if (auth) {
    if (auth.success === true) {
      return {
        tone: "ok",
        busy: false,
        glyph: "check",
        title: "Authenticated",
        subtitle: `${formatSeconds(auth.seconds)} · tap to run again`,
      };
    }
    const reason = auth.reason ?? "error";
    let subtitle = auth.message ?? failureText(reason);
    if (unavailable && why) subtitle += ` · ${why}`;
    return {
      tone: auth.tone,
      busy: false,
      glyph: entryGlyph(auth),
      title: reason,
      subtitle,
    };
  }

  return {
    tone: "accent",
    busy: false,
    glyph: idleGlyph,
    title: "Tap to authenticate",
    subtitle: `${weak ? "Weak or strong" : "Strong"} biometrics · passcode ${passcode ? "allowed" : "off"}`,
  };
};
