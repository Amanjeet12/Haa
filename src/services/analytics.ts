import { getAnalytics } from '@react-native-firebase/analytics';
import { Platform } from 'react-native';

type AppEvent =
  | 'onboarding_started'
  | 'onboarding_guest_selected'
  | 'otp_sent'
  | 'login_completed'
  | 'logout_completed'
  | 'support_request_created'
  | 'location_selected'
  | 'lab_opened'
  | 'test_opened'
  | 'test_added_to_cart'
  | 'test_payment_completed';

export function trackAppEvent(
  event: AppEvent,
  params?: {
    zone_id?: string;
    lab_id?: string;
    test_id?: string;
    lab_test_id?: string;
  },
): void {
  if (Platform.OS !== 'android') return;
  try {
    void getAnalytics().logEvent(event, params).catch(() => undefined);
  } catch {
    // Analytics must never interrupt the user flow.
  }
}
