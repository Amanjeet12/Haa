import { FamilyMember } from '../api/familyMembers';
import { CartTest } from '../store/cartSlice';

export type ExternalSlotRequest = {
  lab_id: number;
  booking_date: string;
  pincode: string;
  patients: Array<{
    name: string;
    gender: string;
    age: number;
    ageType: 'YEAR';
    items: Array<{ id: string; type: string; name: string }>;
  }>;
  isFemalePatientExistsInThisAppointment: boolean;
};

export function buildExternalSlotRequest(
  labId: number,
  bookingDate: string,
  pincode: string,
  tests: CartTest[],
  members: FamilyMember[],
): ExternalSlotRequest {
  if (!/^\d{6}$/.test(pincode))
    throw new Error('Select a collection address with a valid PIN code.');
  if (!tests.length || tests.some(test => !test.beneficiaryIds.length))
    throw new Error('Assign every test to a saved patient.');
  const ids = [...new Set(tests.flatMap(test => test.beneficiaryIds))];
  const patients = ids.map(id => {
    const member = members.find(item => `member-${item.member_id}` === id);
    const gender = member?.gender.trim().toUpperCase();
    if (
      !member ||
      !member.name.trim() ||
      !Number.isFinite(member.age) ||
      member.age < 0 ||
      !gender ||
      !['MALE', 'FEMALE'].includes(gender)
    ) {
      throw new Error(
        'Add a saved patient with name, age and gender for every test.',
      );
    }
    const items = tests
      .filter(test => test.beneficiaryIds.includes(id))
      .map(({ labTest }) => {
        const product = labTest.provider_product;
        if (
          !product?.provider_product_id ||
          !product.provider_product_type ||
          !product.name
        )
          throw new Error(
            'Provider product details are missing. Please reselect the test.',
          );
        return {
          id: product.provider_product_id,
          type: product.provider_product_type.toUpperCase(),
          name: product.name,
        };
      });
    return {
      name: member.name,
      gender,
      age: member.age,
      ageType: 'YEAR' as const,
      items,
    };
  });
  return {
    lab_id: labId,
    booking_date: bookingDate,
    pincode,
    patients,
    isFemalePatientExistsInThisAppointment: patients.some(
      patient => patient.gender === 'FEMALE',
    ),
  };
}
