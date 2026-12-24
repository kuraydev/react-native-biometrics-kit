import {
  createBiometricsKit,
  DEFAULT_PROMPT_TIMEOUT_MS,
  isValidKeyName,
  normalizeAvailability,
  normalizeResult,
  validatePrompt,
} from "../BiometricsKit";
import type { Spec } from "../NativeBiometricsKit";

const prompt = { title: "Confirm it's you" };
const KEY = "com.example.app.biometrics";

const makeNative = (overrides: Partial<Spec> = {}): jest.Mocked<Spec> =>
  ({
    getAvailability: jest.fn(async () => ({ available: true, biometryType: "faceID" })),
    authenticate: jest.fn(async () => ({ success: true })),
    isDeviceCredentialAvailable: jest.fn(async () => true),
    authenticateWithDeviceCredential: jest.fn(async () => ({ success: true })),
    cancel: jest.fn(),
    createEnrollmentKey: jest.fn(async () => ({ success: true })),
    isEnrollmentKeyValid: jest.fn(async () => true),
    deleteEnrollmentKey: jest.fn(async () => undefined),
    getConstants: jest.fn(() => ({})),
    ...overrides,
  }) as unknown as jest.Mocked<Spec>;

describe("normalizeAvailability", () => {
  it("keeps a valid available result", () => {
    expect(normalizeAvailability({ available: true, biometryType: "touchID" })).toEqual({
      available: true,
      biometryType: "touchID",
    });
  });

  it("drops the reason when available", () => {
    expect(
      normalizeAvailability({ available: true, biometryType: "fingerprint", reason: "lockout" }),
    ).toEqual({ available: true, biometryType: "fingerprint" });
  });

  it("maps unknown biometry types to none and unknown reasons to unknown", () => {
    expect(normalizeAvailability({ available: false, biometryType: "palm", reason: "x" })).toEqual({
      available: false,
      biometryType: "none",
      reason: "unknown",
    });
  });

  it("keeps known reasons", () => {
    expect(
      normalizeAvailability({ available: false, biometryType: "faceID", reason: "notEnrolled" }),
    ).toEqual({ available: false, biometryType: "faceID", reason: "notEnrolled" });
  });

  it("treats garbage as unavailable", () => {
    expect(normalizeAvailability(null)).toEqual({
      available: false,
      biometryType: "none",
      reason: "unknown",
    });
    expect(normalizeAvailability({ available: 1, biometryType: "faceID" }).available).toBe(false);
  });
});

describe("normalizeResult", () => {
  it("returns a bare success", () => {
    expect(normalizeResult({ success: true, reason: "cancelled", message: "x" })).toEqual({
      success: true,
    });
  });

  it.each([
    "cancelled",
    "fallback",
    "failed",
    "lockout",
    "unavailable",
    "unsupported",
    "timeout",
    "busy",
    "error",
  ])("keeps reason %s", (reason) => {
    expect(normalizeResult({ success: false, reason })).toEqual({ success: false, reason });
  });

  it("maps unknown reasons to error and keeps the message", () => {
    expect(normalizeResult({ success: false, reason: "boom", message: "native" })).toEqual({
      success: false,
      reason: "error",
      message: "native",
    });
  });

  it("drops empty messages", () => {
    expect(normalizeResult({ success: false, reason: "cancelled", message: "" })).toEqual({
      success: false,
      reason: "cancelled",
    });
  });

  it("treats garbage as an error", () => {
    expect(normalizeResult(undefined)).toMatchObject({ success: false, reason: "error" });
    expect(normalizeResult({ success: "true" })).toMatchObject({ success: false, reason: "error" });
  });
});

describe("validatePrompt", () => {
  it("accepts a minimal prompt and every option", () => {
    expect(validatePrompt(prompt)).toBeNull();
    expect(
      validatePrompt({
        ...prompt,
        subtitle: "s",
        cancelLabel: "c",
        fallbackLabel: "f",
        strength: "weak",
        allowDeviceCredential: true,
        timeoutMs: 10,
      }),
    ).toBeNull();
  });

  it.each([
    [null],
    [{}],
    [{ title: "  " }],
    [{ title: "x", subtitle: 3 }],
    [{ title: "x", cancelLabel: false }],
    [{ title: "x", fallbackLabel: 1 }],
    [{ title: "x", strength: "medium" }],
    [{ title: "x", allowDeviceCredential: "yes" }],
  ])("rejects %p", (value) => {
    expect(validatePrompt(value)).toEqual(expect.any(String));
  });
});

