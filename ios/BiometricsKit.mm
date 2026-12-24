#import "BiometricsKit.h"

#import <LocalAuthentication/LocalAuthentication.h>
#import <Security/Security.h>

static NSString *const BKKeychainAccount = @"policyDomainState";
static NSString *const BKEnabledSuffix = @".enabled";
static const LAPolicy BKBiometricPolicy = LAPolicyDeviceOwnerAuthenticationWithBiometrics;

static NSDictionary *BKSuccess(void)
{
  return @{@"success" : @YES};
}

static NSDictionary *BKFailure(NSString *reason, NSString *message)
{
  if (message.length == 0) {
    return @{@"success" : @NO, @"reason" : reason};
  }
  return @{@"success" : @NO, @"reason" : reason, @"message" : message};
}

static BOOL BKValidName(NSString *name)
{
  if (name.length == 0 || name.length > 128) {
    return NO;
  }
  NSCharacterSet *allowed = [NSCharacterSet
      characterSetWithCharactersInString:@"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789._-"];
  return [name rangeOfCharacterFromSet:allowed.invertedSet].location == NSNotFound;
}

static NSString *BKBiometryTypeName(LAContext *context)
{
  LABiometryType type = context.biometryType;
  if (type == LABiometryTypeFaceID) {
    return @"faceID";
  }
  if (type == LABiometryTypeTouchID) {
    return @"touchID";
  }
  if (@available(iOS 17.0, *)) {
    if (type == LABiometryTypeOpticID) {
      return @"opticID";
    }
  }
  return @"none";
}

static NSDictionary *BKFailureFromError(NSError *error)
{
  NSString *message = error.localizedDescription;
  if (![error.domain isEqualToString:LAErrorDomain]) {
    return BKFailure(@"error", message);
  }
  switch (error.code) {
    case LAErrorUserCancel:
    case LAErrorSystemCancel:
    case LAErrorAppCancel:
    case LAErrorInvalidContext:
      return BKFailure(@"cancelled", message);
    case LAErrorUserFallback:
      return BKFailure(@"fallback", message);
    case LAErrorAuthenticationFailed:
      return BKFailure(@"failed", message);
    case LAErrorBiometryLockout:
      return BKFailure(@"lockout", message);
    case LAErrorBiometryNotAvailable:
    case LAErrorBiometryNotEnrolled:
    case LAErrorPasscodeNotSet:
      return BKFailure(@"unavailable", message);
    default:
      return BKFailure(@"error", message);
  }
}

static NSDictionary *BKKeychainQuery(NSString *name)
{
  return @{
    (__bridge id)kSecClass : (__bridge id)kSecClassGenericPassword,
    (__bridge id)kSecAttrService : name,
    (__bridge id)kSecAttrAccount : BKKeychainAccount,
  };
}

static NSString *BKEnabledKey(NSString *name)
{
  return [name stringByAppendingString:BKEnabledSuffix];
}

static NSData *BKReadStoredState(NSString *name, OSStatus *outStatus)
{
  NSMutableDictionary *query = [BKKeychainQuery(name) mutableCopy];
  query[(__bridge id)kSecReturnData] = @YES;
  query[(__bridge id)kSecMatchLimit] = (__bridge id)kSecMatchLimitOne;
  CFTypeRef result = NULL;
  OSStatus status = SecItemCopyMatching((__bridge CFDictionaryRef)query, &result);
  if (outStatus != NULL) {
    *outStatus = status;
  }
  if (status != errSecSuccess || result == NULL) {
    if (result != NULL) {
      CFRelease(result);
    }
    return nil;
  }
  id object = CFBridgingRelease(result);
  if (![object isKindOfClass:[NSData class]] || [(NSData *)object length] == 0) {
    return nil;
  }
  return object;
}

static BOOL BKWriteStoredState(NSString *name, NSData *state)
{
  SecItemDelete((__bridge CFDictionaryRef)BKKeychainQuery(name));
  NSMutableDictionary *item = [BKKeychainQuery(name) mutableCopy];
  item[(__bridge id)kSecValueData] = state;
  item[(__bridge id)kSecAttrAccessible] = (__bridge id)kSecAttrAccessibleWhenUnlockedThisDeviceOnly;
  return SecItemAdd((__bridge CFDictionaryRef)item, NULL) == errSecSuccess;
}

