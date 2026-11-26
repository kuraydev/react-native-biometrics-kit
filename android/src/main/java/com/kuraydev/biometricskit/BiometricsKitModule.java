package com.kuraydev.biometricskit;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import androidx.fragment.app.FragmentActivity;
import androidx.lifecycle.Lifecycle;

import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.LifecycleEventListener;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.UiThreadUtil;
import com.facebook.react.bridge.WritableMap;

import java.nio.charset.StandardCharsets;
import java.security.Key;
import java.security.KeyStore;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;

public class BiometricsKitModule extends NativeBiometricsKitSpec implements LifecycleEventListener {

  public static final String NAME = NativeBiometricsKitSpec.NAME;

  private static final String PREF_ENABLED = "enabled";
  private static final String PREF_ALIAS = "keyAlias";
  private static final String ALIAS_INFIX = ".key.";
  private static final String KEYSTORE = "AndroidKeyStore";
  private static final String TRANSFORMATION =
      KeyProperties.KEY_ALGORITHM_AES + "/" + KeyProperties.BLOCK_MODE_GCM + "/" + KeyProperties.ENCRYPTION_PADDING_NONE;
  private static final int KEY_AUTHENTICATORS = BiometricManager.Authenticators.BIOMETRIC_STRONG;
  private static final byte[] PROOF = "biometrics-kit".getBytes(StandardCharsets.UTF_8);

  private static final class Session {
    final Promise promise;
    @Nullable final String keyName;
    final AtomicBoolean settled = new AtomicBoolean(false);
    final long token;
    boolean negativeIsFallback;
    @Nullable String newAlias;
    @Nullable BiometricPrompt prompt;

    Session(Promise promise, @Nullable String keyName, long token) {
      this.promise = promise;
      this.keyName = keyName;
      this.token = token;
    }

    boolean creatingKey() {
      return keyName != null;
    }
  }

  private static final class Labels {
    final String title;
    final String subtitle;
    final String negative;
    final boolean negativeIsFallback;

    Labels(String title, String subtitle, String cancelLabel, String fallbackLabel) {
      this.title = AuthRules.isBlank(title) ? " " : title;
      this.subtitle = subtitle == null ? "" : subtitle;
      this.negative = AuthRules.negativeLabel(cancelLabel, fallbackLabel);
      this.negativeIsFallback = AuthRules.negativeIsFallback(fallbackLabel);
    }
  }

  private final Object lock = new Object();
  private final KeyGuard guard = new KeyGuard();
  @Nullable private Session session;

  public BiometricsKitModule(ReactApplicationContext reactContext) {
    super(reactContext);
    reactContext.addLifecycleEventListener(this);
  }

  private static WritableMap success() {
    WritableMap map = Arguments.createMap();
    map.putBoolean("success", true);
    return map;
  }

  private static WritableMap failure(String reason, @Nullable String message) {
    WritableMap map = Arguments.createMap();
    map.putBoolean("success", false);
    map.putString("reason", reason);
    if (message != null && !message.isEmpty()) {
      map.putString("message", message);
    }
    return map;
  }

  private static String describe(Throwable error) {
    String message = error.getMessage();
    return message == null || message.isEmpty() ? error.getClass().getSimpleName() : message;
  }

  private SharedPreferences prefs(String name) {
    return getReactApplicationContext().getSharedPreferences(name, Context.MODE_PRIVATE);
  }

  private static KeyStore keyStore() throws Exception {
    KeyStore store = KeyStore.getInstance(KEYSTORE);
    store.load(null);
    return store;
  }

  @Nullable
  private static SecretKey loadKey(String alias) throws Exception {
    Key key = keyStore().getKey(alias, null);
    return key instanceof SecretKey ? (SecretKey) key : null;
  }

  private static void deleteKey(@Nullable String alias) {
    if (alias == null) {
      return;
    }
    try {
      KeyStore store = keyStore();
      if (store.containsAlias(alias)) {
        store.deleteEntry(alias);
      }
    } catch (Exception ignored) {
    }
  }

