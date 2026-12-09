/* global jest */

jest.mock('@react-native-firebase/analytics', () => ({
  getAnalytics: () => ({ logEvent: jest.fn().mockResolvedValue(undefined) }),
}));

jest.mock('react-native-toast-message', () => {
  return {
    __esModule: true,
    default: Object.assign(() => null, { show: jest.fn(), hide: jest.fn() }),
  };
});

jest.mock('react-native-purchases', () => ({
  __esModule: true,
  LOG_LEVEL: { DEBUG: 'DEBUG' },
  default: {
    isConfigured: jest.fn(() => Promise.resolve(false)),
    configure: jest.fn(),
    setLogLevel: jest.fn(),
    getOfferings: jest.fn(),
  },
}));

jest.mock('react-native-purchases-ui', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { Paywall: props => React.createElement(View, props) },
  };
});

jest.mock('react-native-purchases', () => ({
  __esModule: true,
  LOG_LEVEL: { DEBUG: 'DEBUG' },
  default: {
    isConfigured: jest.fn(() => Promise.resolve(false)),
    configure: jest.fn(),
    setLogLevel: jest.fn(),
    getOfferings: jest.fn(),
  },
}));

jest.mock('react-native-purchases-ui', () => {
  const React = require('react');
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: { Paywall: props => React.createElement(View, props) },
  };
});

jest.mock('./src/assets/images/audio.mp3', () => 1);

jest.mock('react-native-onesignal', () => ({
  OneSignal: {
    initialize: jest.fn(),
    login: jest.fn(),
    logout: jest.fn(),
    Notifications: {
      requestPermission: jest.fn(() => Promise.resolve(true)),
    },
  },
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
  clear: jest.fn(() => Promise.resolve()),
  getAllKeys: jest.fn(() => Promise.resolve([])),
}));

jest.mock('react-native-linear-gradient', () => {
  const React = require('react');
  const { View } = require('react-native');

  return props => React.createElement(View, props);
});

jest.mock('@react-native-community/geolocation', () => ({
  setRNConfiguration: jest.fn(),
  requestAuthorization: jest.fn(),
  getCurrentPosition: jest.fn(),
}));

jest.mock('@react-native-community/netinfo', () => ({
  fetch: jest.fn(() =>
    Promise.resolve({ isConnected: true, isInternetReachable: true }),
  ),
  addEventListener: jest.fn(() => jest.fn()),
}));

jest.mock('react-native-config', () => ({
  GOOGLE_MAPS_API_KEY: 'test-google-maps-key',
}));

jest.mock('react-native-razorpay', () => ({
  __esModule: true,
  default: { open: jest.fn(() => Promise.resolve({})) },
}));

jest.mock('react-native-blob-util', () => ({
  __esModule: true,
  default: {
    fs: { dirs: { DocumentDir: '/documents', DownloadDir: '/downloads' } },
    config: jest.fn(() => ({
      fetch: jest.fn(() =>
        Promise.resolve({ path: () => '/downloads/report.pdf' }),
      ),
    })),
  },
}));

jest.mock('react-native-image-picker', () => ({
  launchImageLibrary: jest.fn(() => Promise.resolve({ assets: [] })),
}));

jest.mock('react-native-video', () => {
  const React = require('react');
  const { View } = require('react-native');
  return props => React.createElement(View, props);
});

jest.mock('@react-native-documents/picker', () => ({
  pick: jest.fn(() => Promise.resolve([])),
  types: { pdf: 'application/pdf', images: 'image/*' },
  errorCodes: { OPERATION_CANCELED: 'OPERATION_CANCELED' },
  isErrorWithCode: jest.fn(() => false),
}));

jest.mock('react-native-maps', () => {
  const React = require('react');
  const { View } = require('react-native');
  const MapView = React.forwardRef((props, ref) =>
    React.createElement(View, { ...props, ref }),
  );

  MapView.displayName = 'MapView';

  return {
    __esModule: true,
    default: MapView,
    Marker: props => React.createElement(View, props),
    PROVIDER_GOOGLE: 'google',
  };
});