static void BKClearKey(NSString *name)
{
  SecItemDelete((__bridge CFDictionaryRef)BKKeychainQuery(name));
  [[NSUserDefaults standardUserDefaults] removeObjectForKey:BKEnabledKey(name)];
}

static BOOL BKEnabledFlag(NSString *name)
{
  return [[NSUserDefaults standardUserDefaults] boolForKey:BKEnabledKey(name)];
}

static NSData *BKDomainState(LAContext *context)
{
#pragma clang diagnostic push
#pragma clang diagnostic ignored "-Wdeprecated-declarations"
  NSData *state = context.evaluatedPolicyDomainState;
#pragma clang diagnostic pop
  return state.length > 0 ? state : nil;
}

static NSString *BKLocalizedReason(NSString *title, NSString *subtitle)
{
  if (subtitle.length > 0 && title.length > 0) {
    return [NSString stringWithFormat:@"%@\n%@", title, subtitle];
  }
  if (title.length > 0) {
    return title;
  }
  return subtitle.length > 0 ? subtitle : @" ";
}

static LAContext *BKMakeContext(NSString *cancelLabel, NSString *fallbackLabel, BOOL allowDeviceCredential)
{
  LAContext *context = [LAContext new];
  if (fallbackLabel.length > 0) {
    context.localizedFallbackTitle = fallbackLabel;
  } else if (!allowDeviceCredential) {
    context.localizedFallbackTitle = @"";
  }
  if (cancelLabel.length > 0) {
    context.localizedCancelTitle = cancelLabel;
  }
  return context;
}

@implementation BiometricsKit {
  LAContext *_activeContext;
  NSString *_activeKeyName;
  NSUInteger _generation;
}

RCT_EXPORT_MODULE()

+ (BOOL)requiresMainQueueSetup
{
  return NO;
}

- (std::shared_ptr<facebook::react::TurboModule>)getTurboModule:
    (const facebook::react::ObjCTurboModule::InitParams &)params
{
  return std::make_shared<facebook::react::NativeBiometricsKitSpecJSI>(params);
}

- (BOOL)beginPrompt:(LAContext *)context keyName:(NSString *)keyName
{
  @synchronized(self) {
    if (_activeContext != nil) {
      return NO;
    }
    _activeContext = context;
    _activeKeyName = [keyName copy];
    return YES;
  }
}

- (void)endPrompt:(LAContext *)context
{
  @synchronized(self) {
    if (_activeContext == context) {
      _activeContext = nil;
      _activeKeyName = nil;
    }
  }
}

- (NSUInteger)currentGeneration
{
  @synchronized(self) {
    return _generation;
  }
}

- (void)getAvailability:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  @try {
    LAContext *context = [LAContext new];
    NSError *error = nil;
    BOOL available = [context canEvaluatePolicy:BKBiometricPolicy error:&error];
    NSString *biometryType = BKBiometryTypeName(context);
    if (available) {
      resolve(@{@"available" : @YES, @"biometryType" : biometryType});
      return;
    }
    NSString *reason = @"unknown";
    switch (error.code) {
      case LAErrorBiometryNotEnrolled:
      case LAErrorPasscodeNotSet:
        reason = @"notEnrolled";
        break;
      case LAErrorBiometryLockout:
        reason = @"lockout";
        break;
      case LAErrorBiometryNotAvailable:
        reason = [biometryType isEqualToString:@"none"] ? @"noHardware" : @"unknown";
        break;
      default:
        break;
    }
    resolve(@{@"available" : @NO, @"biometryType" : biometryType, @"reason" : reason});
  } @catch (NSException *exception) {
    resolve(@{@"available" : @NO, @"biometryType" : @"none", @"reason" : @"unknown"});
  }
}

