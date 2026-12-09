import { logRoute } from '../services/activityLog';
import { formatINR } from '../utils/currency';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import CalendarDays from 'lucide-react-native/icons/calendar-days';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import CircleQuestionMark from 'lucide-react-native/icons/circle-question-mark';
import Clock3 from 'lucide-react-native/icons/clock-3';
import Download from 'lucide-react-native/icons/download';
import FlaskConical from 'lucide-react-native/icons/flask-conical';
import MapPin from 'lucide-react-native/icons/map-pin';
import ReceiptText from 'lucide-react-native/icons/receipt-text';
import UserRound from 'lucide-react-native/icons/user-round';
import React from 'react';
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import ReactNativeBlobUtil from 'react-native-blob-util';
import LinearGradient from 'react-native-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '../components';
import { BookingCancellationModal } from '../components/BookingCancellationModal';
import {
  canRequestBookingCancellation,
  canRescheduleBooking,
  bookingCancellationStatus,
  cancellationStatusLabel,
} from '../api/bookings';
import { useAppSelector } from '../store';
import { BookingRescheduleModal } from '../components/BookingRescheduleModal';
import {
  screenGradientColors,
  screenGradientLocations,
  useAppTheme,
} from '../theme';
import { RootStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'BookingDetails'>;

function label(value: string) {
  return value
    .replaceAll('_', ' ')
    .replace(/\b\w/g, letter => letter.toUpperCase());
}

function dateLabel(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function timeLabel(value?: string) {
  if (!value) return 'Not assigned';
  const [hourText, minute] = value.split(':');
  const hour = Number(hourText);
  return `${hour % 12 || 12}:${minute} ${hour >= 12 ? 'PM' : 'AM'}`;
}

export function BookingDetailsScreen({ navigation, route }: Props) {
  const { theme } = useAppTheme();
  const { booking } = route.params;
  const token = useAppSelector(state => state.auth.session?.token);
  const [showCancellation, setShowCancellation] = React.useState(false);
  const [showReschedule, setShowReschedule] = React.useState(false);
  const [cancellationStatusOverride, setCancellationStatusOverride] =
    React.useState<string | null>(null);
  const cancellationStatus = (
    cancellationStatusOverride ?? bookingCancellationStatus(booking)
  )?.toLowerCase();
  const cancellationLabel = cancellationStatusLabel(cancellationStatus);
  const statusColor = cancellationLabel
    ? cancellationStatus === 'rejected'
      ? theme.colors.danger
      : cancellationStatus === 'requested'
      ? theme.isDark
        ? '#FBBF24'
        : '#9A5B00'
      : '#078A73'
    : '#078A73';
  const cancellationBackground = theme.isDark
    ? theme.colors.surfaceMuted
    : cancellationStatus === 'requested'
    ? '#FFF4DF'
    : cancellationStatus === 'rejected'
    ? '#FDEBEC'
    : '#E8F8F2';
  const slot = booking.members[0]?.tests[0]?.slot;
  const collectionAddress = booking.collection_address;
  const addressTitle = [collectionAddress?.name, collectionAddress?.type]
    .filter(Boolean)
    .join(' · ');
  const addressText = collectionAddress?.address || [
    collectionAddress?.addressLine1,
    collectionAddress?.addressLine2,
    collectionAddress?.city,
    collectionAddress?.state,
    collectionAddress?.pincode,
  ].filter(Boolean).join(', ');
  const [downloadingMemberId, setDownloadingMemberId] = React.useState<
    number | null
  >(null);
  const downloadReport = async (
    url: string,
    memberName: string,
    memberId: number,
  ) => {
    const safeName = memberName
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-|-$/g, '');
    const fileName = `${safeName || 'lab-report'}-${booking.booking_no}.pdf`;
    setDownloadingMemberId(memberId);
    try {
      const config =
        Platform.OS === 'android'
          ? {
              addAndroidDownloads: {
                useDownloadManager: true,
                notification: true,
                mediaScannable: true,
                storeInDownloads: true,
                title: fileName,
                description: `${memberName} lab report`,
                mime: 'application/pdf',
              },
            }
          : {
              fileCache: true,
              path: `${ReactNativeBlobUtil.fs.dirs.DocumentDir}/${fileName}`,
            };
      let response;
      logRoute('GET', url, 'started');
      try {
        response = await ReactNativeBlobUtil.config(config).fetch('GET', url);
        logRoute('GET', url, String(response.info().status));
      } catch (error) {
        logRoute('GET', url, 'failed');
        throw error;
      }
      Alert.alert(
        'Report downloaded',
        Platform.OS === 'android'
          ? 'The PDF was saved to your Downloads.'
          : `The PDF was saved as ${fileName}.`,
      );
      return response.path();
    } catch {
      Alert.alert(
        'Download failed',
        'The report PDF could not be downloaded. Please try again.',
      );
    } finally {
      setDownloadingMemberId(null);
    }
  };
  return (
    <LinearGradient
      colors={screenGradientColors(theme)}
      locations={screenGradientLocations}
      style={styles.flex}
    >
      <SafeAreaView edges={['top', 'bottom']} style={styles.flex}>
        <View
          style={[styles.header, { borderBottomColor: theme.colors.border }]}
        >
          <Pressable
            onPress={navigation.goBack}
            style={[styles.back, { backgroundColor: theme.colors.surface }]}
          >
            <ChevronLeft color={theme.colors.text} size={20} />
          </Pressable>
          <AppText style={styles.headerTitle} weight="800">
            Booking details
          </AppText>
          <View style={styles.headerSpacer} />
        </View>
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[
              styles.hero,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <View style={styles.heroTop}>
              <View>
                <AppText
                  color={theme.colors.textMuted}
                  style={styles.eyebrow}
                  weight="700"
                >
                  BOOKING NUMBER
                </AppText>
                <AppText style={styles.bookingNo} weight="800">
                  {booking.booking_no}
                </AppText>
              </View>
              {!cancellationStatus && (
                <View style={styles.status}>
                  <CircleCheck color={statusColor} size={13} />
                  <AppText
                    color={statusColor}
                    style={styles.statusText}
                    weight="800"
                  >
                    {label(booking.booking_status)}
                  </AppText>
                </View>
              )}
            </View>
            <AppText style={styles.labName} weight="800">
              {booking.lab.lab_name}
            </AppText>
            <AppText color={theme.colors.textMuted} style={styles.labAddress}>
              {booking.lab.address?.address_line_1 ?? booking.lab.address?.city}
            </AppText>
            {cancellationStatus && (
              <View
                style={[
                  styles.cancellationStatusPanel,
                  { backgroundColor: cancellationBackground },
                ]}
              >
                <View style={styles.cancellationStatusIcon}>
                  {cancellationStatus === 'requested' ? (
                    <Clock3 color={statusColor} size={18} />
                  ) : (
                    <CircleCheck color={statusColor} size={18} />
                  )}
                </View>
                <View style={styles.grow}>
                  <AppText
                    color={statusColor}
                    style={styles.cancellationStatusTitle}
                    weight="800"
                  >
                    {cancellationLabel ?? label(cancellationStatus)}
                  </AppText>
                  <AppText
                    color={theme.colors.textMuted}
                    style={styles.cancellationStatusMessage}
                  >
                    {cancellationStatus === 'requested'
                      ? 'Your request is awaiting approval.'
                      : cancellationStatus === 'approved'
                      ? 'Your booking cancellation has been approved.'
                      : 'Check the cancellation details below.'}
                  </AppText>
                </View>
              </View>
            )}
          </View>

          <Pressable
            onPress={() => navigation.navigate('SupportCreate', { booking })}
            style={[
              styles.supportAction,
              {
                backgroundColor: theme.colors.primarySoft,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.supportIcon,
                { backgroundColor: theme.colors.surface },
              ]}
            >
              <CircleQuestionMark color={theme.colors.primary} size={18} />
            </View>
            <View style={styles.grow}>
              <AppText style={styles.supportTitle} weight="800">
                Need help with this booking?
              </AppText>
              <AppText
                color={theme.colors.textMuted}
                style={styles.supportText}
              >
                Create a support request linked to {booking.booking_no}.
              </AppText>
            </View>
          </Pressable>

          <View
            style={[
              styles.otpCard,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <View style={styles.grow}>
              <AppText
                color={theme.colors.primary}
                style={styles.otpLabel}
                weight="800"
              >
                COLLECTION OTP
              </AppText>
              <AppText color={theme.colors.textMuted} style={styles.otpHint}>
                Share only when the phlebotomist arrives.
              </AppText>
            </View>
            <AppText color={theme.colors.text} style={styles.otp} weight="800">
              {booking.collection_otp || booking.customer_otp || 'Not available'}
            </AppText>
          </View>

          <DetailCard
            title="Appointment"
            icon={<CalendarDays color={theme.colors.primary} size={17} />}
          >
            <InfoRow
              label="Collection date"
              value={dateLabel(booking.booking_date)}
            />
            <InfoRow
              label="Time slot"
              value={`${timeLabel(slot?.start_time)} – ${timeLabel(
                slot?.end_time,
              )}`}
            />
            <InfoRow label="Collection type" value="Home collection" />
          </DetailCard>

          <DetailCard
            title="Collection address"
            icon={<MapPin color={theme.colors.primary} size={17} />}
          >
            {addressTitle ? <AppText style={styles.addressName} weight="700">
              {addressTitle}
            </AppText> : null}
            <AppText color={theme.colors.textMuted} style={styles.addressText}>
              {addressText || 'Address not available'}
            </AppText>
            {collectionAddress?.phone ? <AppText color={theme.colors.textMuted} style={styles.addressText}>
              {collectionAddress.phone}
            </AppText> : null}
          </DetailCard>

          <DetailCard
            title="Patients and tests"
            icon={<UserRound color={theme.colors.primary} size={17} />}
          >
            {booking.members.map(member => {
              const reportUrl =
                member.result_pdf ??
                member.tests.find(test => test.result_pdf)?.result_pdf ??
                null;
              return (
                <View
                  key={member.member_id}
                  style={[styles.member, { borderColor: theme.colors.border }]}
                >
                  <View style={styles.memberHeader}>
                    <View
                      style={[
                        styles.avatar,
                        { backgroundColor: theme.colors.primarySoft },
                      ]}
                    >
                      <AppText color={theme.colors.primary} weight="800">
                        {member.member.name.charAt(0)}
                      </AppText>
                    </View>
                    <View style={styles.grow}>
                      <AppText style={styles.memberName} weight="800">
                        {member.member.name}
                      </AppText>
                      <AppText
                        color={theme.colors.textMuted}
                        style={styles.memberMeta}
                      >
                        {member.member.age} yrs · {member.member.gender} ·{' '}
                        {member.member.relation}
                      </AppText>
                    </View>
                    <AppText style={styles.memberTotal} weight="800">
                      {formatINR(member.total_offer_price)}
                    </AppText>
                  </View>
                  {member.tests.map(test => (
                    <View key={test.lab_test_id} style={styles.testItem}>
                      <View style={styles.testRow}>
                        <FlaskConical color={theme.colors.primary} size={15} />
                        <View style={styles.grow}>
                          <AppText style={styles.testName} weight="700">
                            {test.test.test_name}
                          </AppText>
                          <AppText
                            color={theme.colors.textMuted}
                            style={styles.testMeta}
                          >
                            {test.test.requirements?.sample_type ?? 'Sample'} ·{' '}
                            {test.test.test_code}
                          </AppText>
                        </View>
                        <AppText style={styles.testPrice} weight="700">
                          {formatINR(test.offer_price)}
                        </AppText>
                      </View>
                    </View>
                  ))}
                  {!!reportUrl && (
                    <Pressable
                      accessibilityLabel={`Download ${member.member.name} lab report`}
                      disabled={downloadingMemberId !== null}
                      onPress={() =>
                        downloadReport(
                          reportUrl,
                          member.member.name,
                          member.member_id,
                        )
                      }
                      style={[
                        styles.download,
                        { backgroundColor: theme.colors.primarySoft },
                      ]}
                    >
                      <Download color={theme.colors.primary} size={15} />
                      <AppText
                        color={theme.colors.primary}
                        style={styles.downloadText}
                        weight="800"
                      >
                        {downloadingMemberId === member.member_id
                          ? 'Downloading report…'
                          : `Download ${member.member.name}'s PDF report`}
                      </AppText>
                    </Pressable>
                  )}
                </View>
              );
            })}
          </DetailCard>

          <DetailCard
            title="Payment summary"
            icon={<ReceiptText color={theme.colors.primary} size={17} />}
          >
            <InfoRow
              label="MRP total"
              value={formatINR(booking.total_normal_amount)}
              muted
            />
            <InfoRow
              label="Discount"
              value={`− ${formatINR(
                Number(booking.total_normal_amount) -
                  Number(booking.total_final_amount),
              )}`}
              green
            />
            <InfoRow
              label="Amount paid"
              value={formatINR(booking.total_final_amount)}
              strong
            />
            <InfoRow
              label="Payment"
              value={`${label(booking.payment_status)} · ${label(
                booking.payment_method,
              )}`}
              green={booking.payment_status === 'paid'}
            />
          </DetailCard>
          {cancellationStatus ? (
            <DetailCard
              title="Cancellation"
              icon={<CircleCheck color={statusColor} size={17} />}
            >
              <InfoRow
                label="Status"
                value={cancellationLabel ?? label(cancellationStatus)}
              />
              {booking.cancellation_reason ? (
                <InfoRow label="Reason" value={booking.cancellation_reason} />
              ) : null}
              {booking.cancellation_charge_amount != null ? (
                <InfoRow
                  label="Cancellation charge"
                  value={formatINR(Number(booking.cancellation_charge_amount))}
                />
              ) : null}
              {booking.refund_amount != null ? (
                <InfoRow
                  label="Refund"
                  value={formatINR(Number(booking.refund_amount))}
                />
              ) : null}
            </DetailCard>
          ) : token && canRequestBookingCancellation(booking) ? (
            <View style={styles.bookingActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => setShowCancellation(true)}
                style={[
                  styles.cancelBooking,
                  { borderColor: theme.colors.border },
                ]}
              >
                <AppText
                  color={theme.colors.danger}
                  style={styles.bookingActionText}
                  weight="800"
                >
                  Cancel booking
                </AppText>
              </Pressable>
              {canRescheduleBooking(booking) && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setShowReschedule(true)}
                  style={[
                    styles.cancelBooking,
                    {
                      backgroundColor: theme.colors.primary,
                      borderColor: theme.colors.primary,
                    },
                  ]}
                >
                  <AppText
                    color={theme.colors.onPrimary}
                    style={styles.bookingActionText}
                    weight="800"
                  >
                    Reschedule
                  </AppText>
                </Pressable>
              )}
            </View>
          ) : null}
        </ScrollView>
        {token && (
          <>
            <BookingCancellationModal
              booking={showCancellation ? booking : null}
              token={token}
              onClose={() => setShowCancellation(false)}
              onSubmitted={() => setCancellationStatusOverride('requested')}
            />
            <BookingRescheduleModal
              booking={showReschedule ? booking : null}
              token={token}
              onClose={() => setShowReschedule(false)}
              onSubmitted={navigation.goBack}
            />
          </>
        )}
      </SafeAreaView>
    </LinearGradient>
  );
}

function DetailCard({
  title,
  icon,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  const { theme } = useAppTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.surface,
          borderColor: theme.colors.border,
        },
      ]}
    >
      <View style={styles.cardTitleRow}>
        {icon}
        <AppText style={styles.cardTitle} weight="800">
          {title}
        </AppText>
      </View>
      {children}
    </View>
  );
}

