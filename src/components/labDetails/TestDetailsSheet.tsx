import { formatINR } from '../../utils/currency';
import Clock3 from 'lucide-react-native/icons/clock-3';
import Droplets from 'lucide-react-native/icons/droplets';
import FlaskConical from 'lucide-react-native/icons/flask-conical';
import X from 'lucide-react-native/icons/x';
import React from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import { fastingLabel, fastingRequired, LabTestItem } from '../../api/labTests';
import { useAppTheme } from '../../theme';
import { AppText } from '../AppText';
import { Lab } from '../labs';

type Props = {
  item: LabTestItem | null;
  lab: Lab;
  selected: boolean;
  cartCount: number;
  cartTotal: number;
  onClose: () => void;
  onBook: (item: LabTestItem) => void;
  onViewCart: () => void;
};

export function TestDetailsSheet({
  item,
  lab,
  selected,
  cartCount,
  cartTotal,
  onClose,
  onBook,
  onViewCart,
}: Props) {
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();
  if (!item) return null;
  const fasting = fastingRequired(item);
  const external = item.lab?.fulfillment_type === 'external_provider';
  const bottomInset = Math.max(insets.bottom, 48);
  const markers = item.test.included_tests ?? [];
  const markerRows = Array.from(
    { length: Math.ceil(markers.length / 2) },
    (_, index) => markers.slice(index * 2, index * 2 + 2),
  );
  const canRenderLabLogo =
    Boolean(lab.image) && !lab.image?.toLowerCase().endsWith('.svg');

  return (
    <Modal
      animationType="slide"
      transparent
      statusBarTranslucent
      visible
      onRequestClose={onClose}
    >
      <View style={styles.modal}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <SafeAreaView
          edges={[]}
          style={[styles.sheet, { backgroundColor: theme.colors.background }]}
        >
          <View
            style={[styles.handle, { backgroundColor: theme.colors.border }]}
          />
          <Pressable
            onPress={onClose}
            style={[styles.close, { backgroundColor: theme.colors.surface }]}
          >
            <X color={theme.colors.text} size={17} />
          </Pressable>
          <ScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.content,
              { paddingBottom: bottomInset + 82 },
            ]}
          >
            <View
              style={[
                styles.typeBadge,
                { backgroundColor: theme.isDark ? '#123A34' : '#DCF7EF' },
              ]}
            >
              <AppText
                color={theme.isDark ? '#5EEAD4' : '#078A73'}
                style={styles.typeText}
                weight="800"
              >
                {item.test.test_type === 'health_package'
                  ? 'HEALTH PACKAGE'
                  : 'INDIVIDUAL TEST'}
              </AppText>
            </View>
            <View style={styles.titleRow}>
              <AppText style={styles.title} weight="800">
                {item.test.test_name}
              </AppText>
              <AppText color={theme.colors.textMuted} style={styles.code}>
                {item.test.test_code}
              </AppText>
            </View>
            <AppText color={theme.colors.textMuted} style={styles.description}>
              {item.test.description}
            </AppText>
            <View style={styles.infoRow}>
              <Info
                icon={<Droplets color={theme.colors.primary} size={12} />}
                label="Sample"
                value={item.test.requirements?.sample_type ?? 'Contact lab'}
              />
              <Info
                icon={<Clock3 color={theme.colors.primary} size={12} />}
                label="Fasting"
                value={fastingLabel(item)}
              />
              <Info
                icon={<FlaskConical color={theme.colors.primary} size={12} />}
                label="Report"
                value={item.test_timing ?? 'Contact lab'}
              />
            </View>
            <AppText style={styles.sectionTitle} weight="800">
              {markers.length} included markers
            </AppText>
            <View style={styles.markers}>
              {markerRows.map((row, rowIndex) => (
                <View key={rowIndex} style={styles.markerRow}>
                  {row.map((marker, markerIndex) => (
                    <View
                      key={`${rowIndex}-${markerIndex}`}
                      style={[
                        styles.marker,
                        {
                          backgroundColor: theme.isDark
                            ? '#121C2D'
                            : theme.colors.surface,
                          borderColor: theme.isDark ? '#3B4A62' : 'transparent',
                        },
                      ]}
                    >
                      <View style={styles.dot} />
                      <View style={styles.markerText}>
                        <AppText style={styles.markerLabel}>
                          {typeof marker === 'string' ? marker : marker.name}
                        </AppText>
                        {typeof marker !== 'string' && marker.groupName ? (
                          <AppText
                            color={theme.colors.textMuted}
                            style={styles.markerGroup}
                          >
                            {marker.groupName}
                          </AppText>
                        ) : null}
                      </View>
                    </View>
                  ))}
                  {row.length === 1 ? (
                    <View style={styles.markerSpacer} />
                  ) : null}
                </View>
              ))}
            </View>
            <AppText style={styles.sectionTitle} weight="800">
              Before your test
            </AppText>
            <View
              style={[
                styles.warning,
                { backgroundColor: theme.isDark ? '#3A2E16' : '#FFF2C9' },
              ]}
            >
              <Clock3 color={theme.isDark ? '#FBBF24' : '#9A6700'} size={14} />
              <AppText
                color={theme.isDark ? '#FDE68A' : '#7C5800'}
                style={styles.warningText}
              >
                {fasting === true
                  ? `Fasting is required${
                      item.test.requirements?.fasting_duration
                        ? ` for ${item.test.requirements.fasting_duration} hours`
                        : ''
                    }. Follow the instructions shared in your booking confirmation.`
                  : fasting === false || !external
                  ? 'No fasting is required. Follow the instructions shared in your booking confirmation.'
                  : 'Contact the lab for preparation instructions.'}
              </AppText>
            </View>
            <AppText style={styles.sectionTitle} weight="800">
              Provided by
            </AppText>
            <View
              style={[
                styles.provider,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.providerLogo,
                  { backgroundColor: theme.colors.primarySoft },
                ]}
              >
                {canRenderLabLogo ? (
                  <Image
                    accessibilityLabel={`${lab.name} logo`}
                    resizeMode="contain"
                    source={{ uri: lab.image }}
                    style={styles.providerLogoImage}
                  />
                ) : (
                  <FlaskConical color={theme.colors.primary} size={20} />
                )}
              </View>
              <View style={styles.providerCopy}>
                <AppText
                  color={theme.colors.primary}
                  style={styles.providerName}
                  weight="800"
                >
                  {lab.name}
                </AppText>
                <AppText
                  color={theme.colors.textMuted}
                  numberOfLines={1}
                  style={styles.providerMeta}
                >
                  {lab.certifications.join(' · ')}
                </AppText>
                {(!external ||
                  item.test.requirements?.isHomeCollectible != null) && (
                  <AppText
                    color="#078A73"
                    style={styles.providerMeta}
                    weight="700"
                  >
                    {external && !item.test.requirements?.isHomeCollectible
                      ? 'Home collection unavailable'
                      : 'Home collection'}
                  </AppText>
                )}
              </View>
              <AppText style={styles.providerTime} weight="700">
                {item.test_timing ?? (external ? 'Contact lab' : '')}
              </AppText>
            </View>
          </ScrollView>
          <View
            style={[
              styles.actionBar,
              {
                bottom: bottomInset,
                backgroundColor: theme.isDark
                  ? theme.colors.surface
                  : theme.colors.text,
              },
            ]}
          >
            <View>
              <AppText color="#C9D6E0" style={styles.offerLabel}>
                {selected
                  ? `${cartCount} test${cartCount === 1 ? '' : 's'} in cart`
                  : 'Offer price'}
              </AppText>
              <View style={styles.priceRow}>
                <AppText color="#FFFFFF" style={styles.price} weight="800">
                  {formatINR(selected ? cartTotal : Number(item.offer_price))}
                </AppText>
                {!selected ? (
                  <AppText color="#94A3B8" style={styles.oldPrice}>
                    {formatINR(Number(item.normal_price))}
                  </AppText>
                ) : null}
              </View>
            </View>
            <Pressable
              onPress={selected ? onViewCart : () => onBook(item)}
              style={[
                styles.book,
                {
                  backgroundColor: selected ? '#FFFFFF' : theme.colors.primary,
                },
              ]}
            >
              <AppText
                color={selected ? theme.colors.primary : theme.colors.onPrimary}
                style={styles.bookText}
                weight="800"
              >
                {selected ? 'VIEW CART' : 'BOOK'}
              </AppText>
            </Pressable>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

