// The Android app is this website in a Capacitor shell (apps/app). These are the few differences.
interface Shell {
  Plugins?: { GoogleSignIn?: { signIn: (options: { clientId: string }) => Promise<{ credential?: string }> } };
}

export const inApp = () => typeof navigator !== 'undefined' && navigator.userAgent.includes('CIMIndiaApp');

export const nativeGoogle = () => (window as unknown as { Capacitor?: Shell }).Capacitor?.Plugins?.GoogleSignIn;
