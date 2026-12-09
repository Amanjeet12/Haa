import ChevronDown from 'lucide-react-native/icons/chevron-down';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import ArrowRight from 'lucide-react-native/icons/arrow-right';
import Globe from 'lucide-react-native/icons/globe';
import MapPin from 'lucide-react-native/icons/map-pin';
import Search from 'lucide-react-native/icons/search';
import ShoppingBasket from 'lucide-react-native/icons/shopping-basket';
import Zap from 'lucide-react-native/icons/zap';
import X from 'lucide-react-native/icons/x';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import {
  ImageBackground,
  Image,
  ActivityIndicator,
  AppState,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';

import { images } from '../assets/images';
import { AppText, BottomTabHeader, Screen } from '../components';
import {
  screenGradientColors,
  screenGradientLocations,
  useAppTheme,
} from '../theme';
import { HomeStackParamList, RootStackParamList } from '../types/navigation';
import { useAppDispatch, useAppSelector } from '../store';
import { requestHealthViewLogin } from '../store/authSlice';
import { fetchZones } from '../store/zonesSlice';
import { zoneAvailabilityLabel } from '../api/zones';
import { ApiLab, getLabsByLocation } from '../api/labs';
import { storageKeys } from '../config/app';
import { readJson } from '../storage/storage';
import {
  locationName,
  readRecentLocations,
  selectLocation,
} from '../services/selectedLocation';
import { getCurrentLocation } from '../services/location';
import { SelectedPlace } from '../services/places';
import { Blog, getBlogs } from '../api/blogs';
import { getEcommerceEnabled } from '../api/ecommerceSettings';
import { FeaturedLabs } from '../components/labs/FeaturedLabs';
import { BookingChooser } from '../components/BookingChooser';
import { BookingReviewSheet } from '../components/BookingReviewSheet';
import {
  getLastPendingBookingReview,
  pendingBookingReviewForDisplay,
  PendingBookingReview,
} from '../api/bookings';

type HomeScreenProps = NativeStackScreenProps<
  HomeStackParamList,
  'HomeLanding'
>;

export function HomeScreen({ navigation }: HomeScreenProps) {
  const isFocused = useIsFocused();
  const { theme } = useAppTheme();
  const dispatch = useAppDispatch();
  const token = useAppSelector(state => state.auth.session?.token);
  const zones = useAppSelector(state => state.zones.items);
  const selectedZone = useAppSelector(state => state.zones.selected);
  const zonesStatus = useAppSelector(state => state.zones.status);
  const [recentLocations, setRecentLocations] = useState<SelectedPlace[]>([]);
  const [locationBusy, setLocationBusy] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [locationOpen, setLocationOpen] = useState(false);
  const [ecommerceEnabled, setEcommerceEnabled] = useState<boolean | null>(
    null,
  );
  const [blogs, setBlogs] = useState<Blog[]>([]);
  const [accreditedLabCount, setAccreditedLabCount] = useState<number | null>(
    null,
  );
  const [labCountError, setLabCountError] = useState(false);
  const [labLocation, setLabLocation] = useState<SelectedPlace | null>(null);
  const [locationLoaded, setLocationLoaded] = useState(false);
  const [areaLabs, setAreaLabs] = useState<ApiLab[]>([]);
  const [checkedLabLocation, setCheckedLabLocation] = useState<SelectedPlace | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const labRequestId = useRef(0);
  const [pendingReview, setPendingReview] =
    useState<PendingBookingReview | null>(null);
  const reviewToShow = useMemo(
    () =>
      token && isFocused
        ? pendingBookingReviewForDisplay(token, pendingReview)
        : null,
    [token, isFocused, pendingReview],
  );
  useEffect(() => {
    if (!token) {
      setPendingReview(null);
      return;
    }
    let active = true;
    let requestId = 0;
    let wasBackgrounded = AppState.currentState === 'background';
    const fetchPendingReview = () => {
      const currentRequest = ++requestId;
      getLastPendingBookingReview(token)
        .then(booking => {
          if (active && currentRequest === requestId) setPendingReview(booking);
        })
        .catch(() => {
          if (active && currentRequest === requestId) setPendingReview(null);
        });
    };
    if (!wasBackgrounded) fetchPendingReview();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'background') {
        wasBackgrounded = true;
      } else if (state === 'active' && wasBackgrounded) {
        wasBackgrounded = false;
        fetchPendingReview();
      }
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, [token]);
  const serviceLocations = useMemo(
    () =>
      zones.map(zone => ({
        id: String(zone.zone_id),
        name: zone.zone_name,
        detail: `Haa Health service zone #${zone.zone_id}`,
        eta: zoneAvailabilityLabel(zone),
      })),
    [zones],
  );
  const selectedLocation = serviceLocations.find(
    item => item.id === String(selectedZone?.zone_id),
  );

  const quickCommerceAvailable = Boolean(
    selectedZone?.has_zone_based_quick_delivery_vendor,
  );
  const labsAvailable =
    accreditedLabCount === null
      ? Boolean(selectedZone?.has_active_labs)
      : accreditedLabCount > 0;
  const checkingLocation = locationBusy || !locationLoaded || Boolean(
    labLocation?.pincode && checkedLabLocation !== labLocation,
  );
  const unserviceableLocation = Boolean(
    !checkingLocation && !labCountError && accreditedLabCount === 0 && selectedZone &&
      !selectedZone.has_zone_based_quick_delivery_vendor,
  );
  const showGlobalStoreCare = Boolean(selectedZone && !labsAvailable);

  const loadZones = useCallback(() => {
    dispatch(fetchZones());
  }, [dispatch]);

  useEffect(() => {
    if (zonesStatus === 'idle') loadZones();
  }, [loadZones, zonesStatus]);

  useEffect(() => {
    let active = true;
    getEcommerceEnabled()
      .then(enabled => {
        if (active) setEcommerceEnabled(enabled);
      })
      .catch(() => {
        if (active) setEcommerceEnabled(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (ecommerceEnabled !== false && !unserviceableLocation) return;
    let active = true;
    getBlogs()
      .then(items => {
        if (active) setBlogs(items);
      })
      .catch(() => {
        if (active) setBlogs([]);
      });
    return () => {
      active = false;
    };
  }, [ecommerceEnabled, unserviceableLocation]);

  useEffect(() => {
    if (!isFocused) return;
    let active = true;
    readJson<SelectedPlace>(storageKeys.selectedLocation)
      .then(location => {
        if (active) setLabLocation(current =>
          JSON.stringify(current) === JSON.stringify(location) ? current : location,
        );
      })
      .catch(() => {
        if (active) setLabLocation(null);
      })
      .finally(() => {
        if (active) setLocationLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [isFocused]);

  useEffect(() => {
    let active = true;

    const requestId = ++labRequestId.current;
    if (
      !labLocation?.pincode ||
      !Number.isFinite(labLocation.latitude) ||
      !Number.isFinite(labLocation.longitude)
    ) {
      setAccreditedLabCount(null);
      setAreaLabs([]);
      setLabCountError(false);
      return () => {
        active = false;
      };
    }

    setAccreditedLabCount(null);
    setAreaLabs([]);
    setLabCountError(false);
    getLabsByLocation({
      latitude: labLocation.latitude,
      longitude: labLocation.longitude,
      pincode: labLocation.pincode,
    })
      .then(page => {
        if (!Number.isInteger(page.meta?.total) || page.meta.total < 0) {
          throw new Error('Invalid lab total');
        }
        if (active && requestId === labRequestId.current) {
          setAccreditedLabCount(page.meta.total);
          setAreaLabs(page.data.slice(0, 5));
          setCheckedLabLocation(labLocation);
        }
      })
      .catch(() => {
        if (active && requestId === labRequestId.current) {
          setLabCountError(true);
          setAreaLabs([]);
          setCheckedLabLocation(labLocation);
        }
      });

    return () => {
      active = false;
    };
  }, [labLocation]);

  const onRefresh = useCallback(async () => {
    if (refreshing) return;
    setRefreshing(true);
    const requestId = ++labRequestId.current;
    const tasks: Promise<unknown>[] = [
      Promise.resolve(dispatch(fetchZones())),
      getEcommerceEnabled().then(setEcommerceEnabled),
      getBlogs().then(setBlogs),
    ];
    if (token) {
      tasks.push(getLastPendingBookingReview(token).then(setPendingReview));
    }
    if (
      labLocation?.pincode &&
      Number.isFinite(labLocation.latitude) &&
      Number.isFinite(labLocation.longitude)
    ) {
      tasks.push(getLabsByLocation({
        latitude: labLocation.latitude,
        longitude: labLocation.longitude,
        pincode: labLocation.pincode,
      }).then(page => {
        if (!Number.isInteger(page.meta?.total) || page.meta.total < 0) {
          throw new Error('Invalid lab total');
        }
        if (requestId === labRequestId.current) {
          setAccreditedLabCount(page.meta.total);
          setAreaLabs(page.data.slice(0, 5));
          setLabCountError(false);
          setCheckedLabLocation(labLocation);
        }
      }));
    }
    await Promise.allSettled(tasks);
    setRefreshing(false);
  }, [dispatch, labLocation, refreshing, token]);

  const currentLabCount = accreditedLabCount;
  const currentLabCountError = labCountError;
  const labCountLabel =
    locationLoaded && !labLocation?.pincode
      ? 'Choose your location'
      : currentLabCountError
      ? 'Lab availability unavailable'
      : currentLabCount === null
      ? 'Checking nearby labs...'
      : `${currentLabCount} ${
          currentLabCount === 1 ? 'lab' : 'labs'
        } available`;
  const nearbyLabsLabel =
    currentLabCount === null
      ? labCountLabel
      : `${currentLabCount} ${currentLabCount === 1 ? 'lab' : 'labs'} near you`;

  useEffect(() => {
    if (locationOpen)
      readRecentLocations()
        .then(setRecentLocations)
        .catch(() => setLocationError('Could not load recent locations.'));
  }, [locationOpen]);
  const choosePlace = async (place: SelectedPlace) => {
    setLocationBusy(true);
    setLocationError('');
    try {
      const selected = await selectLocation(dispatch, place);
      setLabLocation(selected);
      setLocationOpen(false);
    } catch {
      setLocationError('Could not select this location. Please try again.');
    } finally {
      setLocationBusy(false);
    }
  };
  const chooseCurrentLocation = async () => {
    setLocationBusy(true);
    setLocationError('');
    try {
      const position = await getCurrentLocation();
      await choosePlace({
        placeId: 'current-location',
        label: 'Current location',
        address: 'Your current device location',
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });
    } catch {
      setLocationError(
        'Could not access your location. Please try again or search for an address.',
      );
      setLocationBusy(false);
    }
  };

  return (
    <>
      <LinearGradient
        colors={screenGradientColors(theme)}
        end={{ x: 0, y: 1 }}
        locations={screenGradientLocations}
        start={{ x: 0, y: 0 }}
        style={styles.screenGradient}
      >
        <Screen
          backgroundColor="transparent"
          contentContainerStyle={styles.content}
          scrollProps={{
            refreshControl: (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                colors={[theme.colors.primary]}
                tintColor={theme.colors.primary}
              />
            ),
          }}
        >
          <BottomTabHeader />

          <Pressable
            accessibilityHint="Shows available service locations"
            accessibilityRole="button"
            onPress={() => setLocationOpen(true)}
            style={({ pressed }) => [
              styles.addressRow,
              pressed && styles.pressed,
            ]}
          >
            <View
              style={[
                styles.addressIcon,
                { backgroundColor: theme.colors.primarySoft },
              ]}
            >
              <MapPin color={theme.colors.primary} size={18} />
            </View>
            <View style={styles.addressCopy}>
              <AppText
                color={theme.colors.textMuted}
                style={styles.addressLabel}
                weight="700"
              >
                CARE AT YOUR ADDRESS
              </AppText>
              <AppText
                numberOfLines={1}
                style={styles.addressTitle}
                weight="800"
              >
                {(labLocation ? locationName(labLocation) : undefined) ??
                  selectedLocation?.name ??
                  selectedZone?.zone_name ??
                  'Choose your location'}
              </AppText>
              <AppText
                color={theme.colors.textMuted}
                numberOfLines={1}
                style={styles.addressDetail}
              >
                {selectedLocation?.eta ??
                  (selectedZone?.is_custom_location
                    ? 'Services coming soon'
                    : 'Select an available service zone')}
              </AppText>
            </View>
            <ChevronDown color={theme.colors.textMuted} size={18} />
          </Pressable>

          {checkingLocation ? (
            <View style={styles.locationState}>
              <ActivityIndicator color={theme.colors.primary} size="large" />
              <AppText color={theme.colors.textMuted} style={styles.locationStateText}>
                Checking labs near you...
              </AppText>
            </View>
          ) : unserviceableLocation ? (
            <View
              style={[
                styles.unserviceableState,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <View
                style={[
                  styles.unserviceableIllustration,
                  { backgroundColor: theme.colors.primarySoft },
                ]}
              >
                <MapPin
                  color={theme.colors.primary}
                  size={38}
                  strokeWidth={1.8}
                />
                <View
                  style={[
                    styles.unserviceableIndicator,
                    {
                      backgroundColor: theme.colors.primary,
                      borderColor: theme.colors.surface,
                    },
                  ]}
                >
                  <X color="#FFFFFF" size={12} strokeWidth={3} />
                </View>
              </View>
              <AppText style={styles.unserviceableTitle} weight="800">
                Unfortunately, we do not serve your location yet.
              </AppText>
              <AppText
                color={theme.colors.textMuted}
                style={styles.unserviceableBody}
              >
                We’re working to expand our services to more locations. Please
                try selecting another location.
              </AppText>
              <Pressable
                accessibilityRole="button"
                onPress={() => navigation.navigate('CitySearch')}
                style={({ pressed }) => [
                  styles.changeLocationButton,
                  { backgroundColor: theme.colors.primary },
                  pressed && styles.pressed,
                ]}
              >
                <AppText
                  color="#FFFFFF"
                  style={styles.changeLocationText}
                  weight="700"
                >
                  Change Location
                </AppText>
              </Pressable>
            </View>
          ) : (
            <>
              <Pressable
                accessibilityLabel={
                  showGlobalStoreCare
                    ? 'Search Global Store products'
                    : 'Search tests and labs'
                }
                accessibilityRole="button"
                onPress={() =>
                  showGlobalStoreCare
                    ? navigation.navigate('ProductSearch', { mode: 'global' })
                    : navigation.navigate('Search')
                }
                style={[
                  styles.searchBar,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                    shadowColor: theme.colors.shadow,
                  },
                ]}
              >
                <Search color={theme.colors.textMuted} size={18} />
                <AppText
                  color={theme.colors.textMuted}
                  style={styles.searchPlaceholder}
                >
                  {showGlobalStoreCare
                    ? 'Search medicines & health essentials'
                    : 'Search tests or labs'}
                </AppText>
              </Pressable>

              <LinearGradient
                colors={['#102A46', '#1B3550', '#7E4548']}
                end={{ x: 1, y: 0.5 }}
                start={{ x: 0, y: 0.5 }}
                style={styles.hero}
              >
                <ImageBackground
                  source={images.homeBanner}
                  resizeMode="cover"
                  style={styles.heroImage}
                  imageStyle={styles.heroImageCorners}
                />
                <LinearGradient
                  colors={[
                    'rgba(5,23,43,0.9)',
                    'rgba(10,37,62,0.54)',
                    'rgba(93,37,47,0.22)',
                  ]}
                  end={{ x: 1, y: 0.5 }}
                  locations={[0, 0.56, 1]}
                  start={{ x: 0, y: 0.5 }}
                  style={styles.heroImageOverlay}
                />
                <AppText color="#FFA6B2" style={styles.eyebrow} weight="800">
                  —{' '}
                  {nearbyLabsLabel.toUpperCase()}
                </AppText>
                <AppText color="#FFFFFF" style={styles.heroTitle} weight="500">
                  {'Compare first. '}
                  <AppText
                    color="#FFA6B2"
                    style={styles.heroTitle}
                    weight="500"
                  >
                    {`Book\nwith confidence.`}
                  </AppText>
                </AppText>
                <AppText color="#D7E0E8" style={styles.heroBody}>
                  See accreditation, report time and the complete price.
                </AppText>
                <Pressable
                  accessibilityLabel="Find labs"
                  accessibilityRole="button"
                  onPress={() => navigation.navigate('Labs')}
                  style={[
                    styles.heroButton,
                    { backgroundColor: theme.colors.primary },
                  ]}
                >
                  <AppText
                    color="#FFFFFF"
                    style={styles.heroButtonText}
                    weight="700"
                  >
                    Find labs
                  </AppText>
                  <ArrowRight color="#FFFFFF" size={14} />
                </Pressable>
              </LinearGradient>

              {ecommerceEnabled === true ? (
                <>
                  <View style={styles.sectionHeader}>
                    <AppText style={styles.sectionTitle} weight="600">
                      {showGlobalStoreCare
                        ? 'Care at this address'
                        : 'Available for you'}
                    </AppText>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      showGlobalStoreCare
                        ? 'Explore specialised care in the Global Store'
                        : `Find home collection labs. ${labCountLabel}`
                    }
                    onPress={() =>
                      navigation.navigate(
                        showGlobalStoreCare ? 'GlobalStore' : 'Labs',
                      )
                    }
                    style={({ pressed }) => pressed && styles.pressed}
                  >
                    <LinearGradient
                      colors={['#071F35', '#123B50', '#6A3543']}
                      end={{ x: 1, y: 0.5 }}
                      start={{ x: 0, y: 0.5 }}
                      style={styles.careCard}
                    >
                      <ImageBackground
                        source={images.careImage}
                        resizeMode="cover"
                        style={styles.careImage}
                        imageStyle={styles.careImageCorners}
                      />
                      <LinearGradient
                        colors={[
                          'rgba(4,25,43,0.96)',
                          'rgba(6,35,56,0.72)',
                          'rgba(40,23,35,0.2)',
                        ]}
                        end={{ x: 1, y: 0.5 }}
                        locations={[0, 0.58, 1]}
                        start={{ x: 0, y: 0.5 }}
                        style={styles.careImageOverlay}
                      />
                      <View style={styles.careCopy}>
                        <AppText
                          color="#FFA6B2"
                          style={styles.eyebrow}
                          weight="800"
                        >
                          {showGlobalStoreCare
                            ? 'GLOBAL STORE'
                            : 'AT-HOME LABS'}
                        </AppText>
                        <AppText
                          color="#FFFFFF"
                          style={styles.careTitle}
                          weight="800"
                        >
                          {showGlobalStoreCare
                            ? `Specialised care,\ndelivered.`
                            : `Home collection in\nyour zone.`}
                        </AppText>
                        <AppText color="#C9D6E0" style={styles.careBody}>
                          {showGlobalStoreCare
                            ? 'Shipping to 194101 in 4–6 days.'
                            : 'Slots available tomorrow morning.'}
                        </AppText>
                        <View style={styles.availablePill}>
                          <AppText
                            color="#087C67"
                            style={styles.pillText}
                            weight="700"
                          >
                            {showGlobalStoreCare ? (
                              '● Available across India'
                            ) : (
                              <>
                                {currentLabCount !== null && currentLabCount > 0
                                  ? '● '
                                  : ''}
                                {labCountLabel}
                              </>
                            )}
                          </AppText>
                        </View>
                      </View>
                    </LinearGradient>
                  </Pressable>

                  <View style={styles.serviceRow}>
                    <ServiceCard
                      icon={
                        quickCommerceAvailable ? (
                          <ShoppingBasket color="#08233D" size={16} />
                        ) : (
                          <Zap color={theme.colors.textMuted} size={18} />
                        )
                      }
                      eyebrow="QUICK COMMERCE"
                      title={
                        quickCommerceAvailable
                          ? 'Essentials nearby.'
                          : "We're not here yet"
                      }
                      status={
                        quickCommerceAvailable ? '15–25 min' : 'Join waitlist'
                      }
                      gradient={
                        theme.isDark
                          ? [theme.colors.surface, '#14282A']
                          : ['#FFFFFF', '#E9FAF6']
                      }
                      statusBackground={
                        theme.isDark ? theme.colors.surfaceMuted : '#DDF7EF'
                      }
                      statusColor={
                        quickCommerceAvailable
                          ? theme.colors.success
                          : theme.colors.textMuted
                      }
                      disabled={!quickCommerceAvailable}
                      onPress={() => navigation.navigate('QuickCommerce')}
                    />
                    <ServiceCard
                      icon={<Globe color="#08233D" size={14} />}
                      eyebrow="GLOBAL STORE"
                      title="Always available."
                      status="Across India"
                      gradient={
                        theme.isDark
                          ? [theme.colors.surface, '#291A24']
                          : ['#FFFFFF', '#FCECF1']
                      }
                      statusBackground={
                        theme.isDark ? theme.colors.surfaceMuted : '#FCE7EC'
                      }
                      statusColor={theme.colors.primary}
                      onPress={() => navigation.navigate('GlobalStore')}
                    />
                  </View>
                </>
              ) : null}

              {ecommerceEnabled === false ? (
                <>
                  <BookingChooser
                    onIndividualTests={() => navigation.navigate('Labs')}
                    onHealthPackages={() => navigation.navigate('Labs')}
                    onFindLab={() => navigation.navigate('Search')}
                  />

                  {areaLabs.length > 0 && !currentLabCountError ? (
                    <FeaturedLabs
                      labs={areaLabs}
                      onSeeAll={() => navigation.navigate('Labs')}
                      onSelect={lab =>
                        navigation.navigate('LabDetails', { lab })
                      }
                    />
                  ) : null}
                </>
              ) : null}
            </>
          )}

          {unserviceableLocation ||
          (ecommerceEnabled === false && blogs.length > 0) ? (
            <View style={styles.blogSection}>
              <View style={styles.blogHeader}>
                <View style={styles.blogHeaderCopy}>
                  <AppText style={styles.sectionTitle} weight="700">
                    Good to know
                  </AppText>
                  <AppText
                    color={theme.colors.textMuted}
                    style={styles.blogSubtitle}
                  >
                    Simple reads to help you feel prepared.
                  </AppText>
                </View>
              </View>
              {unserviceableLocation && blogs.length === 0 ? (
                <AppText color={theme.colors.textMuted}>
                  No articles available right now.
                </AppText>
              ) : null}
              {blogs.map(blog => (
                <Pressable
                  key={blog.blog_id}
                  accessibilityRole="button"
                  accessibilityLabel={`Read article: ${blog.name}`}
                  onPress={() => navigation.navigate('Blog', { blog })}
                  style={[
                    styles.blogCard,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.border,
                    },
                  ]}
                >
                  {blog.banner?.url ? (
                    <Image
                      accessibilityLabel={blog.banner.alt || blog.name}
                      source={{ uri: blog.banner.url }}
                      resizeMode="cover"
                      style={styles.blogImage}
                    />
                  ) : (
                    <View
                      style={[
                        styles.blogImage,
                        { backgroundColor: theme.colors.primarySoft },
                      ]}
                    />
                  )}
                  <View style={styles.blogCopy}>
                    <AppText
                      color={theme.colors.primary}
                      style={styles.blogCategory}
                      weight="800"
                      numberOfLines={1}
                    >
                      {(blog.tags?.[0]?.tag_name || 'HEALTHCARE').toUpperCase()}
                    </AppText>
                    <AppText
                      style={styles.blogTitle}
                      weight="700"
                      numberOfLines={2}
                    >
                      {blog.name}
                    </AppText>
                    {blog.meta?.description ? (
                      <AppText
                        color={theme.colors.textMuted}
                        style={styles.blogDescription}
                        numberOfLines={2}
                      >
                        {blog.meta.description}
                      </AppText>
                    ) : null}
                    <View style={styles.blogReadButton}>
                      <AppText
                        color={theme.colors.primary}
                        style={styles.blogReadText}
                        weight="700"
                      >
                        Read article →
                      </AppText>
                    </View>
                  </View>
                </Pressable>
              ))}
            </View>
          ) : null}

          {!unserviceableLocation && (
            <>
              <AppText
                style={[styles.sectionTitle, styles.wellnessHeading]}
                weight="600"
              >
                Make time for you
              </AppText>
              <Pressable
                accessibilityHint="Opens your personalized health view"
                accessibilityLabel="Make time for you"
                accessibilityRole="button"
                onPress={() => {
                  if (token) {
                    navigation.navigate('HealthView');
                    return;
                  }
                  dispatch(requestHealthViewLogin());
                  navigation
                    .getParent()
                    ?.getParent<NativeStackNavigationProp<RootStackParamList>>()
                    ?.navigate('Login');
                }}
                style={({ pressed }) => [
                  styles.wellnessCard,
                  {
                    backgroundColor: theme.isDark
                      ? theme.colors.surface
                      : theme.colors.primarySoft2,
                    borderColor: theme.isDark ? theme.colors.border : '#F7CBD1',
                    shadowColor: theme.colors.shadow,
                  },
                  pressed && styles.pressed,
                ]}
              >
                <AppText
                  color={theme.colors.primary}
                  style={styles.eyebrow}
                  weight="800"
                >
                  A 60-SECOND CHECK-IN
                </AppText>
                <AppText style={styles.wellnessTitle} weight="800">
                  How are you feeling{`\n`}today?
                </AppText>
                <AppText
                  color={theme.colors.textMuted}
                  style={styles.wellnessBody}
                >
                  Share a little about your energy, sleep and stress for a
                  gentler next step.
                </AppText>
                <View style={styles.checkinRow}>
                  <View
                    style={[
                      styles.checkinIcon,
                      { backgroundColor: theme.colors.primary },
                    ]}
                  >
                    <ArrowRight color="#FFFFFF" size={18} />
                  </View>
                  <AppText style={styles.checkinText} weight="800">
                    Build my health view
                  </AppText>
                </View>
                <View style={styles.ringOuter}>
                  <View style={styles.ringInner} />
                </View>
              </Pressable>
            </>
          )}
        </Screen>
      </LinearGradient>

      <Modal
        animationType="slide"
        onRequestClose={() => setLocationOpen(false)}
        statusBarTranslucent
        transparent
        visible={locationOpen}
      >
        <View style={styles.modalRoot}>
          <Pressable
            accessibilityLabel="Close locations"
            onPress={() => setLocationOpen(false)}
            style={styles.modalBackdrop}
          />
          <SafeAreaView
            edges={['bottom']}
            style={[
              styles.locationSheet,
              { backgroundColor: theme.colors.surface },
            ]}
          >
            <View
              style={[
                styles.sheetHandle,
                { backgroundColor: theme.colors.border },
              ]}
            />
            <View style={styles.sheetHeader}>
              <View>
                <AppText style={styles.sheetTitle} weight="800">
                  Choose your location
                </AppText>
                <AppText
                  color={theme.colors.textMuted}
                  style={styles.sheetSubtitle}
                >
                  Areas where Haa Health is available
                </AppText>
              </View>
              <Pressable
                accessibilityLabel="Close"
                onPress={() => setLocationOpen(false)}
                style={[
                  styles.closeButton,
                  { backgroundColor: theme.colors.surfaceMuted },
                ]}
              >
                <X color={theme.colors.text} size={20} />
              </Pressable>
            </View>
            <Pressable
              onPress={() => {
                setLocationOpen(false);
                navigation.navigate('CitySearch');
              }}
              style={[
                styles.locationSearch,
                { backgroundColor: theme.colors.surfaceMuted },
              ]}
            >
              <Search color={theme.colors.textMuted} size={18} />
              <AppText
                color={theme.colors.textMuted}
                style={styles.locationInput}
              >
                Search city, area or PIN code
              </AppText>
            </Pressable>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              <Pressable
                disabled={locationBusy}
                onPress={chooseCurrentLocation}
                style={[
                  styles.locationOption,
                  { borderBottomColor: theme.colors.border },
                ]}
              >
                <View
                  style={[
                    styles.locationOptionIcon,
                    { backgroundColor: theme.colors.primarySoft },
                  ]}
                >
                  <MapPin color={theme.colors.primary} size={18} />
                </View>
                <View style={styles.locationOptionCopy}>
                  <AppText style={styles.locationName} weight="700">
                    Use my current location
                  </AppText>
                  <AppText
                    color={theme.colors.textMuted}
                    style={styles.locationDetail}
                  >
                    Detect your location automatically
                  </AppText>
                </View>
                {locationBusy ? (
                  <ActivityIndicator color={theme.colors.primary} />
                ) : (
                  <ChevronRight color={theme.colors.textMuted} size={18} />
                )}
              </Pressable>
              {locationError ? (
                <AppText
                  color={theme.colors.danger}
                  style={styles.locationStateText}
                >
                  {locationError}
                </AppText>
              ) : null}
              {recentLocations.length ? (
                <AppText
                  color={theme.colors.textMuted}
                  style={styles.locationDetail}
                >
                  RECENT LOCATIONS
                </AppText>
              ) : (
                <AppText
                  color={theme.colors.textMuted}
                  style={styles.locationStateText}
                >
                  No recent locations yet. Search or use your current location.
                </AppText>
              )}
              {recentLocations.slice(0, 3).map((place, index) => (
                <Pressable
                  key={place.placeId + index}
                  disabled={locationBusy}
                  onPress={() => choosePlace(place)}
                  style={[
                    styles.locationOption,
                    { borderBottomColor: theme.colors.border },
                  ]}
                >
                  <View
                    style={[
                      styles.locationOptionIcon,
                      { backgroundColor: theme.colors.primarySoft },
                    ]}
                  >
                    <MapPin color={theme.colors.primary} size={18} />
                  </View>
                  <View style={styles.locationOptionCopy}>
                    <AppText style={styles.locationName} weight="700">
                      {locationName(place)}
                    </AppText>
                    <AppText
                      color={theme.colors.textMuted}
                      style={styles.locationDetail}
                    >
                      {place.address}
                    </AppText>
                    <AppText
                      color={theme.colors.textMuted}
                      style={styles.locationDetail}
                    >
                      PIN: {place.pincode} ? {place.latitude}, {place.longitude}
                    </AppText>
                  </View>
                  <ChevronRight color={theme.colors.textMuted} size={18} />
                </Pressable>
              ))}
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
      {token ? (
        <BookingReviewSheet
          booking={reviewToShow}
          token={token}
          onClose={() => setPendingReview(null)}
          onWriteReview={(booking, rating) => {
            setPendingReview(null);
            navigation.navigate('BookingReview', { booking, rating });
          }}
        />
      ) : null}
    </>
  );
}

type ServiceCardProps = {
  icon: React.ReactNode;
  eyebrow: string;
  title: string;
  status: string;
  gradient: string[];
  statusBackground: string;
  statusColor: string;
  disabled?: boolean;
  onPress?: () => void;
};
function ServiceCard(props: ServiceCardProps) {
  const { theme } = useAppTheme();
  const gradientColors = props.disabled
    ? theme.isDark
      ? [theme.colors.surfaceMuted, theme.colors.surface]
      : ['#F7F7F5', '#FBFBF9']
    : props.gradient;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(props.disabled) }}
      disabled={props.disabled}
      onPress={props.onPress}
      style={styles.serviceCardPressable}
    >
      <LinearGradient
        colors={gradientColors}
        end={{ x: 1, y: 1 }}
        start={{ x: 0, y: 0 }}
        style={[
          styles.serviceCard,
          props.disabled && styles.serviceCardDisabled,
          {
            borderColor: theme.colors.border,
            shadowColor: props.disabled ? 'transparent' : theme.colors.shadow,
          },
        ]}
      >
        <View
          style={[
            styles.serviceIcon,
            props.disabled && {
              backgroundColor: theme.isDark
                ? theme.colors.surfaceMuted
                : '#FFFFFF',
            },
          ]}
        >
          {props.icon}
        </View>
        <AppText
          color={theme.colors.textMuted}
          style={styles.serviceEyebrow}
          weight="700"
        >
          {props.eyebrow}
        </AppText>
        <AppText style={styles.serviceTitle} weight="800">
          {props.title}
        </AppText>
        <View
          style={[
            styles.statusPill,
            {
              backgroundColor: props.disabled
                ? theme.isDark
                  ? theme.colors.surfaceMuted
                  : '#ECEDEB'
                : props.statusBackground,
            },
          ]}
        >
          <AppText
            color={props.statusColor}
            style={styles.servicePillText}
            weight="700"
          >
            {props.status}
          </AppText>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screenGradient: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
    paddingVertical: 5,
  },
  addressIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addressCopy: { flex: 1 },
  addressLabel: { fontSize: 8, lineHeight: 10, letterSpacing: 0.5 },
  addressTitle: { fontSize: 14, lineHeight: 18 },
  addressDetail: { fontSize: 9, lineHeight: 12 },
  pressed: { opacity: 0.65 },
  unserviceableState: {
    alignItems: 'center',
    marginTop: 18,
    borderWidth: 1,
    borderRadius: 22,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 26,
  },
  unserviceableIllustration: {
    width: 78,
    height: 78,
    borderRadius: 39,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unserviceableIndicator: {
    position: 'absolute',
    right: 9,
    bottom: 8,
    width: 23,
    height: 23,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unserviceableTitle: {
    marginTop: 20,
    textAlign: 'center',
    fontSize: 21,
    lineHeight: 28,
  },
  unserviceableBody: {
    marginTop: 10,
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 18,
  },
  changeLocationButton: {
    width: '100%',
    minHeight: 46,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
    borderRadius: 12,
    paddingHorizontal: 18,
  },
  changeLocationText: { fontSize: 13, lineHeight: 18 },
  searchBar: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 12,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    elevation: 3,
    shadowOpacity: 0.08,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  searchPlaceholder: { flex: 1, fontSize: 12, lineHeight: 16 },
  hero: {
    minHeight: 188,
    overflow: 'hidden',
    marginTop: 14,
    borderRadius: 20,
    padding: 17,
  },
  heroImage: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  heroImageCorners: { borderRadius: 20 },
  heroImageOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  heroGlow: {
    position: 'absolute',
    right: -40,
    bottom: -60,
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  eyebrow: { fontSize: 9, lineHeight: 12, letterSpacing: 1.15 },
  heroTitle: {
    marginTop: 12,
    fontSize: 23,
    lineHeight: 22,
    letterSpacing: -0.7,
  },
  heroBody: { width: '58%', marginTop: 8, fontSize: 10, lineHeight: 14 },
  heroButton: {
    height: 34,
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    marginTop: 13,
    borderRadius: 9,
    paddingHorizontal: 12,
  },
  heroButtonText: { fontSize: 10, lineHeight: 13 },
  heroArt: {
    position: 'absolute',
    right: 23,
    bottom: 23,
    transform: [{ rotate: '-18deg' }],
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14,
    marginBottom: 7,
  },
  sectionTitle: { fontSize: 18, lineHeight: 21, letterSpacing: -0.4 },
  careCard: {
    minHeight: 132,
    flexDirection: 'row',
    overflow: 'hidden',
    borderRadius: 18,
    padding: 15,
  },
  careImage: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  careImageCorners: { borderRadius: 18 },
  careImageOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  careCopy: { flex: 1, zIndex: 1 },
  careTitle: { marginTop: 7, fontSize: 19, lineHeight: 19 },
  careBody: { marginTop: 7, fontSize: 9, lineHeight: 12 },
  availablePill: {
    alignSelf: 'flex-start',
    marginTop: 8,
    borderRadius: 8,
    backgroundColor: '#D7F6EC',
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  pillText: { fontSize: 8, lineHeight: 10 },
  serviceRow: { flexDirection: 'row', gap: 12, marginTop: 12 },
  serviceCardPressable: { flex: 1, aspectRatio: 1.2 },
  serviceCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 24,
    padding: 16,
    elevation: 2,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 7,
  },
  serviceCardDisabled: {
    elevation: 0,
    shadowOpacity: 0,
  },
  serviceIcon: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
  },
  serviceEyebrow: {
    marginTop: 13,
    fontSize: 8,
    lineHeight: 10,
    letterSpacing: 0.8,
  },
  serviceTitle: { marginTop: 6, fontSize: 15, lineHeight: 19 },
  statusPill: {
    alignSelf: 'flex-start',
    marginTop: 9,
    borderRadius: 9,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  servicePillText: { fontSize: 7, lineHeight: 9 },
  blogSection: { marginTop: 20 },
  blogHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 11,
  },
  blogHeaderCopy: { flex: 1 },
  blogSubtitle: { marginTop: 3, fontSize: 11, lineHeight: 15 },
  blogCard: {
    flexDirection: 'row',
    minHeight: 146,
    overflow: 'hidden',
    borderWidth: 1,
    borderRadius: 18,
    marginBottom: 10,
  },
  blogImage: { width: 112, height: '100%', minHeight: 146 },
  blogCopy: { flex: 1, paddingHorizontal: 12, paddingVertical: 13 },
  blogCategory: { fontSize: 9, lineHeight: 12, letterSpacing: 0.5 },
  blogTitle: { marginTop: 6, fontSize: 14, lineHeight: 18 },
  blogDescription: { marginTop: 5, fontSize: 10, lineHeight: 14 },
  blogReadButton: { alignSelf: 'flex-start', marginTop: 9 },
  blogReadText: { fontSize: 11, lineHeight: 15 },
  wellnessHeading: { marginTop: 15, marginBottom: 7 },
  wellnessCard: {
    minHeight: 190,
    overflow: 'hidden',
    borderWidth: 1,
    borderRadius: 22,
    padding: 21,
    elevation: 4,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
  },
  wellnessTitle: {
    marginTop: 12,
    fontSize: 22,
    lineHeight: 23,
    letterSpacing: -0.5,
  },
  wellnessBody: { width: '67%', marginTop: 10, fontSize: 10, lineHeight: 15 },
  checkinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 16,
  },
  checkinIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkinText: { fontSize: 12, lineHeight: 15 },
  ringOuter: {
    position: 'absolute',
    right: -18,
    bottom: -70,
    width: 185,
    height: 185,
    borderRadius: 93,
    borderWidth: 22,
    borderColor: 'rgba(223,31,45,0.13)',
  },
  ringInner: {
    position: 'absolute',
    top: 20,
    left: 20,
    right: 20,
    bottom: 20,
    borderRadius: 72,
    borderWidth: 16,
    borderColor: 'rgba(8,35,61,0.1)',
  },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(2, 6, 23, 0.52)',
  },
  locationSheet: {
    maxHeight: '78%',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    paddingHorizontal: 18,
    paddingBottom: 4,
  },
  sheetHandle: {
    width: 42,
    height: 4,
    alignSelf: 'center',
    marginTop: 9,
    borderRadius: 2,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 17,
    paddingBottom: 15,
  },
  sheetTitle: { fontSize: 21, lineHeight: 26 },
  sheetSubtitle: { marginTop: 2, fontSize: 12, lineHeight: 16 },
  closeButton: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
  },
  locationSearch: {
    height: 47,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderRadius: 13,
    paddingHorizontal: 13,
    marginBottom: 8,
  },
  locationInput: { flex: 1, fontSize: 13, lineHeight: 17 },
  locationOption: {
    minHeight: 78,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
  },
  locationOptionIcon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 19,
  },
  locationOptionCopy: { flex: 1 },
  locationName: { fontSize: 14, lineHeight: 18 },
  locationDetail: { marginTop: 2, fontSize: 10, lineHeight: 14 },
  availabilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 4,
  },
  availabilityText: { fontSize: 9, lineHeight: 12 },
  noLocations: { alignItems: 'center', paddingVertical: 38 },
  noLocationsTitle: { marginTop: 10, fontSize: 15, lineHeight: 20 },
  noLocationsBody: { marginTop: 2, fontSize: 11, lineHeight: 15 },
  locationState: { alignItems: 'center', paddingVertical: 38 },
  locationStateText: {
    marginTop: 7,
    paddingHorizontal: 24,
    textAlign: 'center',
    fontSize: 10,
    lineHeight: 14,
  },
  retryButton: {
    marginTop: 13,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  retryText: { fontSize: 10, lineHeight: 13 },
});
