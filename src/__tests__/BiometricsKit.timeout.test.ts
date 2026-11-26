import { createBiometricsKit, MAX_TIMEOUT_MS, resolveTimeout } from "../BiometricsKit";
import type { NativeAuthResult, Spec } from "../NativeBiometricsKit";

const prompt = { title: "Confirm it's you" };
const KEY = "com.example.app.biometrics";

const deferred = () => {
  let resolve: (value: NativeAuthResult) => void = () => undefined;
  let reject: (error: unknown) => void = () => undefined;
  const promise = new Promise<NativeAuthResult>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const makeNative = (overrides: Partial<Spec> = {}): jest.Mocked<Spec> =>
  ({
    getAvailability: jest.fn(async () => ({ available: true, biometryType: "faceID" })),
    authenticate: jest.fn(async () => ({ success: true })),
    cancel: jest.fn(),
    createEnrollmentKey: jest.fn(async () => ({ success: true })),
    isEnrollmentKeyValid: jest.fn(async () => true),
    deleteEnrollmentKey: jest.fn(async () => undefined),
    getConstants: jest.fn(() => ({})),
    ...overrides,
  }) as unknown as jest.Mocked<Spec>;

describe("resolveTimeout", () => {
  it("clamps to the largest timer delay", () => {
    expect(resolveTimeout(1e12, 5)).toBe(MAX_TIMEOUT_MS);
    expect(resolveTimeout(Number.MAX_SAFE_INTEGER, 5)).toBe(2 ** 31 - 1);
  });

  it("keeps valid values and falls back for invalid ones", () => {
    expect(resolveTimeout(1500, 5)).toBe(1500);
    expect(resolveTimeout(0, 5)).toBe(5);
    expect(resolveTimeout(Infinity, 5)).toBe(5);
    expect(resolveTimeout("10", 5)).toBe(5);
  });
});

describe("timeouts", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("does not fire early for a timeout above 2^31-1", async () => {
    const native = makeNative({ authenticate: jest.fn(() => new Promise(() => undefined)) });
    const kit = createBiometricsKit(native);
    let settled = false;
    kit.authenticate({ ...prompt, timeoutMs: 1e12 }).then(() => {
      settled = true;
    });
    await jest.advanceTimersByTimeAsync(1000);
    expect(settled).toBe(false);
    expect(native.cancel).not.toHaveBeenCalled();
  });

  it("clamps a huge query timeout too", async () => {
    const native = makeNative({
      isEnrollmentKeyValid: jest.fn(() => new Promise(() => undefined)),
    });
    const kit = createBiometricsKit(native, { queryTimeoutMs: 1e12 });
    let settled = false;
    kit.isEnrollmentKeyValid(KEY).then(() => {
      settled = true;
    });
    await jest.advanceTimersByTimeAsync(1000);
    expect(settled).toBe(false);
  });

  it("deletes a key whose creation succeeds after the timeout", async () => {
    const late = deferred();
    const native = makeNative({ createEnrollmentKey: jest.fn(() => late.promise) });
    const kit = createBiometricsKit(native);
    const result = kit.createEnrollmentKey(KEY, { ...prompt, timeoutMs: 100 });
    await jest.advanceTimersByTimeAsync(100);
    await expect(result).resolves.toMatchObject({ success: false, reason: "timeout" });
    expect(native.cancel).toHaveBeenCalledTimes(1);
    expect(native.deleteEnrollmentKey).not.toHaveBeenCalled();
    late.resolve({ success: true });
    await jest.advanceTimersByTimeAsync(0);
    expect(native.deleteEnrollmentKey).toHaveBeenCalledWith(KEY);
  });

  it("leaves state alone when a timed-out creation later fails", async () => {
    const late = deferred();
    const native = makeNative({ createEnrollmentKey: jest.fn(() => late.promise) });
    const kit = createBiometricsKit(native);
    const result = kit.createEnrollmentKey(KEY, { ...prompt, timeoutMs: 100 });
    await jest.advanceTimersByTimeAsync(100);
    await result;
    late.resolve({ success: false, reason: "cancelled" });
    await jest.advanceTimersByTimeAsync(0);
    expect(native.deleteEnrollmentKey).not.toHaveBeenCalled();
  });

  it("ignores a rejected late creation", async () => {
    const late = deferred();
    const native = makeNative({ createEnrollmentKey: jest.fn(() => late.promise) });
    const kit = createBiometricsKit(native);
    const result = kit.createEnrollmentKey(KEY, { ...prompt, timeoutMs: 100 });
    await jest.advanceTimersByTimeAsync(100);
    await result;
    late.reject(new Error("late"));
    await jest.advanceTimersByTimeAsync(0);
    expect(native.deleteEnrollmentKey).not.toHaveBeenCalled();
  });

  it("does not delete anything after a timed-out authenticate succeeds late", async () => {
    const late = deferred();
    const native = makeNative({ authenticate: jest.fn(() => late.promise) });
    const kit = createBiometricsKit(native);
    const result = kit.authenticate({ ...prompt, timeoutMs: 100 });
    await jest.advanceTimersByTimeAsync(100);
    await expect(result).resolves.toMatchObject({ success: false, reason: "timeout" });
    late.resolve({ success: true });
    await jest.advanceTimersByTimeAsync(0);
    expect(native.deleteEnrollmentKey).not.toHaveBeenCalled();
  });
});
