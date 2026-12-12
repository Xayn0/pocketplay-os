import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'dev.xayn0.pocketplay',
  appName: 'PocketPlay OS',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
