package com.kuraydev.biometricskit;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.app.Activity;

import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;

import org.junit.Test;

public class AuthRulesTest {

  private static final int STRONG = BiometricManager.Authenticators.BIOMETRIC_STRONG;
  private static final int WEAK = BiometricManager.Authenticators.BIOMETRIC_WEAK;
  private static final int CREDENTIAL = BiometricManager.Authenticators.DEVICE_CREDENTIAL;

  @Test
  public void keyStorageMatchesBiometricGateLayout() {
    String gate = "com.kuraydev.biometricgate";
    assertTrue(AuthRules.isValidKeyName(gate));
    assertEquals("com.kuraydev.biometricgate.key.abc", AuthRules.keyAlias(gate, "abc"));
    assertEquals("enabled", AuthRules.PREF_ENABLED);
    assertEquals("keyAlias", AuthRules.PREF_ALIAS);
  }

  @Test
  public void biometricOnlyIsAllowedOnEveryLevel() {
    for (int sdk = 24; sdk <= 36; sdk++) {
      assertEquals(STRONG, AuthRules.authenticators(sdk, false, false));
      assertEquals(WEAK, AuthRules.authenticators(sdk, true, false));
    }
  }

  @Test
  public void weakWithDeviceCredentialIsAllowedOnEveryLevel() {
    for (int sdk = 24; sdk <= 36; sdk++) {
      assertEquals(WEAK | CREDENTIAL, AuthRules.authenticators(sdk, true, true));
    }
  }

  @Test
  public void strongWithDeviceCredentialIsUnsupportedOnApi28And29() {
    assertEquals(AuthRules.UNSUPPORTED, AuthRules.authenticators(28, false, true));
    assertEquals(AuthRules.UNSUPPORTED, AuthRules.authenticators(29, false, true));
  }

  @Test
  public void strongWithDeviceCredentialIsAllowedElsewhere() {
    assertEquals(STRONG | CREDENTIAL, AuthRules.authenticators(24, false, true));
    assertEquals(STRONG | CREDENTIAL, AuthRules.authenticators(27, false, true));
    assertEquals(STRONG | CREDENTIAL, AuthRules.authenticators(30, false, true));
    assertEquals(STRONG | CREDENTIAL, AuthRules.authenticators(35, false, true));
  }

  @Test
  public void deviceCredentialAloneUsesKeyguardBelowApi30() {
    for (int sdk = 24; sdk <= 29; sdk++) {
      assertTrue(AuthRules.usesKeyguardForCredential(sdk));
    }
    for (int sdk = 30; sdk <= 36; sdk++) {
      assertFalse(AuthRules.usesKeyguardForCredential(sdk));
    }
  }

  @Test
  public void keyguardResultMapsToReasons() {
    assertNull(AuthRules.reasonForCredentialResult(Activity.RESULT_OK));
    assertEquals("cancelled", AuthRules.reasonForCredentialResult(Activity.RESULT_CANCELED));
    assertEquals("cancelled", AuthRules.reasonForCredentialResult(Activity.RESULT_FIRST_USER));
  }

  @Test
  public void keyguardRequestCodesChangePerPromptAndStayIn16Bits() {
    assertTrue(AuthRules.credentialRequestCode(0) != AuthRules.credentialRequestCode(1));
    for (int sequence : new int[] {0, 1, 255, 256, Integer.MAX_VALUE, Integer.MIN_VALUE, -1}) {
      int code = AuthRules.credentialRequestCode(sequence);
      assertTrue(code >= AuthRules.CREDENTIAL_REQUEST_BASE);
      assertTrue(code <= 0xFFFF);
    }
  }

  @Test
  public void negativeButtonOnlyWithoutDeviceCredential() {
    assertTrue(AuthRules.usesNegativeButton(false));
    assertFalse(AuthRules.usesNegativeButton(true));
  }

  @Test
  public void negativeLabelPrefersFallbackThenCancel() {
    assertEquals("Use PIN", AuthRules.negativeLabel("Close", "Use PIN"));
    assertEquals("Close", AuthRules.negativeLabel("Close", ""));
    assertEquals("Close", AuthRules.negativeLabel("Close", null));
    assertEquals(AuthRules.DEFAULT_NEGATIVE_LABEL, AuthRules.negativeLabel(" ", ""));
    assertTrue(AuthRules.negativeIsFallback("Use PIN"));
    assertFalse(AuthRules.negativeIsFallback(""));
  }

  @Test
  public void negativeButtonMapsToFallbackOnlyWhenLabelledAsFallback() {
    assertEquals("fallback", AuthRules.reasonForError(BiometricPrompt.ERROR_NEGATIVE_BUTTON, true));
    assertEquals("cancelled", AuthRules.reasonForError(BiometricPrompt.ERROR_NEGATIVE_BUTTON, false));
  }

  @Test
  public void promptErrorsMapToReasons() {
    assertEquals("cancelled", AuthRules.reasonForError(BiometricPrompt.ERROR_USER_CANCELED, false));
    assertEquals("cancelled", AuthRules.reasonForError(BiometricPrompt.ERROR_CANCELED, false));
    assertEquals("lockout", AuthRules.reasonForError(BiometricPrompt.ERROR_LOCKOUT, false));
    assertEquals("lockout", AuthRules.reasonForError(BiometricPrompt.ERROR_LOCKOUT_PERMANENT, false));
    assertEquals("unavailable", AuthRules.reasonForError(BiometricPrompt.ERROR_NO_BIOMETRICS, false));
    assertEquals("unavailable", AuthRules.reasonForError(BiometricPrompt.ERROR_NO_DEVICE_CREDENTIAL, false));
    assertEquals("error", AuthRules.reasonForError(BiometricPrompt.ERROR_VENDOR, false));
  }

  @Test
  public void statusMapsToReasons() {
    assertNull(AuthRules.reasonForStatus(BiometricManager.BIOMETRIC_SUCCESS));
    assertEquals("unsupported", AuthRules.reasonForStatus(BiometricManager.BIOMETRIC_ERROR_UNSUPPORTED));
    assertEquals("unavailable", AuthRules.reasonForStatus(BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED));
    assertEquals("unavailable", AuthRules.reasonForStatus(BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE));
  }

  @Test
  public void keyNamesAreRestricted() {
    assertTrue(AuthRules.isValidKeyName("com.kuraydev.biometricgate"));
    assertTrue(AuthRules.isValidKeyName("my_app-key.v2"));
    assertFalse(AuthRules.isValidKeyName(""));
    assertFalse(AuthRules.isValidKeyName(null));
    assertFalse(AuthRules.isValidKeyName("../prefs"));
    assertFalse(AuthRules.isValidKeyName("a b"));
    assertFalse(AuthRules.isValidKeyName(new String(new char[129]).replace('\0', 'a')));
  }
}