function InfoRow({
  label: rowLabel,
  value,
  muted,
  green,
  strong,
}: {
  label: string;
  value: string;
  muted?: boolean;
  green?: boolean;
  strong?: boolean;
}) {
  const { theme } = useAppTheme();
  return (
    <View style={styles.infoRow}>
      <AppText color={theme.colors.textMuted} style={styles.infoLabel}>
        {rowLabel}
      </AppText>
      <AppText
        color={
          green ? '#078A73' : muted ? theme.colors.textMuted : theme.colors.text
        }
        style={[styles.infoValue, strong && styles.infoStrong]}
        weight={strong ? '800' : '700'}
      >
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  bookingActions: { flexDirection: 'row', gap: 8, marginTop: 14 },
  bookingActionText: { fontSize: 12, lineHeight: 16 },
  cancelBooking: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
  },
  back: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
  },
  headerTitle: { flex: 1, textAlign: 'center', fontSize: 19, lineHeight: 23 },
  headerSpacer: { width: 36 },
  content: { padding: 14, paddingBottom: 34 },
  hero: { borderWidth: 1, borderRadius: 20, padding: 15 },
  heroTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eyebrow: { fontSize: 8, lineHeight: 10, letterSpacing: 0.7 },
  bookingNo: { marginTop: 4, fontSize: 16, lineHeight: 20 },
  status: {
    backgroundColor: '#DCF7EF',
    borderRadius: 11,
    paddingHorizontal: 8,
    paddingVertical: 5,
    flexDirection: 'row',
    gap: 4,
    alignItems: 'center',
  },
  statusText: { fontSize: 9, lineHeight: 12 },
  cancellationStatusPanel: {
    marginTop: 14,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cancellationStatusIcon: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancellationStatusTitle: { fontSize: 12, lineHeight: 16 },
  cancellationStatusMessage: { marginTop: 2, fontSize: 10, lineHeight: 14 },
  labName: { marginTop: 16, fontSize: 19, lineHeight: 23 },
  labAddress: { marginTop: 4, fontSize: 11, lineHeight: 15 },
  card: { borderWidth: 1, borderRadius: 17, padding: 13, marginTop: 11 },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginBottom: 11,
  },
  cardTitle: { fontSize: 14, lineHeight: 18 },
  infoRow: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  infoLabel: { fontSize: 11, lineHeight: 14 },
  infoValue: { flex: 1, textAlign: 'right', fontSize: 11, lineHeight: 14 },
  infoStrong: { fontSize: 15, lineHeight: 19 },
  addressName: { fontSize: 12, lineHeight: 16 },
  addressText: { marginTop: 5, fontSize: 10, lineHeight: 14 },
  member: { borderWidth: 1, borderRadius: 13, padding: 10, marginTop: 7 },
  memberHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grow: { flex: 1 },
  memberName: { fontSize: 12, lineHeight: 16 },
  memberMeta: { marginTop: 2, fontSize: 9, lineHeight: 12 },
  memberTotal: { fontSize: 13, lineHeight: 16 },
  testItem: { marginTop: 10 },
  testRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 9,
  },
  testName: { fontSize: 11, lineHeight: 14 },
  testMeta: { marginTop: 2, fontSize: 9, lineHeight: 12 },
  testPrice: { fontSize: 11, lineHeight: 14 },
  download: {
    width: '100%',
    minHeight: 38,
    borderRadius: 10,
    marginTop: 9,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  downloadText: { fontSize: 10, lineHeight: 13 },
  otpCard: {
    minHeight: 76,
    borderWidth: 1,
    borderRadius: 17,
    marginTop: 11,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  otpLabel: { fontSize: 9, lineHeight: 12, letterSpacing: 0.8 },
  otpHint: { marginTop: 4, fontSize: 10, lineHeight: 13 },
  otp: { fontSize: 24, lineHeight: 28, letterSpacing: 3 },
  supportAction: {
    minHeight: 70,
    borderWidth: 1,
    borderRadius: 17,
    marginTop: 11,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  supportIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  supportTitle: { fontSize: 11, lineHeight: 14 },
  supportText: { marginTop: 3, fontSize: 9, lineHeight: 12 },
});
