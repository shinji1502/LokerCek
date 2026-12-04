import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.lokercek.app',
  appName: 'LokerCek',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
};

export default config;
