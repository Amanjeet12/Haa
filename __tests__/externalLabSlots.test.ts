import { buildExternalSlotRequest } from '../src/services/externalLabSlots';
import type { FamilyMember } from '../src/api/familyMembers';
import type { CartTest } from '../src/store/cartSlice';

const members = [
  { member_id: 1, name: 'Asha', age: 30, gender: 'female' },
  { member_id: 2, name: 'Raj', age: 40, gender: 'male' },
] as FamilyMember[];
const tests = [
  {
    beneficiaryIds: ['member-1', 'member-2'],
    labTest: {
      provider_product: {
        provider_product_id: 'A',
        provider_product_type: 'ssku',
        name: 'Package A',
      },
    },
  },
  {
    beneficiaryIds: ['member-1'],
    labTest: {
      provider_product: {
        provider_product_id: 'B',
        provider_product_type: 'test',
        name: 'Test B',
      },
    },
  },
] as CartTest[];

test('builds provider items for each assigned patient', () => {
  expect(
    buildExternalSlotRequest(15, '2026-11-26', '829127', tests, members),
  ).toEqual({
    lab_id: 15,
    booking_date: '2026-11-26',
    pincode: '829127',
    patients: [
      {
        name: 'Asha',
        gender: 'FEMALE',
        age: 30,
        ageType: 'YEAR',
        items: [
          { id: 'A', type: 'SSKU', name: 'Package A' },
          { id: 'B', type: 'TEST', name: 'Test B' },
        ],
      },
      {
        name: 'Raj',
        gender: 'MALE',
        age: 40,
        ageType: 'YEAR',
        items: [{ id: 'A', type: 'SSKU', name: 'Package A' }],
      },
    ],
    isFemalePatientExistsInThisAppointment: true,
  });
});

test('requires a valid collection PIN and complete patient and provider details', () => {
  expect(() =>
    buildExternalSlotRequest(15, '2026-11-26', '', tests, members),
  ).toThrow(/PIN code/);
  expect(() =>
    buildExternalSlotRequest(15, '2026-11-26', '829127', tests, []),
  ).toThrow(/saved patient/);
  expect(() =>
    buildExternalSlotRequest(
      15,
      '2026-11-26',
      '829127',
      [
        {
          ...tests[0],
          labTest: { ...tests[0].labTest, provider_product: null },
        },
      ],
      members,
    ),
  ).toThrow(/Provider product/);
});