- (void)authenticate:(NSString *)title
                 subtitle:(NSString *)subtitle
              cancelLabel:(NSString *)cancelLabel
            fallbackLabel:(NSString *)fallbackLabel
                 strength:(NSString *)strength
    allowDeviceCredential:(BOOL)allowDeviceCredential
                  resolve:(RCTPromiseResolveBlock)resolve
                   reject:(RCTPromiseRejectBlock)reject
{
  @try {
    LAPolicy policy = allowDeviceCredential ? LAPolicyDeviceOwnerAuthentication : BKBiometricPolicy;
    LAContext *context = BKMakeContext(cancelLabel, fallbackLabel, allowDeviceCredential);
    NSError *error = nil;
    if (![context canEvaluatePolicy:policy error:&error]) {
      resolve(BKFailureFromError(error));
      return;
    }
    if (![self beginPrompt:context keyName:nil]) {
      resolve(BKFailure(@"busy", @"Another biometric prompt is already in progress"));
      return;
    }
    __weak BiometricsKit *weakSelf = self;
    [context evaluatePolicy:policy
            localizedReason:BKLocalizedReason(title, subtitle)
                      reply:^(BOOL success, NSError *_Nullable evaluateError) {
                        [weakSelf endPrompt:context];
                        resolve(success ? BKSuccess() : BKFailureFromError(evaluateError));
                      }];
  } @catch (NSException *exception) {
    resolve(BKFailure(@"error", exception.reason));
  }
}

- (void)isDeviceCredentialAvailable:(RCTPromiseResolveBlock)resolve reject:(RCTPromiseRejectBlock)reject
{
  @try {
    resolve(@([[LAContext new] canEvaluatePolicy:LAPolicyDeviceOwnerAuthentication error:nil]));
  } @catch (NSException *exception) {
    resolve(@NO);
  }
}

- (void)authenticateWithDeviceCredential:(NSString *)title
                                subtitle:(NSString *)subtitle
                             cancelLabel:(NSString *)cancelLabel
                                 resolve:(RCTPromiseResolveBlock)resolve
                                  reject:(RCTPromiseRejectBlock)reject
{
  @try {
    LAContext *context = BKMakeContext(cancelLabel, @"", YES);
    NSError *error = nil;
    if (![context canEvaluatePolicy:LAPolicyDeviceOwnerAuthentication error:&error]) {
      resolve(BKFailureFromError(error));
      return;
    }
    id accessControl = CFBridgingRelease(SecAccessControlCreateWithFlags(
        kCFAllocatorDefault,
        kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly,
        kSecAccessControlDevicePasscode,
        NULL));
    if (accessControl == nil) {
      resolve(BKFailure(@"error", @"Could not create the passcode access control"));
      return;
    }
    if (![self beginPrompt:context keyName:nil]) {
      resolve(BKFailure(@"busy", @"Another biometric prompt is already in progress"));
      return;
    }
    __weak BiometricsKit *weakSelf = self;
    [context evaluateAccessControl:(__bridge SecAccessControlRef)accessControl
                         operation:LAAccessControlOperationUseItem
                   localizedReason:BKLocalizedReason(title, subtitle)
                             reply:^(BOOL success, NSError *_Nullable evaluateError) {
                               [weakSelf endPrompt:context];
                               resolve(success ? BKSuccess() : BKFailureFromError(evaluateError));
                             }];
  } @catch (NSException *exception) {
    resolve(BKFailure(@"error", exception.reason));
  }
}

- (void)cancelActivePrompt
{
  LAContext *context = nil;
  @synchronized(self) {
    _generation += 1;
    context = _activeContext;
  }
  [context invalidate];
}

- (void)cancel
{
  [self cancelActivePrompt];
}

- (void)invalidate
{
  [self cancelActivePrompt];
}

- (NSDictionary *)commitKey:(NSString *)name state:(NSData *)state generation:(NSUInteger)generation
{
  @synchronized(self) {
    if (generation != _generation) {
      return BKFailure(@"cancelled", @"The key request was cancelled or superseded");
    }
    if (!BKWriteStoredState(name, state)) {
      return BKFailure(@"error", @"Could not store the biometric enrollment state");
    }
    [[NSUserDefaults standardUserDefaults] setBool:YES forKey:BKEnabledKey(name)];
    return BKSuccess();
  }
}