describe("isValidKeyName", () => {
  it.each(["com.kuraydev.biometricgate", "a", "my_key-1.v2", "x".repeat(128)])(
    "accepts %s",
    (name) => {
      expect(isValidKeyName(name)).toBe(true);
    },
  );

  it.each(["", "a b", "../x", "a/b", "x".repeat(129), 3, null])("rejects %p", (name) => {
    expect(isValidKeyName(name)).toBe(false);
  });
});

describe("createBiometricsKit without a native module", () => {
  const kit = createBiometricsKit(null);

  it("never throws and reports unavailable", async () => {
    await expect(kit.getAvailability()).resolves.toEqual({
      available: false,
      biometryType: "none",
      reason: "unknown",
    });
    await expect(kit.authenticate(prompt)).resolves.toMatchObject({
      success: false,
      reason: "unavailable",
    });
    await expect(kit.createEnrollmentKey(KEY, prompt)).resolves.toMatchObject({
      success: false,
      reason: "unavailable",
    });
    await expect(kit.authenticateWithDeviceCredential(prompt)).resolves.toMatchObject({
      success: false,
      reason: "unavailable",
    });
    await expect(kit.isDeviceCredentialAvailable()).resolves.toBe(false);
    await expect(kit.isEnrollmentKeyValid(KEY)).resolves.toBe(false);
    await expect(kit.deleteEnrollmentKey(KEY)).resolves.toBeUndefined();
    expect(() => kit.cancel()).not.toThrow();
  });
});

