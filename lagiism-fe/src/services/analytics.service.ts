import { API_ENDPOINTS } from '../constants/api';
import { apiGet, apiPost } from '../lib/api-client';
import { VisitSummaryDto } from '../types/api';

const VISITOR_ID_KEY = 'lagiism_visitor_id';
const SESSION_RECORDED_KEY = 'lagiism_visit_recorded';

function getOrCreateVisitorId(): string {
  if (typeof window === 'undefined') return 'server';
  const existing = window.localStorage.getItem(VISITOR_ID_KEY);
  if (existing) return existing;
  const generated =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `v_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  window.localStorage.setItem(VISITOR_ID_KEY, generated);
  return generated;
}

export const analyticsService = {
  async recordVisitOncePerSession(path: string): Promise<void> {
    if (typeof window === 'undefined') return;
    if (window.sessionStorage.getItem(SESSION_RECORDED_KEY)) return;
    window.sessionStorage.setItem(SESSION_RECORDED_KEY, '1');
    try {
      await apiPost<void>(API_ENDPOINTS.PUBLIC.VISIT, {
        visitorId: getOrCreateVisitorId(),
        path: path || '/',
      });
    } catch {
      // Non-blocking telemetry: allow retry on next reload if backend was unreachable
      window.sessionStorage.removeItem(SESSION_RECORDED_KEY);
    }
  },

  getVisitSummary(): Promise<VisitSummaryDto> {
    return apiGet<VisitSummaryDto>(API_ENDPOINTS.ADMIN.VISITS);
  },
};
