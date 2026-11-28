import { apiBaseUrl } from '../config/environment';
import { apiRequest } from './client';
import { ExternalSlotRequest } from '../services/externalLabSlots';

export type LabSlot = {
  slot_id: number | string;
  lab_id: number;
  start_time: string;
  end_time: string;
  max_bookings_per_slot: number;
  isActive: boolean;
  booking_date: string;
  booked_count: number;
  available_booking_count: number;
  is_available: boolean;
  providerTimeZone?: string;
  lab?: {
    lab_id: number;
    lab_name: string;
    slug: string;
    phone: string;
    email: string;
    isActive: boolean;
  };
};

type ExternalLabSlot = {
  id: string;
  durationInMin: number;
  startTime: string;
  endTime: string;
  slotCount: number;
};

type LabSlotsResponse<T> = {
  success: number | string;
  msg: string;
  data: T[];
  provider_time_zone?: string;
};

export function normalizeExternalSlots(
  slots: ExternalLabSlot[],
  labId: number,
  bookingDate: string,
  timeZone?: string,
): LabSlot[] {
  return slots.map(slot => ({
    slot_id: slot.id,
    lab_id: labId,
    start_time: slot.startTime,
    end_time: slot.endTime,
    max_bookings_per_slot: slot.slotCount,
    isActive: true,
    booking_date: bookingDate,
    booked_count: 0,
    available_booking_count: slot.slotCount,
    is_available: slot.slotCount > 0,
    providerTimeZone: timeZone,
  }));
}

export function getLabSlots(
  labId: number,
  bookingDate: string,
): Promise<Array<LabSlot & { slot_id: number }>>;
export function getLabSlots(
  labId: number,
  bookingDate: string,
  externalRequest: ExternalSlotRequest | undefined,
): Promise<LabSlot[]>;
export async function getLabSlots(
  labId: number,
  bookingDate: string,
  externalRequest?: ExternalSlotRequest,
) {
  const response = await apiRequest<
    LabSlotsResponse<LabSlot | ExternalLabSlot>
  >(`${apiBaseUrl}/customer/lab_slots`, {
    method: 'POST',
    body: JSON.stringify(
      externalRequest ?? { lab_id: labId, booking_date: bookingDate },
    ),
  });
  if (Number(response.success) !== 1 || !Array.isArray(response.data)) {
    throw new Error(response.msg || 'Unable to fetch lab slots.');
  }
  return externalRequest
    ? normalizeExternalSlots(
        response.data as ExternalLabSlot[],
        labId,
        bookingDate,
        response.provider_time_zone,
      )
    : (response.data as LabSlot[]);
}