  private static SecretKey generateKey(String alias) throws Exception {
    KeyGenParameterSpec.Builder builder =
        new KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .setUserAuthenticationRequired(true)
            .setInvalidatedByBiometricEnrollment(true);
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      builder.setUserAuthenticationParameters(0, KeyProperties.AUTH_BIOMETRIC_STRONG);
    }
    KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE);
    generator.init(builder.build());
    return generator.generateKey();
  }

  private static Cipher encryptCipher(SecretKey key) throws Exception {
    Cipher cipher = Cipher.getInstance(TRANSFORMATION);
    cipher.init(Cipher.ENCRYPT_MODE, key);
    return cipher;
  }

  private void clearKey(String name) {
    SharedPreferences prefs = prefs(name);
    deleteKey(prefs.getString(PREF_ALIAS, null));
    prefs.edit().remove(PREF_ENABLED).remove(PREF_ALIAS).commit();
  }

  private int status(int authenticators) {
    return BiometricManager.from(getReactApplicationContext()).canAuthenticate(authenticators);
  }

  private String biometryType(boolean hasHardware) {
    if (!hasHardware) {
      return "none";
    }
    PackageManager pm = getReactApplicationContext().getPackageManager();
    int count = 0;
    String type = "fingerprint";
    if (pm.hasSystemFeature(PackageManager.FEATURE_FINGERPRINT)) {
      count++;
      type = "fingerprint";
    }
    if (pm.hasSystemFeature(PackageManager.FEATURE_FACE)) {
      count++;
      type = "face";
    }
    if (pm.hasSystemFeature(PackageManager.FEATURE_IRIS)) {
      count++;
      type = "iris";
    }
    return count > 1 ? "multiple" : type;
  }

  @Nullable
  private Session begin(Promise promise, @Nullable String keyName) {
    synchronized (lock) {
      if (session != null) {
        return null;
      }
      session = new Session(promise, keyName, guard.current());
      return session;
    }
  }

  private void finish(Session current, WritableMap result) {
    if (!current.settled.compareAndSet(false, true)) {
      return;
    }
    synchronized (lock) {
      if (session == current) {
        session = null;
      }
    }
    if (current.creatingKey() && current.newAlias != null && !result.getBoolean("success")) {
      deleteKey(current.newAlias);
    }
    current.promise.resolve(result);
  }

  private void cancelSession(@Nullable Session current, String message) {
    if (current == null) {
      return;
    }
    guard.invalidate();
    UiThreadUtil.runOnUiThread(() -> {
      BiometricPrompt prompt = current.prompt;
      if (prompt != null) {
        try {
          prompt.cancelAuthentication();
        } catch (Exception ignored) {
        }
      }
      finish(current, failure("cancelled", message));
    });
  }

  @Nullable
  private Session currentSession() {
    synchronized (lock) {
      return session;
    }
  }

  @Override
  public void getAvailability(Promise promise) {
    try {
      BiometricManager manager = BiometricManager.from(getReactApplicationContext());
      int strong = manager.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_STRONG);
      WritableMap map = Arguments.createMap();
      if (strong == BiometricManager.BIOMETRIC_SUCCESS) {
        map.putBoolean("available", true);
        map.putString("biometryType", biometryType(true));
        promise.resolve(map);
        return;
      }
      int weak = manager.canAuthenticate(BiometricManager.Authenticators.BIOMETRIC_WEAK);
      String reason;
      boolean hasHardware = true;
      if (strong == BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED) {
        reason = "notEnrolled";
      } else if (weak == BiometricManager.BIOMETRIC_SUCCESS
          || weak == BiometricManager.BIOMETRIC_ERROR_NONE_ENROLLED) {
        reason = "weakOnly";
      } else if (strong == BiometricManager.BIOMETRIC_ERROR_NO_HARDWARE) {
        reason = "noHardware";
        hasHardware = false;
      } else {
        reason = "unknown";
      }
      map.putBoolean("available", false);
      map.putString("biometryType", biometryType(hasHardware));
      map.putString("reason", reason);
      promise.resolve(map);
    } catch (Exception error) {
      WritableMap map = Arguments.createMap();
      map.putBoolean("available", false);
      map.putString("biometryType", "none");
      map.putString("reason", "unknown");
      promise.resolve(map);
    }
  }

  @Override
  public void authenticate(
      String title,
      String subtitle,
      String cancelLabel,
      String fallbackLabel,
      String strength,
      boolean allowDeviceCredential,
      Promise promise) {
    int authenticators = AuthRules.authenticators(Build.VERSION.SDK_INT, "weak".equals(strength), allowDeviceCredential);
    if (authenticators == AuthRules.UNSUPPORTED) {
      promise.resolve(failure(
          "unsupported",
          "Strong biometrics with device credential fallback is not supported on Android 9 and 10"));
      return;
    }
    Session current = begin(promise, null);
    if (current == null) {
      promise.resolve(failure("busy", "Another biometric prompt is already in progress"));
      return;
    }
    try {
      int status = status(authenticators);
      String reason = AuthRules.reasonForStatus(status);
      if (reason != null) {
        finish(current, failure(reason, "Authentication is not available (" + status + ")"));
        return;
      }
      showPrompt(current, null, new Labels(title, subtitle, cancelLabel, fallbackLabel), authenticators, allowDeviceCredential);
    } catch (Exception error) {
      finish(current, failure("error", describe(error)));
    }
  }

  @Override
  public void cancel() {
    guard.invalidate();
    cancelSession(currentSession(), "Cancelled by the app");
  }

  @Override
  public void createEnrollmentKey(
      String name,
      String title,
      String subtitle,
      String cancelLabel,
      String fallbackLabel,
      Promise promise) {
    if (!AuthRules.isValidKeyName(name)) {
      promise.resolve(failure("error", "Invalid key name"));
      return;
    }
    Session current = begin(promise, name);
    if (current == null) {
      promise.resolve(failure("busy", "Another biometric prompt is already in progress"));
      return;
    }
    try {
      int status = status(KEY_AUTHENTICATORS);
      String reason = AuthRules.reasonForStatus(status);
      if (reason != null) {
        finish(current, failure(reason, "Strong biometrics are not available (" + status + ")"));
        return;
      }
      String alias = name + ALIAS_INFIX + UUID.randomUUID();
      current.newAlias = alias;
      Cipher cipher = encryptCipher(generateKey(alias));
      showPrompt(current, cipher, new Labels(title, subtitle, cancelLabel, fallbackLabel), KEY_AUTHENTICATORS, false);
    } catch (Exception error) {
      finish(current, failure("unavailable", describe(error)));
    }
  }

  @Override
  public void isEnrollmentKeyValid(String name, Promise promise) {
    try {
      if (!AuthRules.isValidKeyName(name)) {
        promise.resolve(false);
        return;
      }
      SharedPreferences prefs = prefs(name);
      boolean flag = prefs.getBoolean(PREF_ENABLED, false);
      String alias = prefs.getString(PREF_ALIAS, null);
      boolean hasKey = alias != null && keyStore().containsAlias(alias);
      if (flag && hasKey) {
        promise.resolve(keyStillUsable(name, alias));
        return;
      }
      if (flag || alias != null) {
        clearKey(name);
      }
      promise.resolve(false);
    } catch (Exception error) {
      promise.resolve(false);
    }
  }

  private boolean keyStillUsable(String name, String alias) {
    try {
      SecretKey key = loadKey(alias);
      if (key == null) {
        clearKey(name);
        return false;
      }
      encryptCipher(key);
      return true;
    } catch (Exception error) {
      if (KeyErrors.isInvalidation(error)) {
        clearKey(name);
        return false;
      }
      return true;
    }
  }

  @Override
  public void deleteEnrollmentKey(String name, Promise promise) {
    try {
      if (AuthRules.isValidKeyName(name)) {
        Session current = currentSession();
        if (current != null && name.equals(current.keyName)) {
          guard.invalidateAndRun(() -> clearKey(name));
          cancelSession(current, "The key was deleted");
        } else {
          guard.run(() -> clearKey(name));
        }
      }
    } catch (Exception ignored) {
    }
    promise.resolve(null);
  }

  private void showPrompt(
      Session current,
      @Nullable Cipher cipher,
      Labels labels,
      int authenticators,
      boolean allowDeviceCredential) {
    UiThreadUtil.runOnUiThread(() -> {
      if (current.settled.get()) {
        if (current.creatingKey()) {
          deleteKey(current.newAlias);
        }
        return;
      }
      try {
        Activity activity = getCurrentActivity();
        if (activity == null) {
          finish(current, failure("error", "No current activity"));
          return;
        }
        if (!(activity instanceof FragmentActivity)) {
          finish(current, failure("error", "The current activity is not a FragmentActivity"));
          return;
        }
        FragmentActivity fragmentActivity = (FragmentActivity) activity;
        if (fragmentActivity.isFinishing()
            || fragmentActivity.isDestroyed()
            || fragmentActivity.getSupportFragmentManager().isStateSaved()
            || !fragmentActivity.getLifecycle().getCurrentState().isAtLeast(Lifecycle.State.STARTED)) {
          finish(current, failure("cancelled", "The app is not in the foreground"));
          return;
        }
        BiometricPrompt.PromptInfo.Builder info = new BiometricPrompt.PromptInfo.Builder()
            .setTitle(labels.title)
            .setAllowedAuthenticators(authenticators)
            .setConfirmationRequired(false);
        if (AuthRules.usesNegativeButton(allowDeviceCredential)) {
          info.setNegativeButtonText(labels.negative);
          current.negativeIsFallback = labels.negativeIsFallback;
        }
        if (!labels.subtitle.isEmpty()) {
          info.setSubtitle(labels.subtitle);
        }
        BiometricPrompt prompt = new BiometricPrompt(
            fragmentActivity, ContextCompat.getMainExecutor(fragmentActivity), callbackFor(current));
        current.prompt = prompt;
        if (cipher == null) {
          prompt.authenticate(info.build());
        } else {
          prompt.authenticate(info.build(), new BiometricPrompt.CryptoObject(cipher));
        }
      } catch (Exception error) {
        finish(current, failure("error", describe(error)));
      }
    });
  }

  private BiometricPrompt.AuthenticationCallback callbackFor(Session current) {
    return new BiometricPrompt.AuthenticationCallback() {
      @Override
      public void onAuthenticationError(int errorCode, @NonNull CharSequence errString) {
        finish(current, failure(AuthRules.reasonForError(errorCode, current.negativeIsFallback), errString.toString()));
      }

      @Override
      public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result) {
        if (current.settled.get()) {
          return;
        }
        if (!current.creatingKey()) {
          finish(current, success());
          return;
        }
        try {
          BiometricPrompt.CryptoObject crypto = result.getCryptoObject();
          Cipher cipher = crypto == null ? null : crypto.getCipher();
          if (cipher == null) {
            finish(current, failure("error", "The biometric result had no crypto object"));
            return;
          }
          cipher.doFinal(PROOF);
        } catch (Exception error) {
          finish(current, failure("error", describe(error)));
          return;
        }
        String name = current.keyName;
        boolean[] saved = new boolean[] {false};
        boolean committed = guard.runIfCurrent(current.token, () -> {
          SharedPreferences prefs = prefs(name);
          String previous = prefs.getString(PREF_ALIAS, null);
          saved[0] = prefs.edit()
              .putBoolean(PREF_ENABLED, true)
              .putString(PREF_ALIAS, current.newAlias)
              .commit();
          if (saved[0]) {
            if (previous != null && !previous.equals(current.newAlias)) {
              deleteKey(previous);
            }
            current.newAlias = null;
          }
        });
        if (!committed) {
          finish(current, failure("cancelled", "The key request was cancelled or superseded"));
          return;
        }
        if (!saved[0]) {
          finish(current, failure("error", "Could not save the key state"));
          return;
        }
        finish(current, success());
      }

      @Override
      public void onAuthenticationFailed() {
      }
    };
  }

  @Override
  public void onHostResume() {
  }

  @Override
  public void onHostPause() {
  }

  @Override
  public void onHostDestroy() {
    cancelSession(currentSession(), "The activity was destroyed");
  }

  @Override
  public void invalidate() {
    getReactApplicationContext().removeLifecycleEventListener(this);
    cancelSession(currentSession(), "The module was invalidated");
    super.invalidate();
  }
}
