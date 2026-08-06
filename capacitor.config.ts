import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'pt.fpf.delegado',
  appName: 'Delegado FPF',
  webDir: 'dist',
  plugins: {
    SplashScreen: {
      launchShowDuration: 500,
      backgroundColor: '#FFFFFFFF',
      androidScaleType: 'CENTER_INSIDE',
      showSpinner: false,
    },
  },
};

export default config;
