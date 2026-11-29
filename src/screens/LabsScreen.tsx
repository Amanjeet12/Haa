import { useFocusEffect } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';

import { getLabsByLocation, LabsPage } from '../api/labs';
import { storageKeys } from '../config/app';
import { readJson } from '../storage/storage';
import { SelectedPlace } from '../services/places';
import {
  locationName,
  readRecentLocations,
  selectLocation,
} from '../services/selectedLocation';
import { AppText } from '../components';
import {
  Lab,
  LabCard,
  LabFilters,
  LabFilterSheet,
  LabFilterValues,
  LabLocation,
  LabsHeader,
  LocationSheet,
} from '../components/labs';
import { useAppDispatch } from '../store';
import { useAppTheme } from '../theme';
import { HomeStackParamList } from '../types/navigation';
import { toLab } from '../components/labs/toLab';

type Props = NativeStackScreenProps<HomeStackParamList, 'Labs'>;

export function LabsScreen({ navigation }: Props) {
  const { theme } = useAppTheme();
  const insets = useSafeAreaInsets();
  const dispatch = useAppDispatch();
  const [selectedPlace, setSelectedPlace] = useState<SelectedPlace | null>(
    null,
  );
  const [recentPlaces, setRecentPlaces] = useState<SelectedPlace[]>([]);
  const [locationsLoading, setLocationsLoading] = useState(false);
  const [locationsError, setLocationsError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState('');
  const [certification, setCertification] = useState('All labs');
  const [locationOpen, setLocationOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [advancedFilters, setAdvancedFilters] = useState<LabFilterValues>({
    sort: 'none',
    price: 'all',
  });
  const [labs, setLabs] = useState<Lab[]>([]);
  const [pageMeta, setPageMeta] = useState<LabsPage['meta'] | null>(null);
  const [labsLoading, setLabsLoading] = useState(false);
  const [moreLoading, setMoreLoading] = useState(false);
  const requestVersion = useRef(0);
  const [labsError, setLabsError] = useState<string | null>(null);

  const locations = useMemo<LabLocation[]>(
    () =>
      recentPlaces.slice(0, 3).map((place, index) => ({
        id: index,
        name: locationName(place),
        detail: place.address,
        availability: 'Saved location',
      })),
    [recentPlaces],
  );
  const location = selectedPlace
    ? locationName(selectedPlace)
    : 'Choose your location';
  const appliedCount =
    Number(advancedFilters.sort !== 'none') +
    Number(advancedFilters.price !== 'all');

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLocationsLoading(true);
      Promise.all([
        readJson<SelectedPlace>(storageKeys.selectedLocation),
        readRecentLocations(),
      ])
        .then(([place, recent]) => {
          if (active) {
            setSelectedPlace(place);
            setRecentPlaces(recent);
            setLocationsError(null);
          }
        })
        .catch(() => {
          if (active) setLocationsError('Could not load saved locations.');
        })
        .finally(() => {
          if (active) setLocationsLoading(false);
        });
      return () => {
        active = false;
      };
      // Reload saved locations when retry is pressed.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [reloadKey]),
  );

  const latitude = selectedPlace?.latitude;
  const longitude = selectedPlace?.longitude;
  const pincode = selectedPlace?.pincode;
  useEffect(() => {
    let active = true;
    requestVersion.current += 1;
    setMoreLoading(false);
    setLabs([]);
    setPageMeta(null);
    setLabsError(null);
    if (!pincode || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      setLabsLoading(false);
      return () => {
        active = false;
      };
    }
    setLabsLoading(true);
    getLabsByLocation({ latitude: latitude!, longitude: longitude!, pincode })
      .then(page => {
        if (active) {
          setLabs(page.data.map(toLab));
          setPageMeta(page.meta);
        }
      })
      .catch(error => {
        if (active)
          setLabsError(
            error instanceof Error ? error.message : 'Unable to load labs.',
          );
      })
      .finally(() => {
        if (active) setLabsLoading(false);
      });
    return () => {
      active = false;
      requestVersion.current += 1;
    };
  }, [latitude, longitude, pincode, reloadKey]);

  const loadFirstPage = useCallback(() => setReloadKey(value => value + 1), []);
  const loadMore = useCallback(async () => {
    if (
      !pincode ||
      latitude === undefined ||
      longitude === undefined ||
      labsLoading ||
      moreLoading ||
      !pageMeta?.hasMore ||
      pageMeta.nextStart === null ||
      pageMeta.nextEnd === null
    )
      return;
    const version = requestVersion.current;
    setMoreLoading(true);
    try {
      const page = await getLabsByLocation(
        { latitude, longitude, pincode },
        pageMeta.nextStart,
        pageMeta.nextEnd,
      );
      if (version !== requestVersion.current) return;
      setLabs(current => {
        const known = new Set(current.map(item => item.id));
        return [
          ...current,
          ...page.data.map(toLab).filter(item => !known.has(item.id)),
        ];
      });
      setPageMeta(page.meta);
    } catch {
      // Keep the current results if the next page cannot be loaded.
    } finally {
      if (version === requestVersion.current) setMoreLoading(false);
    }
  }, [latitude, longitude, pincode, labsLoading, moreLoading, pageMeta]);
  const visibleLabs = useMemo(
    () =>
      labs
        .filter(lab => {
          const searchable = `${lab.name} ${lab.specialties.join(' ')} ${
            lab.address ?? ''
          }`.toLowerCase();
          const matchesQuery = searchable.includes(query.trim().toLowerCase());
          const matchesCertification =
            certification === 'All labs' ||
            lab.certifications.includes(certification);
          const matchesPrice =
            advancedFilters.price === 'all' ||
            (advancedFilters.price === 'under400' && lab.price < 400) ||
            (advancedFilters.price === '400to500' &&
              lab.price >= 400 &&
              lab.price <= 500) ||
            (advancedFilters.price === 'above500' && lab.price > 500);
          return matchesQuery && matchesCertification && matchesPrice;
        })
        .sort((a, b) =>
          advancedFilters.sort === 'az'
            ? a.name.localeCompare(b.name)
            : advancedFilters.sort === 'za'
            ? b.name.localeCompare(a.name)
            : 0,
        ),
    [advancedFilters, certification, labs, query],
  );

  const chooseLocation = async (item: LabLocation) => {
    const place = recentPlaces[item.id];
    if (!place) return;
    setLocationsLoading(true);
    try {
      const selected = await selectLocation(dispatch, place);
      setSelectedPlace(selected);
      setRecentPlaces(await readRecentLocations());
      setLocationsError(null);
      setLocationOpen(false);
    } catch (error) {
      setLocationsError(
        error instanceof Error ? error.message : 'Could not select location.',
      );
    } finally {
      setLocationsLoading(false);
    }
  };
  const applyFilters = (value: LabFilterValues) => {
    setAdvancedFilters(value);
    setFiltersOpen(false);
  };

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.safe, { backgroundColor: theme.colors.background }]}
    >
      <LabsHeader
        location={location}
        labCount={pageMeta?.total ?? null}
        loadingLabs={labsLoading}
        onBack={navigation.goBack}
        onChangeLocation={() => setLocationOpen(true)}
      />
      <LabFilters
        query={query}
        selected={certification}
        appliedCount={appliedCount}
        onFilterPress={() => setFiltersOpen(true)}
        onQueryChange={setQuery}
        onSearchPress={() => navigation.navigate('Search')}
        onSelect={setCertification}
      />
      {labsLoading ? (
        <View style={styles.state}>
          <ActivityIndicator color={theme.colors.primary} size="large" />
          <AppText color={theme.colors.textMuted} style={styles.stateText}>
            Loading labs in {location}…
          </AppText>
        </View>
      ) : labsError ? (
        <View style={styles.state}>
          <AppText style={styles.emptyTitle} weight="700">
            Could not load labs
          </AppText>
          <AppText color={theme.colors.textMuted} style={styles.stateText}>
            {labsError}
          </AppText>
          <Pressable
            onPress={loadFirstPage}
            style={[styles.retry, { backgroundColor: theme.colors.primary }]}
          >
            <AppText color="#FFFFFF" style={styles.retryText} weight="700">
              Try again
            </AppText>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={visibleLabs}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <LabCard
              lab={item}
              onPress={() => navigation.navigate('LabDetails', { lab: item })}
            />
          )}
          onEndReached={loadMore}
          onEndReachedThreshold={0.35}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.list,
            { paddingBottom: Math.max(insets.bottom + 24, 36) },
          ]}
          ListHeaderComponent={
            <View style={styles.heading}>
              <AppText style={styles.title} weight="800">
                All labs
              </AppText>
              <AppText
                color={theme.colors.primary}
                style={styles.count}
                weight="700"
              >
                {pageMeta?.total ?? visibleLabs.length} lab
                {(pageMeta?.total ?? visibleLabs.length) === 1 ? '' : 's'}{' '}
                nearby
              </AppText>
            </View>
          }
          ListFooterComponent={
            moreLoading ? (
              <ActivityIndicator
                color={theme.colors.primary}
                style={styles.moreLoader}
              />
            ) : undefined
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <AppText style={styles.emptyTitle} weight="700">
                {selectedPlace ? 'No labs found' : 'Choose your location'}
              </AppText>
              <AppText color={theme.colors.textMuted} style={styles.emptyText}>
                {selectedPlace
                  ? 'Try a different lab name or filter.'
                  : 'Select a location to see labs nearby.'}
              </AppText>
            </View>
          }
        />
      )}
      <LocationSheet
        visible={locationOpen}
        selected={location}
        locations={locations}
        loading={locationsLoading}
        error={locationsError}
        onClose={() => setLocationOpen(false)}
        onSearchPress={() => {
          setLocationOpen(false);
          navigation.navigate('CitySearch');
        }}
        onRetry={loadFirstPage}
        onSelect={chooseLocation}
      />
      <LabFilterSheet
        visible={filtersOpen}
        value={advancedFilters}
        onClose={() => setFiltersOpen(false)}
        onApply={applyFilters}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  list: { paddingHorizontal: 16 },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
    marginBottom: 9,
  },
  title: { fontSize: 17, lineHeight: 22 },
  count: { fontSize: 9, lineHeight: 12 },
  state: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  stateText: {
    marginTop: 8,
    textAlign: 'center',
    fontSize: 11,
    lineHeight: 15,
  },
  empty: { alignItems: 'center', paddingVertical: 50 },
  emptyTitle: { fontSize: 15, lineHeight: 20 },
  emptyText: { marginTop: 4, fontSize: 11, lineHeight: 15 },
  retry: {
    marginTop: 14,
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  retryText: { fontSize: 10, lineHeight: 13 },
  moreLoader: { marginVertical: 16 },
});
