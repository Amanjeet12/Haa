import { storageKeys } from '../config/app';
import { readJson, writeJson } from '../storage/storage';
import { store } from '../store';
import type { AppDispatch } from '../store';
import { setSelectedZone } from '../store/zonesSlice';
import { getAddressForCoordinates, SelectedPlace } from './places';
import { trackAppEvent } from './analytics';

export function locationName(place: SelectedPlace): string {
  const validName = (value?: string) =>
    value?.trim() && !/^\d{6}$/.test(value.trim());
  if (validName(place.label) && place.label !== 'Current location')
    return place.label;
  if (validName(place.city)) return place.city!;
  return (
    place.address
      ?.split(',')
      .map(part => part.trim())
      .find(part => validName(part) && !/^\d/.test(part)) || 'Selected location'
  );
}

export async function readRecentLocations(): Promise<SelectedPlace[]> {
  const [recent, selected] = await Promise.all([
    readJson<SelectedPlace[]>(storageKeys.recentLocations),
    readJson<SelectedPlace>(storageKeys.selectedLocation),
  ]);
  return recent ?? (selected?.pincode ? [selected] : []);
}

export async function selectLocation(
  dispatch: AppDispatch,
  place: SelectedPlace,
) {
  const address =
    !place.pincode ||
    place.placeId === 'current-location' ||
    /^\d{6}$/.test(place.label.trim())
      ? await getAddressForCoordinates(place.latitude, place.longitude)
      : undefined;
  const pincode = place.pincode || address?.pincode;
  if (!pincode) throw new Error('PIN code unavailable for this location.');
  const selected =
    place.placeId === 'current-location' && address?.address
      ? {
          ...place,
          placeId: `current-${place.latitude}-${place.longitude}`,
          label:
            address.name ||
            locationName({ ...place, address: address.address }),
          address: address.address,
          pincode,
        }
      : {
          ...place,
          label: /^\d{6}$/.test(place.label.trim())
            ? address?.name || locationName(place)
            : place.label,
          pincode,
        };
  const recent = await readRecentLocations();
  await writeJson(storageKeys.selectedLocation, selected);
  await writeJson(
    storageKeys.recentLocations,
    [
      selected,
      ...recent.filter(
        item =>
          item.placeId !== place.placeId &&
          !(
            item.latitude === place.latitude &&
            item.longitude === place.longitude
          ),
      ),
    ].slice(0, 10),
  );
  const zone = store
    .getState()
    .zones.items.find(
      item =>
        item.zone_name.trim().toLowerCase() ===
        place.label.trim().toLowerCase(),
    );
  dispatch(
    setSelectedZone(
      zone ?? {
        zone_id: 0,
        zone_name: place.label,
        createdAt: '',
        updatedAt: '',
        has_active_labs: false,
        has_zone_based_quick_delivery_vendor: false,
        is_custom_location: true,
      },
    ),
  );
  if (zone) {
    trackAppEvent('location_selected', { zone_id: String(zone.zone_id) });
  }
  return selected;
}
