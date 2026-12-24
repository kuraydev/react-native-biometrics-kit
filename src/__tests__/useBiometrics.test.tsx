import { act, renderHook, waitFor } from "@testing-library/react-native";
import { AppState } from "react-native";

import type { BiometricsKit } from "../BiometricsKit";
import type { AuthResult, Availability } from "../types";
import { useBiometrics } from "../useBiometrics";

const prompt = { title: "Confirm it's you" };

const makeKit = (overrides: Partial<BiometricsKit> = {}) => {
  let availability: Availability = { available: true, biometryType: "faceID" };
  const kit: jest.Mocked<BiometricsKit> = {
    getAvailability: jest.fn(async () => availability),
    authenticate: jest.fn(async (): Promise<AuthResult> => ({ success: true })),
    isDeviceCredentialAvailable: jest.fn(async () => true),
    authenticateWithDeviceCredential: jest.fn(async (): Promise<AuthResult> => ({ success: true })),
    cancel: jest.fn(),
    createEnrollmentKey: jest.fn(async (): Promise<AuthResult> => ({ success: true })),
    isEnrollmentKeyValid: jest.fn(async () => true),
    deleteEnrollmentKey: jest.fn(async () => undefined),
    ...overrides,
  } as jest.Mocked<BiometricsKit>;
  return {
    kit,
    setAvailability: (value: Availability) => {
      availability = value;
    },
  };
};

describe("useBiometrics", () => {
  it("loads availability", async () => {
    const { kit } = makeKit();
    const { result } = await renderHook(() => useBiometrics({ kit }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.availability).toEqual({ available: true, biometryType: "faceID" });
    expect(result.current.busy).toBe(false);
    expect(result.current.pending).toBeNull();
  });

  it("exposes busy and pending while a prompt runs", async () => {
    let finish: (value: AuthResult) => void = () => undefined;
    const { kit } = makeKit({
      authenticate: jest.fn(
        () =>
          new Promise<AuthResult>((resolve) => {
            finish = resolve;
          }),
      ),
    });
    const { result } = await renderHook(() => useBiometrics({ kit }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    let pendingResult: Promise<AuthResult> | undefined;
    await act(async () => {
      pendingResult = result.current.authenticate(prompt);
    });
    expect(result.current.pending).toBe("authenticate");
    expect(result.current.busy).toBe(true);
    await act(async () => {
      finish({ success: false, reason: "fallback" });
      await pendingResult;
    });
    expect(result.current.pending).toBeNull();
    expect(result.current.busy).toBe(false);
    await expect(pendingResult).resolves.toEqual({ success: false, reason: "fallback" });
  });

  it("tracks key creation and deletion", async () => {
    let finish: (value: AuthResult) => void = () => undefined;
    const { kit } = makeKit({
      createEnrollmentKey: jest.fn(
        () =>
          new Promise<AuthResult>((resolve) => {
            finish = resolve;
          }),
      ),
    });
    const { result } = await renderHook(() => useBiometrics({ kit }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    let created: Promise<AuthResult> | undefined;
    await act(async () => {
      created = result.current.createEnrollmentKey("app.key", prompt);
    });
    expect(result.current.pending).toBe("createEnrollmentKey");
    expect(kit.createEnrollmentKey).toHaveBeenCalledWith("app.key", prompt);
    await act(async () => {
      finish({ success: true });
      await created;
    });
    expect(result.current.busy).toBe(false);
    await act(async () => {
      await result.current.deleteEnrollmentKey("app.key");
    });
    expect(kit.deleteEnrollmentKey).toHaveBeenCalledWith("app.key");
    await expect(result.current.isEnrollmentKeyValid("app.key")).resolves.toBe(true);
  });

  it("refreshes availability after a lockout", async () => {
    const { kit, setAvailability } = makeKit();
    kit.authenticate.mockImplementation(async () => {
      setAvailability({ available: false, biometryType: "faceID", reason: "lockout" });
      return { success: false, reason: "lockout" };
    });
    const { result } = await renderHook(() => useBiometrics({ kit }));
    await waitFor(() => expect(result.current.availability?.available).toBe(true));
    await act(async () => {
      await result.current.authenticate(prompt);
    });
    expect(result.current.availability).toEqual({
      available: false,
      biometryType: "faceID",
      reason: "lockout",
    });
  });

  it("does not refresh after a plain cancel", async () => {
    const { kit } = makeKit();
    kit.authenticate.mockResolvedValue({ success: false, reason: "cancelled" });
    const { result } = await renderHook(() => useBiometrics({ kit }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    const calls = kit.getAvailability.mock.calls.length;
    await act(async () => {
      await result.current.authenticate(prompt);
    });
    expect(kit.getAvailability.mock.calls.length).toBe(calls);
  });

  it("refreshes when the app returns to the foreground", async () => {
    const listeners: Array<(state: string) => void> = [];
    const original = AppState.addEventListener;
    AppState.addEventListener = ((_type: string, listener: (state: string) => void) => {
      listeners.push(listener);
      return { remove: jest.fn() };
    }) as unknown as typeof AppState.addEventListener;
    const { kit, setAvailability } = makeKit();
    const { result } = await renderHook(() => useBiometrics({ kit }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    setAvailability({ available: false, biometryType: "faceID", reason: "notEnrolled" });
    await act(async () => {
      listeners.forEach((listener) => listener("active"));
    });
    await waitFor(() => expect(result.current.availability?.available).toBe(false));
    AppState.addEventListener = original;
  });

  it("does not update state after unmount", async () => {
    let finish: (value: Availability) => void = () => undefined;
    const { kit } = makeKit({
      getAvailability: jest.fn(
        () =>
          new Promise<Availability>((resolve) => {
            finish = resolve;
          }),
      ),
    });
    const errorSpy = jest.spyOn(console, "error").mockImplementation(() => undefined);
    const { unmount } = await renderHook(() => useBiometrics({ kit }));
    await unmount();
    await act(async () => {
      finish({ available: true, biometryType: "faceID" });
    });
    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it("forwards cancel", async () => {
    const { kit } = makeKit();
    const { result } = await renderHook(() => useBiometrics({ kit }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    result.current.cancel();
    expect(kit.cancel).toHaveBeenCalled();
  });

  it("tracks the device credential prompt and refreshes after it succeeds", async () => {
    let finish: (value: AuthResult) => void = () => undefined;
    const { kit, setAvailability } = makeKit({
      authenticateWithDeviceCredential: jest.fn(
        () =>
          new Promise<AuthResult>((resolve) => {
            finish = resolve;
          }),
      ),
    });
    setAvailability({ available: false, biometryType: "faceID", reason: "lockout" });
    const { result } = await renderHook(() => useBiometrics({ kit }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    let pendingResult: Promise<AuthResult> | undefined;
    await act(async () => {
      pendingResult = result.current.authenticateWithDeviceCredential(prompt);
    });
    expect(result.current.pending).toBe("authenticateWithDeviceCredential");
    setAvailability({ available: true, biometryType: "faceID" });
    await act(async () => {
      finish({ success: true });
      await pendingResult;
    });
    expect(kit.authenticateWithDeviceCredential).toHaveBeenCalledWith(prompt);
    expect(result.current.busy).toBe(false);
    await waitFor(() => expect(result.current.availability?.available).toBe(true));
    await expect(result.current.isDeviceCredentialAvailable()).resolves.toBe(true);
  });
});
