/**
 * @format
 */

import { AppRegistry, Platform } from 'react-native';
import { getCrashlytics } from '@react-native-firebase/crashlytics';
import App from './App';
import { name as appName } from './app.json';

if (Platform.OS === 'android') {
  getCrashlytics();
}

AppRegistry.registerComponent(appName, () => App);
