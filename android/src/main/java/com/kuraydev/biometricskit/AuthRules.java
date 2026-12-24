package com.kuraydev.biometricskit;

import android.app.Activity;

import androidx.annotation.Nullable;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;

import java.util.regex.Pattern;

final class AuthRules {

  static final int UNSUPPORTED = -1;
  static final String DEFAULT_NEGATIVE_LABEL = "Cancel";
  static final String PREF_ENABLED = "enabled";
  static final String PREF_ALIAS = "keyAlias";

  static final int CREDENTIAL_REQUEST_BASE = 0xB100;
  static final int CREDENTIAL_REQUEST_COUNT = 0x100;

  private static final Pattern KEY_NAME = Pattern.compile("^[A-Za-z0-9._-]{1,128}$");

  private AuthRules() {}

  static boolean isValidKeyName(@Nullable String name) {
    return name != null && KEY_NAME.matcher(name).matches();
  }

  static String keyAlias(String name, String id) {
    return name + ".key." + id;
  }

  static int authenticators(int sdk, boolean weak, boolean allowDeviceCredential) {
    int biometric = weak
        ? BiometricManager.Authenticators.BIOMETRIC_WEAK
        : BiometricManager.Authenticators.BIOMETRIC_STRONG;
    if (!allowDeviceCredential) {
      return biometric;
    }
    if (!weak && sdk >= 28 && sdk <= 29) {
      return UNSUPPORTED;
    }
    return biometric | BiometricManager.Authenticators.DEVICE_CREDENTIAL;
  }

  static boolean usesKeyguardForCredential(int sdk) {
    return sdk < 30;
  }

  static int credentialRequestCode(int sequence) {
    return CREDENTIAL_REQUEST_BASE + Math.floorMod(sequence, CREDENTIAL_REQUEST_COUNT);
  }

  @Nullable
  static String reasonForCredentialResult(int resultCode) {
    return resultCode == Activity.RESULT_OK ? null : "cancelled";
  }

  static boolean usesNegativeButton(boolean allowDeviceCredential) {
    return !allowDeviceCredential;
  }

  static boolean negativeIsFallback(@Nullable String fallbackLabel) {
    return !isBlank(fallbackLabel);
  }

  static String negativeLabel(@Nullable String cancelLabel, @Nullable String fallbackLabel) {
    if (!isBlank(fallbackLabel)) {
      return fallbackLabel;
    }
    if (!isBlank(cancelLabel)) {
      return cancelLabel;
    }
    return DEFAULT_NEGATIVE_LABEL;
  }

  @Nullable
  static String reasonForStatus(int status) {
    switch (status) {
      case BiometricManager.BIOMETRIC_SUCCESS:
        return null;
      case BiometricManager.BIOMETRIC_ERROR_UNSUPPORTED:
        return "unsupported";
      case BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED:
      case BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE:
      case BiometricManager.BIOMETRIC_ERROR_HW_UNAVAILABLE:
      case BiometricManager.BIOMETRIC_ERROR_SECURITY_UPDATE_REQUIRED:
      case BiometricManager.BIOMETRIC_STATUS_UNKNOWN:
      default:
        return "unavailable";
    }
  }

  static String reasonForError(int errorCode, boolean negativeIsFallback) {
    switch (errorCode) {
      case BiometricPrompt.ERROR_NEGATIVE_BUTTON:
        return negativeIsFallback ? "fallback" : "cancelled";
      case BiometricPrompt.ERROR_USER_CANCELED:
      case BiometricPrompt.ERROR_CANCELED:
      case BiometricPrompt.ERROR_TIMEOUT:
        return "cancelled";
      case BiometricPrompt.ERROR_LOCKOUT:
      case BiometricPrompt.ERROR_LOCKOUT_PERMANENT:
        return "lockout";
      case BiometricPrompt.ERROR_NO_BIOMETRICS:
      case BiometricPrompt.ERROR_HW_NOT_PRESENT:
      case BiometricPrompt.ERROR_HW_UNAVAILABLE:
      case BiometricPrompt.ERROR_NO_DEVICE_CREDENTIAL:
      case BiometricPrompt.ERROR_SECURITY_UPDATE_REQUIRED:
        return "unavailable";
      default:
        return "error";
    }
  }

  static boolean isBlank(@Nullable String value) {
    return value == null || value.trim().isEmpty();
  }
}
