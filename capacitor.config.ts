import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'dev.xayn0.pocketplay',
  appName: 'PocketPlay OS',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    // Never expose the WebView (and the App Vault in its storage) to chrome://inspect.
    webContentsDebuggingEnabled: false,
  },
};

export default config;
