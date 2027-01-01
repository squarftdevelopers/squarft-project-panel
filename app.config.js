import 'dotenv/config';

const googleMapsApiKey =
  process.env.GOOGLE_MAPS_API_KEY ||
  process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;

// react-native-maps reads this value from AndroidManifest.xml at native build
// time. Failing here prevents Expo from producing a development build that can
// only crash later when the map screen is opened.
if (!googleMapsApiKey) {
  throw new Error(
    'Google Maps API key is missing. Set GOOGLE_MAPS_API_KEY or EXPO_PUBLIC_GOOGLE_MAPS_API_KEY before building the app.'
  );
}

export default {
  name: 'Project Partner',
  slug: 'squarft-project-panel',
  version: '1.0.0',
  orientation: 'portrait',

  icon: './assets/icons/app-icon.png',

  scheme: 'squarftprojectpanel',

  userInterfaceStyle: 'automatic',

  ios: {
    icon: './assets/icons/app-icon-ios.png',
    supportsTablet: true,
    bundleIdentifier: 'com.squarft.projectpanel',

    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
    },
  },

  android: {
    package: 'com.squarft.projectpanel',

    adaptiveIcon: {
      foregroundImage: './assets/icons/app-icon.png',
      backgroundColor: '#E6F4FE',
    },

    googleServicesFile: './google-services.json',

    softwareKeyboardLayoutMode: 'resize',
    predictiveBackGestureEnabled: false,
  },

  web: {
    output: 'static',
    favicon: './assets/icons/app-icon.png',
    bundler: 'metro',
  },

  plugins: [
    ['react-native-share', { ios: ['whatsapp'], android: ['com.whatsapp'] }],
    'expo-router',
    'expo-asset',
    [
      'react-native-maps',
      {
        iosGoogleMapsApiKey: googleMapsApiKey,
        androidGoogleMapsApiKey: googleMapsApiKey,
      },
    ],
    'expo-font',
    'expo-web-browser',

    [
      'expo-location',
      {
        locationAlwaysAndWhenInUsePermission:
          'Allow Project Partner to use your location to auto-fill the project address.',

        locationWhenInUsePermission:
          'Allow Project Partner to use your location to auto-fill the project address.',
      },
    ],

    [
      'expo-splash-screen',
      {
        image: './assets/icons/app-icon-internal.png',
        resizeMode: 'contain',
        imageWidth: 200,
        backgroundColor: '#4A43EC',

        dark: {
          backgroundColor: '#4A43EC',
        },
      },
    ],

    [
      'expo-notifications',
      {
        icon: './assets/icons/notification-icon.png',
        color: '#4A43EC',
        defaultChannel: 'project-panel-alerts',
      },
    ],

    [
      'expo-image-picker',
      {
        photosPermission:
          'Allow Project Partner to access your photos to upload KYC documents.',

        cameraPermission:
          'Allow Project Partner to access your camera to take a KYC selfie.',
      },
    ],
  ],

  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },

  extra: {
    router: {},

    "eas": {
      "projectId": "d658f5e1-f76c-46a8-98d5-ce9cb73f0a38"
    },

    googleMapsApiKey,
  },

  updates: {
    url: 'https://u.expo.dev/d658f5e1-f76c-46a8-98d5-ce9cb73f0a38',
  },

  runtimeVersion: {
    policy: 'fingerprint',
  },
  owner: 'squarft-team',
};
