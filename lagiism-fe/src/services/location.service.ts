import { API_ENDPOINTS } from '../constants/api';
import { apiGet } from '../lib/api-client';
import { LocationSuggestionDto } from '../types/api';

export const locationService = {
  autocomplete(query: string, countryId = 'VN'): Promise<LocationSuggestionDto[]> {
    return apiGet<LocationSuggestionDto[]>(API_ENDPOINTS.PUBLIC.LOCATIONS_AUTOCOMPLETE, {
      params: { countryId, query },
    });
  },
};
