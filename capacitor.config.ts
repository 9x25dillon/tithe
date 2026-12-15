import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.thetithe.app',
  appName: 'The Tithe',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#0b0714',
  },
};

export default config;
