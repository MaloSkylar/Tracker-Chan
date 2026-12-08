import * as LocalAuthentication from 'expo-local-authentication';

export type LockKind = 'face' | 'fingerprint' | 'passcode' | 'none';

/** What the phone can unlock with. 'passcode' means no biometrics, but the device passcode works. */
export async function lockKind(): Promise<LockKind> {
  const level = await LocalAuthentication.getEnrolledLevelAsync();
  if (level === LocalAuthentication.SecurityLevel.NONE) return 'none';
  const types = await LocalAuthentication.supportedAuthenticationTypesAsync();
  if (level !== LocalAuthentication.SecurityLevel.SECRET) {
    if (types.includes(LocalAuthentication.AuthenticationType.FACIAL_RECOGNITION)) return 'face';
    if (types.includes(LocalAuthentication.AuthenticationType.FINGERPRINT)) return 'fingerprint';
  }
  return 'passcode';
}

/** Face ID / fingerprint first; the system offers the device passcode if that fails or isn't set up. */
export async function unlock(prompt: string, passcodeLabel: string): Promise<boolean> {
  const res = await LocalAuthentication.authenticateAsync({
    promptMessage: prompt,
    fallbackLabel: passcodeLabel,
    disableDeviceFallback: false,
  });
  return res.success;
}