function Info({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  const { theme } = useAppTheme();
  return (
    <View style={[styles.info, { backgroundColor: theme.colors.surfaceMuted }]}>
      <View style={styles.infoIcon}>{icon}</View>
      <AppText color={theme.colors.textMuted} style={styles.infoLabel}>
        {label}
      </AppText>
      <AppText style={styles.infoValue} weight="700">
        {value}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  modal: { flex: 1, justifyContent: 'flex-end' },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(2,6,23,.55)',
  },
  sheet: {
    height: '86%',
    borderTopLeftRadius: 23,
    borderTopRightRadius: 23,
    overflow: 'hidden',
  },
  handle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 8,
  },
  close: {
    position: 'absolute',
    right: 13,
    top: 12,
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
    elevation: 2,
  },
  content: { paddingHorizontal: 16, paddingTop: 23 },
  typeBadge: {
    alignSelf: 'flex-start',
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  typeText: { fontSize: 7, lineHeight: 9 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 8,
  },
  title: { flex: 1, fontSize: 16, lineHeight: 19 },
  code: { fontSize: 8, lineHeight: 11 },
  description: { marginTop: 6, fontSize: 10, lineHeight: 14 },
  infoRow: { flexDirection: 'row', gap: 7, marginTop: 14 },
  info: {
    flex: 1,
    minHeight: 64,
    borderRadius: 10,
    padding: 9,
  },
  infoIcon: { height: 15 },
  infoLabel: { marginTop: 2, fontSize: 8, lineHeight: 10 },
  infoValue: { marginTop: 3, fontSize: 9, lineHeight: 12 },
  sectionTitle: {
    marginTop: 17,
    marginBottom: 9,
    fontSize: 14,
    lineHeight: 16,
  },
  markers: { gap: 7 },
  markerRow: { flexDirection: 'row', gap: 7 },
  marker: {
    flex: 1,
    minWidth: 0,
    minHeight: 42,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  markerSpacer: { flex: 1 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#10B981' },
  markerText: { flex: 1, paddingVertical: 6 },
  markerLabel: { fontSize: 10, lineHeight: 12 },
  markerGroup: { fontSize: 8, lineHeight: 11, marginTop: 2 },
  warning: {
    borderRadius: 10,
    padding: 11,
    flexDirection: 'row',
    gap: 7,
  },
  warningText: { flex: 1, fontSize: 8, lineHeight: 12 },
  provider: {
    minHeight: 66,
    borderWidth: 1,
    borderRadius: 11,
    padding: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  providerLogo: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  providerLogoImage: { width: '100%', height: '100%' },
  providerCopy: { flex: 1 },
  providerName: { fontSize: 11, lineHeight: 14 },
  providerMeta: { marginTop: 2, fontSize: 8, lineHeight: 10 },
  providerTime: { fontSize: 8, lineHeight: 10 },
  actionBar: {
    position: 'absolute',
    left: 9,
    right: 9,
    minHeight: 62,
    borderRadius: 16,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    elevation: 10,
  },
  offerLabel: { fontSize: 8, lineHeight: 10 },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  price: { fontSize: 17, lineHeight: 20 },
  oldPrice: { fontSize: 9, lineHeight: 11, textDecorationLine: 'line-through' },
  book: {
    width: 98,
    height: 40,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookText: { fontSize: 10, lineHeight: 13 },
});
