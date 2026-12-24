import * as indexModule from "../index";
import {
  authenticate,
  authenticateWithDeviceCredential,
  cancel,
  createEnrollmentKey,
  deleteEnrollmentKey,
  getAvailability,
  isDeviceCredentialAvailable,
  isEnrollmentKeyValid,
} from "../index";

jest.mock("../NativeBiometricsKit", () => ({
  __esModule: true,
  default: {
    getAvailability: jest.fn(async () => ({ available: true, biometryType: "fingerprint" })),
    authenticate: jest.fn(async () => ({ success: false, reason: "fallback" })),
    isDeviceCredentialAvailable: jest.fn(async () => true),
    authenticateWithDeviceCredential: jest.fn(async () => ({ success: true })),
    cancel: jest.fn(),
    createEnrollmentKey: jest.fn(async () => ({ success: true })),
    isEnrollmentKeyValid: jest.fn(async () => true),
    deleteEnrollmentKey: jest.fn(async () => undefined),
  },
}));

const mockNative = jest.requireMock<{
  default: { cancel: jest.Mock; authenticate: jest.Mock; createEnrollmentKey: jest.Mock };
}>("../NativeBiometricsKit").default;

describe("public API", () => {
  it("routes through the native module", async () => {
    await expect(getAvailability()).resolves.toEqual({
      available: true,
      biometryType: "fingerprint",
    });
    await expect(authenticate({ title: "t", fallbackLabel: "f" })).resolves.toEqual({
      success: false,
      reason: "fallback",
    });
    expect(mockNative.authenticate).toHaveBeenCalledWith("t", "", "", "f", "strong", false);
    await expect(isDeviceCredentialAvailable()).resolves.toBe(true);
    await expect(authenticateWithDeviceCredential({ title: "t" })).resolves.toEqual({
      success: true,
    });
    await expect(createEnrollmentKey("app.key", { title: "t" })).resolves.toEqual({
      success: true,
    });
    expect(mockNative.createEnrollmentKey).toHaveBeenCalledWith("app.key", "t", "", "", "");
    await expect(isEnrollmentKeyValid("app.key")).resolves.toBe(true);
    await expect(deleteEnrollmentKey("app.key")).resolves.toBeUndefined();
    cancel();
    expect(mockNative.cancel).toHaveBeenCalled();
  });

  it("exposes a default object with the same functions", () => {
    expect(indexModule.default.authenticate).toBe(authenticate);
    expect(indexModule.default.getAvailability).toBe(getAvailability);
    expect(indexModule.default.isDeviceCredentialAvailable).toBe(isDeviceCredentialAvailable);
    expect(indexModule.default.authenticateWithDeviceCredential).toBe(
      authenticateWithDeviceCredential,
    );
    expect(indexModule.default.createEnrollmentKey).toBe(createEnrollmentKey);
  });
});
