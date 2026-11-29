import { apiBaseUrl } from '../config/environment';
import { apiRequest } from './client';

type LabTest = {
  lab_test_id?: number;
  test_id?: number;
  test_timing?: string;
  final_price?: number;
  offer_price?: string;
  normal_price?: string;
  test?: {
    test_id?: number;
    test_type?: 'individual_test' | 'health_package';
    test_name?: string;
    tags?: string[];
    category?: {
      category_name?: string;
      category_type?: 'individual_test' | 'health_package';
    };
  };
};

export type ApiLab = {
  lab_id: number;
  zone_id: number;
  lab_name: string;
  opening_hour?: string;
  slug?: string;
  address?: {
    city?: string;
    state?: string;
    pincode?: string;
    address_line_1?: string;
  };
  image?: string;
  banner?: { mobile?: { url?: string }; desktop?: { url?: string } };
  certifications?: string[];
  tags?: string[];
  avg_rating?: string;
  rating_count?: number;
  minimum_price_test?: LabTest | null;
};

export type LabsPage = {
  data: ApiLab[];
  meta: {
    start: number;
    end: number;
    limit: number;
    total: number;
    hasMore: boolean;
    nextStart: number | null;
    nextEnd: number | null;
  };
};

type LabsResponse = LabsPage & { success: number | string; msg: string };

export async function getLabsByLocation(
  location: {
    latitude: number;
    longitude: number;
    pincode: string;
  },
  start?: number,
  end?: number,
  search?: string,
): Promise<LabsPage> {
  const query = `lat=${encodeURIComponent(
    location.latitude,
  )}&lng=${encodeURIComponent(location.longitude)}&pincode=${encodeURIComponent(
    location.pincode,
  )}`;
  const pagination =
    start !== undefined && end !== undefined
      ? `&start=${start}&end=${end}`
      : '';
  const searchParam = search?.trim()
    ? `&search=${encodeURIComponent(search.trim())}`
    : '';
  const url = `${apiBaseUrl}/customer/labs/location?${query}${pagination}${searchParam}`;
  console.log('[Labs location] Request URL:', url);
  const response = await apiRequest<LabsResponse>(url);
  if (Number(response.success) !== 1 || !Array.isArray(response.data)) {
    throw new Error(response.msg || 'Unable to fetch labs.');
  }
  return { data: response.data, meta: response.meta };
}

export async function getLabsByZone(
  zoneId: number,
  start?: number,
  end?: number,
  search?: string,
): Promise<LabsPage> {
  const params: string[] = [];
  if (start !== undefined && end !== undefined) {
    params.push(`start=${start}`, `end=${end}`);
  }
  if (search?.trim())
    params.push(`search=${encodeURIComponent(search.trim())}`);
  const query = params.length ? `?${params.join('&')}` : '';
  const response = await apiRequest<LabsResponse>(
    `${apiBaseUrl}/customer/zones/${zoneId}/labs${query}`,
  );
  if (Number(response.success) !== 1 || !Array.isArray(response.data)) {
    throw new Error(response.msg || 'Unable to fetch labs.');
  }
  return { data: response.data, meta: response.meta };
}
