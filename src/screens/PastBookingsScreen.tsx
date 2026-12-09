import React, { useCallback, useEffect, useRef, useState } from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CustomerBooking, getCustomerBookingsPage } from '../api/bookings';
import { AppText } from '../components';
import { useAppSelector } from '../store';
import { screenGradientColors, screenGradientLocations, useAppTheme } from '../theme';
import { RootStackParamList } from '../types/navigation';
import { BookingCard } from './BookingsScreen';

type Props = NativeStackScreenProps<RootStackParamList, 'PastBookings'>;
const PAGE_SIZE = 5;

export function PastBookingsScreen({ navigation }: Props) {
  const { theme } = useAppTheme();
  const token = useAppSelector(state => state.auth.session?.token);
  const [bookings, setBookings] = useState<CustomerBooking[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const nextStart = useRef(0);
  const fetching = useRef(false);
  const initialized = useRef(false);
  const loadPage = useCallback(async () => {
    if (!token || fetching.current || !hasMore) return;
    fetching.current = true;
    setLoading(true);
    setError(null);
    const start = nextStart.current;
    try {
      const page = await getCustomerBookingsPage(token, 'completed', undefined, {
        start, end: start + PAGE_SIZE,
      });
      setBookings(current => {
        const ids = new Set(current.map(item => item.booking_order_id));
        return [...current, ...page.data.filter(item => !ids.has(item.booking_order_id))];
      });
      nextStart.current = (page.meta?.end ?? (start + page.data.length - 1)) + 1;
      setHasMore(Boolean(page.meta?.hasMore) && page.data.length > 0);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load past bookings.');
    } finally {
      fetching.current = false;
      setLoading(false);
    }
  }, [hasMore, token]);

  useEffect(() => {
    if (token && !initialized.current) {
      initialized.current = true;
      loadPage();
    }
  }, [loadPage, token]);

  return (
    <LinearGradient colors={screenGradientColors(theme)} locations={screenGradientLocations} style={styles.flex}>
      <SafeAreaView edges={['top', 'bottom']} style={styles.flex}>
        <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
          <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={navigation.goBack} style={[styles.back, { backgroundColor: theme.colors.surface }]}>
            <ChevronLeft color={theme.colors.text} size={20} />
          </Pressable>
          <AppText style={styles.title} weight="800">Past bookings</AppText>
          <View style={styles.headerSpacer} />
        </View>
        <FlatList
          data={bookings}
          keyExtractor={item => String(item.booking_order_id)}
          contentContainerStyle={styles.content}
          renderItem={({ item }) => <BookingCard booking={item} cancellationRequested={false} onView={() => navigation.navigate('BookingDetails', { booking: item })} />}
          onEndReached={() => { if (!error && bookings.length) loadPage(); }}
          onEndReachedThreshold={0.3}
          ListEmptyComponent={!loading && !error ? <AppText color={theme.colors.textMuted} style={styles.message}>No completed bookings yet.</AppText> : undefined}
          ListFooterComponent={loading ? <ActivityIndicator color={theme.colors.primary} style={styles.message} /> : error ? (
            <Pressable onPress={loadPage} style={styles.message} accessibilityRole="button">
              <AppText color={theme.colors.textMuted}>{error}</AppText>
              <AppText color={theme.colors.primary} weight="700">Try again</AppText>
            </Pressable>
          ) : undefined}
        />
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: { height: 54, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  back: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', elevation: 2 },
  title: { flex: 1, textAlign: 'center', fontSize: 19, lineHeight: 23 },
  headerSpacer: { width: 36 },
  content: { padding: 16, flexGrow: 1 },
  message: { marginTop: 28, alignSelf: 'center' },
});
