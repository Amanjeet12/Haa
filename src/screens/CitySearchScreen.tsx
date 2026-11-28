import { NativeStackScreenProps } from '@react-navigation/native-stack';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import MapPin from 'lucide-react-native/icons/map-pin';
import Search from 'lucide-react-native/icons/search';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '../components';
import {
  createPlacesSessionToken,
  getPlaceSuggestions,
  getPlaceDetails,
  PlaceSuggestion,
  SelectedPlace,
} from '../services/places';
import { useAppDispatch } from '../store';
import { selectLocation } from '../services/selectedLocation';

import { useAppTheme } from '../theme';
import { HomeStackParamList } from '../types/navigation';

type Props = NativeStackScreenProps<HomeStackParamList, 'CitySearch'>;

export function CitySearchScreen({ navigation }: Props) {
  const { theme } = useAppTheme();
  const dispatch = useAppDispatch();
  const [selecting, setSelecting] = useState(false);
  const sessionToken = useRef(createPlacesSessionToken());
  const mapRef = useRef<MapView>(null);
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [selectedPlace, setSelectedPlace] = useState<SelectedPlace | null>(
    null,
  );
  useEffect(() => {
    const value = query.trim();
    if (selectedPlace || value.length < 3) {
      setSuggestions([]);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        setSuggestions(
          (
            await getPlaceSuggestions(
              value,
              sessionToken.current,
              controller.signal,
            )
          ).slice(0, 6),
        );
      } catch {
        if (!controller.signal.aborted)
          setMessage('City search is unavailable. Please try again.');
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, selectedPlace]);

  useEffect(() => {
    if (selectedPlace)
      mapRef.current?.animateToRegion(
        {
          latitude: selectedPlace.latitude,
          longitude: selectedPlace.longitude,
          latitudeDelta: 0.025,
          longitudeDelta: 0.025,
        },
        500,
      );
  }, [selectedPlace]);

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: theme.colors.background }]}
    >
      <View style={styles.header}>
        <Pressable
          onPress={navigation.goBack}
          style={[styles.back, { backgroundColor: theme.colors.surface }]}
        >
          <ChevronLeft color={theme.colors.text} size={20} />
        </Pressable>
        <View>
          <AppText style={styles.title} weight="800">
            Search location
          </AppText>
          <AppText color={theme.colors.textMuted} style={styles.subtitle}>
            Find labs and delivery near you
          </AppText>
        </View>
      </View>
      <View
        style={[
          styles.search,
          {
            backgroundColor: theme.colors.surface,
            borderColor: theme.colors.border,
          },
        ]}
      >
        <Search color={theme.colors.textMuted} size={19} />
        <TextInput
          autoFocus
          value={query}
          onChangeText={value => {
            setQuery(value);
            setSelectedPlace(null);
            setMessage(null);
          }}
          placeholder="Search city, area, landmark or address"
          placeholderTextColor={theme.colors.textMuted}
          style={[
            styles.input,
            {
              color: theme.colors.text,
              fontFamily: theme.typography.fontFamily.regular,
            },
          ]}
        />
        {searching && (
          <ActivityIndicator color={theme.colors.primary} size="small" />
        )}
      </View>
      <View style={styles.preview}>
        <MapView
          ref={mapRef}
          provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
          initialRegion={{
            latitude: 28.6139,
            longitude: 77.209,
            latitudeDelta: 0.15,
            longitudeDelta: 0.15,
          }}
          style={styles.map}
        >
          {selectedPlace ? (
            <Marker
              coordinate={{
                latitude: selectedPlace.latitude,
                longitude: selectedPlace.longitude,
              }}
              title={selectedPlace.label}
              description={selectedPlace.address}
              pinColor={theme.colors.primary}
            />
          ) : null}
        </MapView>
        {suggestions.length || (!selectedPlace && message) ? (
          <View
            style={[
              styles.dropdown,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.content}
            >
              {suggestions.length > 0 && (
                <AppText
                  color={theme.colors.textMuted}
                  style={styles.sectionLabel}
                  weight="700"
                >
                  SEARCH RESULTS
                </AppText>
              )}
              {suggestions.map(item => (
                <Pressable
                  key={item.placeId}
                  disabled={selecting}
                  onPress={async () => {
                    setSelecting(true);
                    setMessage(null);
                    try {
                      const place = await getPlaceDetails(
                        item.placeId,
                        sessionToken.current,
                      );
                      Keyboard.dismiss();
                      setSuggestions([]);
                      setQuery(item.fullText);
                      setSelectedPlace(place);
                      sessionToken.current = createPlacesSessionToken();
                    } catch {
                      setMessage(
                        'Could not select this location. Please try again.',
                      );
                    } finally {
                      setSelecting(false);
                    }
                  }}
                  style={[
                    styles.row,
                    { borderBottomColor: theme.colors.border },
                  ]}
                >
                  <View
                    style={[
                      styles.pin,
                      { backgroundColor: theme.colors.primarySoft },
                    ]}
                  >
                    <MapPin color={theme.colors.primary} size={17} />
                  </View>
                  <View style={styles.copy}>
                    <AppText style={styles.name} weight="700">
                      {item.primaryText}
                    </AppText>
                    <AppText
                      color={theme.colors.textMuted}
                      style={styles.secondary}
                    >
                      {item.secondaryText}
                    </AppText>
                  </View>
                  {selecting ? (
                    <ActivityIndicator color={theme.colors.primary} />
                  ) : (
                    <ChevronRight color={theme.colors.textMuted} size={18} />
                  )}
                </Pressable>
              ))}
              {message && (
                <View
                  style={[
                    styles.message,
                    { backgroundColor: theme.colors.primarySoft },
                  ]}
                >
                  <MapPin color={theme.colors.primary} size={22} />
                  <AppText
                    color={theme.colors.primary}
                    style={styles.messageText}
                    weight="700"
                  >
                    {message}
                  </AppText>
                </View>
              )}
            </ScrollView>
          </View>
        ) : null}
        {selectedPlace ? (
          <>
            <View
              style={[
                styles.selectedAddress,
                { backgroundColor: theme.colors.surface },
              ]}
            >
              <AppText style={styles.name} weight="700">
                {selectedPlace.label}
              </AppText>
              <AppText color={theme.colors.textMuted} style={styles.secondary}>
                {selectedPlace.address}
              </AppText>
              {message ? (
                <AppText color={theme.colors.danger} style={styles.secondary}>
                  {message}
                </AppText>
              ) : null}
            </View>
            <Pressable
              accessibilityRole="button"
              disabled={selecting}
              onPress={async () => {
                setSelecting(true);
                setMessage(null);
                try {
                  await selectLocation(dispatch, selectedPlace);
                  navigation.goBack();
                } catch {
                  setMessage('Could not save this location. Please try again.');
                } finally {
                  setSelecting(false);
                }
              }}
              style={[styles.save, { backgroundColor: theme.colors.primary }]}
            >
              {selecting ? (
                <ActivityIndicator color={theme.colors.onPrimary} />
              ) : (
                <AppText color={theme.colors.onPrimary} weight="800">
                  Save location
                </AppText>
              )}
            </Pressable>
          </>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    height: 66,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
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
  title: { fontSize: 18, lineHeight: 22 },
  subtitle: { fontSize: 9, lineHeight: 12 },
  search: {
    height: 48,
    marginHorizontal: 16,
    marginBottom: 8,
    borderWidth: 1,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 13,
  },
  input: { flex: 1, height: '100%', fontSize: 13 },
  preview: { flex: 1, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16 },
  map: { flex: 1, minHeight: 180, borderRadius: 14, overflow: 'hidden' },
  selectedAddress: { padding: 14, marginTop: 12, borderRadius: 14 },
  save: {
    minHeight: 50,
    borderRadius: 14,
    marginTop: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdown: {
    position: 'absolute',
    top: 12,
    left: 16,
    right: 16,
    maxHeight: 230,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    overflow: 'hidden',
    zIndex: 2,
    elevation: 8,
  },
  content: { paddingHorizontal: 12, paddingBottom: 4 },
  sectionLabel: {
    marginTop: 14,
    marginBottom: 4,
    fontSize: 8,
    lineHeight: 11,
    letterSpacing: 0.7,
  },
  row: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 6,
  },
  pin: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  copy: { flex: 1 },
  name: { fontSize: 13, lineHeight: 17 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 4 },
  statusText: { fontSize: 8, lineHeight: 10 },
  secondary: { marginTop: 2, fontSize: 9, lineHeight: 12 },
  message: {
    marginTop: 18,
    borderRadius: 14,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  messageText: { flex: 1, fontSize: 11, lineHeight: 15 },
});
