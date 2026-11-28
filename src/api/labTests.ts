import { apiBaseUrl } from '../config/environment';
import { apiRequest } from './client';
import { LabsPage } from './labs';
import { storageKeys } from '../config/app';
import { readJson } from '../storage/storage';

export type LabTestType = 'individual_test' | 'health_package';

export type LabTestItem = {
  lab_test_id: number;
  lab_id: number;
  test_id: number;
  normal_price: string;
  offer_price: string;
  test_timing: string | null;
  isActive: boolean;
  lab?: { fulfillment_type?: 'internal' | 'external_provider' };
  provider_product?: {
    provider_product_id: string;
    provider_product_type: string;
    name: string;
  } | null;
  test: {
    test_id: number;
    category_id: number;
    test_type: LabTestType;
    test_name: string;
    test_code: string;
    description: string | null;
    requirements?: {
      sample_type?: string;
      fasting_duration?: number | null;
      fasting_required?: boolean;
      isFastingRequired?: boolean | null;
      isHomeCollectible?: boolean | null;
    };
    included_tests?: Array<
      string | { code?: string; name: string; groupName?: string }
    > | null;
    images?: string[];
    tags?: string[];
    category?: {
      category_id: number;
      category_name: string;
      category_type: LabTestType;
      image?: string;
    };
  };
};

export function fastingRequired(item: LabTestItem): boolean | undefined {
  return item.lab?.fulfillment_type === 'external_provider'
    ? item.test.requirements?.isFastingRequired ?? undefined
    : item.test.requirements?.fasting_required;
}

export function fastingLabel(item: LabTestItem): string {
  const fasting = fastingRequired(item);
  if (fasting === undefined)
    return item.lab?.fulfillment_type === 'external_provider'
      ? 'Contact lab'
      : 'Not required';
  if (!fasting) return 'Not required';
  const duration = item.test.requirements?.fasting_duration;
  return duration ? `${duration} hours` : 'Required';
}

type LabTestsResponse = {
  success: number | string;
  msg: string;
  data: LabTestItem[];
  meta: LabsPage['meta'];
};

export async function getLabTests(
  labId: number,
  testType: LabTestType,
  start?: number,
  end?: number,
) {
  const location = await readJson<{ pincode?: string }>(
    storageKeys.selectedLocation,
  );
  if (!location?.pincode?.trim()) {
    throw new Error('Please select a location with a PIN code to view tests.');
  }
  const params = new URLSearchParams({
    test_type: testType,
    pincode: location.pincode.trim(),
  });
  if (start !== undefined) params.set('start', String(start));
  if (end !== undefined) params.set('end', String(end));
  const response = await apiRequest<LabTestsResponse>(
    `${apiBaseUrl}/customer/labs/${labId}/tests?${params.toString()}`,
  );
  if (Number(response.success) !== 1 || !Array.isArray(response.data)) {
    throw new Error(response.msg || 'Unable to fetch lab tests.');
  }
  return response;
}