- (void)createEnrollmentKey:(NSString *)name
                      title:(NSString *)title
                   subtitle:(NSString *)subtitle
                cancelLabel:(NSString *)cancelLabel
              fallbackLabel:(NSString *)fallbackLabel
                    resolve:(RCTPromiseResolveBlock)resolve
                     reject:(RCTPromiseRejectBlock)reject
{
  @try {
    if (!BKValidName(name)) {
      resolve(BKFailure(@"error", @"Invalid key name"));
      return;
    }
    LAContext *context = BKMakeContext(cancelLabel, fallbackLabel, NO);
    NSError *error = nil;
    if (![context canEvaluatePolicy:BKBiometricPolicy error:&error]) {
      resolve(BKFailureFromError(error));
      return;
    }
    if (![self beginPrompt:context keyName:name]) {
      resolve(BKFailure(@"busy", @"Another biometric prompt is already in progress"));
      return;
    }
    NSUInteger generation = [self currentGeneration];
    __weak BiometricsKit *weakSelf = self;
    [context evaluatePolicy:BKBiometricPolicy
            localizedReason:BKLocalizedReason(title, subtitle)
                      reply:^(BOOL success, NSError *_Nullable evaluateError) {
                        BiometricsKit *strongSelf = weakSelf;
                        [strongSelf endPrompt:context];
                        if (!success) {
                          resolve(BKFailureFromError(evaluateError));
                          return;
                        }
                        NSData *state = BKDomainState(context);
                        if (state == nil) {
                          resolve(BKFailure(@"error", @"Biometric enrollment state is unavailable"));
                          return;
                        }
                        if (strongSelf == nil) {
                          resolve(BKFailure(@"cancelled", @"The module was released"));
                          return;
                        }
                        resolve([strongSelf commitKey:name state:state generation:generation]);
                      }];
  } @catch (NSException *exception) {
    resolve(BKFailure(@"error", exception.reason));
  }
}

- (BOOL)clearIfEnrollmentChanged:(NSString *)name stored:(NSData *)stored
{
  LAContext *context = [LAContext new];
  NSError *error = nil;
  BOOL changed = NO;
  if ([context canEvaluatePolicy:BKBiometricPolicy error:&error]) {
    NSData *current = BKDomainState(context);
    changed = current != nil && ![current isEqualToData:stored];
  } else {
    changed = error.code == LAErrorBiometryNotEnrolled;
  }
  if (changed) {
    BKClearKey(name);
  }
  return changed;
}

- (void)isEnrollmentKeyValid:(NSString *)name
                     resolve:(RCTPromiseResolveBlock)resolve
                      reject:(RCTPromiseRejectBlock)reject
{
  @try {
    if (!BKValidName(name)) {
      resolve(@NO);
      return;
    }
    BOOL flag = BKEnabledFlag(name);
    OSStatus status = errSecSuccess;
    NSData *state = BKReadStoredState(name, &status);
    if (flag && state != nil) {
      resolve(@(![self clearIfEnrollmentChanged:name stored:state]));
      return;
    }
    if (status == errSecInteractionNotAllowed) {
      resolve(@NO);
      return;
    }
    if (flag || state != nil) {
      BKClearKey(name);
    }
    resolve(@NO);
  } @catch (NSException *exception) {
    resolve(@NO);
  }
}

- (void)deleteEnrollmentKey:(NSString *)name
                    resolve:(RCTPromiseResolveBlock)resolve
                     reject:(RCTPromiseRejectBlock)reject
{
  @try {
    if (BKValidName(name)) {
      LAContext *context = nil;
      @synchronized(self) {
        if (_activeKeyName != nil && [_activeKeyName isEqualToString:name]) {
          _generation += 1;
          context = _activeContext;
        }
        BKClearKey(name);
      }
      [context invalidate];
    }
  } @catch (NSException *exception) {
  }
  resolve(nil);
}

@end