describe("createBiometricsKit", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  it("passes defaults to native for missing options", async () => {
    const native = makeNative();
    const kit = createBiometricsKit(native);
    await kit.authenticate(prompt);
    expect(native.authenticate).toHaveBeenCalledWith(
      "Confirm it's you",
      "",
      "",
      "",
      "strong",
      false,
    );
  });

  it("passes every authenticate option to native", async () => {
    const native = makeNative();
    const kit = createBiometricsKit(native);
    await kit.authenticate({
      ...prompt,
      subtitle: "Sub",
      cancelLabel: "Close",
      fallbackLabel: "Use PIN",
      strength: "weak",
      allowDeviceCredential: true,
    });
    expect(native.authenticate).toHaveBeenCalledWith(
      "Confirm it's you",
      "Sub",
      "Close",
      "Use PIN",
      "weak",
      true,
    );
  });

  it("creates a key with the name and prompt labels only", async () => {
    const native = makeNative();
    const kit = createBiometricsKit(native);
    const options = { ...prompt, subtitle: "Sub", strength: "weak", allowDeviceCredential: true };
    await expect(kit.createEnrollmentKey(KEY, options)).resolves.toEqual({ success: true });
    expect(native.createEnrollmentKey).toHaveBeenCalledWith(KEY, "Confirm it's you", "Sub", "", "");
  });

  it("does not call native for an invalid key name", async () => {
    const native = makeNative();
    const kit = createBiometricsKit(native);
    await expect(kit.createEnrollmentKey("bad name", prompt)).resolves.toMatchObject({
      success: false,
      reason: "error",
    });
    await expect(kit.isEnrollmentKeyValid("bad/name")).resolves.toBe(false);
    await expect(kit.deleteEnrollmentKey("")).resolves.toBeUndefined();
    expect(native.createEnrollmentKey).not.toHaveBeenCalled();
    expect(native.isEnrollmentKeyValid).not.toHaveBeenCalled();
    expect(native.deleteEnrollmentKey).not.toHaveBeenCalled();
  });

  it("routes key queries to native", async () => {
    const native = makeNative({ isEnrollmentKeyValid: jest.fn(async () => false) });
    const kit = createBiometricsKit(native);
    await expect(kit.isEnrollmentKeyValid(KEY)).resolves.toBe(false);
    expect(native.isEnrollmentKeyValid).toHaveBeenCalledWith(KEY);
    await kit.deleteEnrollmentKey(KEY);
    expect(native.deleteEnrollmentKey).toHaveBeenCalledWith(KEY);
  });

  it("returns native results normalized", async () => {
    const native = makeNative({
      authenticate: jest.fn(async () => ({ success: false, reason: "unsupported", message: "m" })),
    });
    const kit = createBiometricsKit(native);
    await expect(kit.authenticate(prompt)).resolves.toEqual({
      success: false,
      reason: "unsupported",
      message: "m",
    });
  });

  it("does not call native for an invalid prompt", async () => {
    const native = makeNative();
    const kit = createBiometricsKit(native);
    const result = await kit.authenticate({ title: "" });
    expect(result).toMatchObject({ success: false, reason: "error" });
    expect(native.authenticate).not.toHaveBeenCalled();
  });

  it("turns native rejections into error results", async () => {
    const native = makeNative({
      authenticate: jest.fn(async () => {
        throw new Error("native exploded");
      }),
      createEnrollmentKey: jest.fn(() => {
        throw new Error("sync throw");
      }),
    });
    const kit = createBiometricsKit(native);
    await expect(kit.authenticate(prompt)).resolves.toEqual({
      success: false,
      reason: "error",
      message: "native exploded",
    });
    await expect(kit.createEnrollmentKey(KEY, prompt)).resolves.toEqual({
      success: false,
      reason: "error",
      message: "sync throw",
    });
  });

  it("swallows failures from queries, delete and cancel", async () => {
    const boom = async () => {
      throw new Error("x");
    };
    const native = makeNative({
      getAvailability: jest.fn(boom),
      isEnrollmentKeyValid: jest.fn(boom),
      deleteEnrollmentKey: jest.fn(boom),
      cancel: jest.fn(() => {
        throw new Error("x");
      }),
    });
    const kit = createBiometricsKit(native);
    await expect(kit.getAvailability()).resolves.toMatchObject({ available: false });
    await expect(kit.isEnrollmentKeyValid(KEY)).resolves.toBe(false);
    await expect(kit.deleteEnrollmentKey(KEY)).resolves.toBeUndefined();
    expect(() => kit.cancel()).not.toThrow();
  });

  it("treats a non-boolean validity as false", async () => {
    const native = makeNative({
      isEnrollmentKeyValid: jest.fn(async () => "true" as unknown as boolean),
    });
    await expect(createBiometricsKit(native).isEnrollmentKeyValid(KEY)).resolves.toBe(false);
  });

  it("reports busy for a second prompt while one is in flight", async () => {
    let finish: (value: { success: boolean }) => void = () => undefined;
    const native = makeNative({
      authenticate: jest.fn(
        () =>
          new Promise<{ success: boolean }>((resolve) => {
            finish = resolve;
          }),
      ),
    });
    const kit = createBiometricsKit(native);
    const first = kit.authenticate(prompt);
    const second = await kit.createEnrollmentKey(KEY, prompt);
    expect(second).toMatchObject({ success: false, reason: "busy" });
    expect(native.createEnrollmentKey).not.toHaveBeenCalled();
    finish({ success: true });
    await expect(first).resolves.toEqual({ success: true });
    const third = kit.authenticate(prompt);
    finish({ success: true });
    await expect(third).resolves.toEqual({ success: true });
  });

  it("resolves timeout and cancels native when the prompt hangs", async () => {
    jest.useFakeTimers();
    const native = makeNative({ authenticate: jest.fn(() => new Promise(() => undefined)) });
    const kit = createBiometricsKit(native);
    const result = kit.authenticate(prompt);
    await jest.advanceTimersByTimeAsync(DEFAULT_PROMPT_TIMEOUT_MS);
    await expect(result).resolves.toMatchObject({ success: false, reason: "timeout" });
    expect(native.cancel).toHaveBeenCalledTimes(1);
  });

  it("honours a custom prompt timeout and frees the slot", async () => {
    jest.useFakeTimers();
    const native = makeNative({ createEnrollmentKey: jest.fn(() => new Promise(() => undefined)) });
    const kit = createBiometricsKit(native);
    const result = kit.createEnrollmentKey(KEY, { ...prompt, timeoutMs: 1000 });
    await jest.advanceTimersByTimeAsync(999);
    let settled = false;
    result.then(() => {
      settled = true;
    });
    await Promise.resolve();
    expect(settled).toBe(false);
    await jest.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toEqual({
      success: false,
      reason: "timeout",
      message: "Biometric prompt timed out after 1000ms",
    });
    await expect(kit.authenticate(prompt)).resolves.toEqual({ success: true });
  });

  it("falls back to the default timeout for invalid timeoutMs", async () => {
    jest.useFakeTimers();
    const native = makeNative({ authenticate: jest.fn(() => new Promise(() => undefined)) });
    const kit = createBiometricsKit(native);
    const result = kit.authenticate({ ...prompt, timeoutMs: -5 });
    await jest.advanceTimersByTimeAsync(DEFAULT_PROMPT_TIMEOUT_MS - 1);
    expect(native.cancel).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    await expect(result).resolves.toMatchObject({ reason: "timeout" });
  });

  it("times out hung queries", async () => {
    jest.useFakeTimers();
    const hang = () => new Promise<never>(() => undefined);
    const native = makeNative({
      getAvailability: jest.fn(hang),
      isEnrollmentKeyValid: jest.fn(hang),
      deleteEnrollmentKey: jest.fn(hang),
    });
    const kit = createBiometricsKit(native, { queryTimeoutMs: 100 });
    const availability = kit.getAvailability();
    const valid = kit.isEnrollmentKeyValid(KEY);
    const deleted = kit.deleteEnrollmentKey(KEY);
    await jest.advanceTimersByTimeAsync(100);
    await expect(availability).resolves.toMatchObject({ available: false, reason: "unknown" });
    await expect(valid).resolves.toBe(false);
    await expect(deleted).resolves.toBeUndefined();
  });

  it("asks native for the device credential with the prompt labels only", async () => {
    const native = makeNative();
    const kit = createBiometricsKit(native);
    const options = {
      ...prompt,
      subtitle: "Sub",
      cancelLabel: "Close",
      fallbackLabel: "Other",
      strength: "medium",
      allowDeviceCredential: "yes",
    };
    await expect(kit.authenticateWithDeviceCredential(options)).resolves.toEqual({ success: true });
    expect(native.authenticateWithDeviceCredential).toHaveBeenCalledWith(
      "Confirm it's you",
      "Sub",
      "Close",
    );
    await kit.authenticateWithDeviceCredential(prompt);
    expect(native.authenticateWithDeviceCredential).toHaveBeenLastCalledWith(
      "Confirm it's you",
      "",
      "",
    );
    expect(native.authenticate).not.toHaveBeenCalled();
  });

  it("does not call native for an invalid device credential prompt", async () => {
    const native = makeNative();
    const kit = createBiometricsKit(native);
    for (const options of [{ title: "" }, null as unknown as { title: string }]) {
      await expect(kit.authenticateWithDeviceCredential(options)).resolves.toMatchObject({
        success: false,
        reason: "error",
      });
    }
    expect(native.authenticateWithDeviceCredential).not.toHaveBeenCalled();
  });

  it("returns device credential failures from native", async () => {
    const native = makeNative({
      authenticateWithDeviceCredential: jest
        .fn()
        .mockResolvedValueOnce({ success: false, reason: "unavailable" })
        .mockRejectedValueOnce(new Error("native exploded")),
    });
    const kit = createBiometricsKit(native);
    await expect(kit.authenticateWithDeviceCredential(prompt)).resolves.toEqual({
      success: false,
      reason: "unavailable",
    });
    await expect(kit.authenticateWithDeviceCredential(prompt)).resolves.toEqual({
      success: false,
      reason: "error",
      message: "native exploded",
    });
  });

  it("shares the busy guard and the timeout with authenticate", async () => {
    jest.useFakeTimers();
    const native = makeNative({
      authenticateWithDeviceCredential: jest.fn(() => new Promise<never>(() => undefined)),
    });
    const kit = createBiometricsKit(native);
    const first = kit.authenticateWithDeviceCredential({ ...prompt, timeoutMs: 1000 });
    await expect(kit.authenticate(prompt)).resolves.toMatchObject({ reason: "busy" });
    await expect(kit.authenticateWithDeviceCredential(prompt)).resolves.toMatchObject({
      reason: "busy",
    });
    await jest.advanceTimersByTimeAsync(1000);
    await expect(first).resolves.toMatchObject({ success: false, reason: "timeout" });
    expect(native.cancel).toHaveBeenCalledTimes(1);
    await expect(kit.authenticate(prompt)).resolves.toEqual({ success: true });
  });

  it("can ask for the device credential right after a cancelled biometric prompt", async () => {
    const native = makeNative({
      authenticate: jest.fn(async () => ({ success: false, reason: "cancelled" })),
    });
    const kit = createBiometricsKit(native);
    await expect(kit.authenticate(prompt)).resolves.toMatchObject({ reason: "cancelled" });
    await expect(kit.authenticateWithDeviceCredential(prompt)).resolves.toEqual({ success: true });
  });

  it("reports device credential availability and treats failures as false", async () => {
    const native = makeNative({
      isDeviceCredentialAvailable: jest
        .fn()
        .mockResolvedValueOnce(true)
        .mockResolvedValueOnce(false)
        .mockResolvedValueOnce("true")
        .mockRejectedValueOnce(new Error("x")),
    });
    const kit = createBiometricsKit(native);
    await expect(kit.isDeviceCredentialAvailable()).resolves.toBe(true);
    await expect(kit.isDeviceCredentialAvailable()).resolves.toBe(false);
    await expect(kit.isDeviceCredentialAvailable()).resolves.toBe(false);
    await expect(kit.isDeviceCredentialAvailable()).resolves.toBe(false);
  });

  it("times out a hung device credential query", async () => {
    jest.useFakeTimers();
    const native = makeNative({
      isDeviceCredentialAvailable: jest.fn(() => new Promise<never>(() => undefined)),
    });
    const available = createBiometricsKit(native, {
      queryTimeoutMs: 100,
    }).isDeviceCredentialAvailable();
    await jest.advanceTimersByTimeAsync(100);
    await expect(available).resolves.toBe(false);
  });
});
