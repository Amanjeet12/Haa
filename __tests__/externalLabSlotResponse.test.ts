import { normalizeExternalSlots } from '../src/api/labSlots';

test('maps provider slots without changing their IDs or midnight end times', () => {
  expect(
    normalizeExternalSlots(
      [
        {
          id: '003',
          durationInMin: 60,
          startTime: '23:00',
          endTime: '00:00',
          slotCount: 5,
        },
        {
          id: '4',
          durationInMin: 60,
          startTime: '23:20',
          endTime: '00:20',
          slotCount: 0,
        },
      ],
      15,
      '2026-11-28',
      'Asia/Kolkata',
    ),
  ).toEqual([
    expect.objectContaining({
      slot_id: '003',
      start_time: '23:00',
      end_time: '00:00',
      booking_date: '2026-11-28',
      available_booking_count: 5,
      is_available: true,
      providerTimeZone: 'Asia/Kolkata',
    }),
    expect.objectContaining({
      slot_id: '4',
      available_booking_count: 0,
      is_available: false,
    }),
  ]);
});
