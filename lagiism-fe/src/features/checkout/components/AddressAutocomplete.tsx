import { ChevronDown, X } from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface VnLocation {
  label: string;
  search: string;
  pCode: number;
  dCode: number;
  wCode: number;
}

interface ProvinceItem {
  code: number;
  name: string;
  search: string;
}

interface WardItem {
  code: number;
  name: string;
  provinceCode: number;
  search: string;
}

interface AddressAutocompleteProps {
  id?: string;
  value: VnLocation | null;
  disabled?: boolean;
  onSelect: (location: VnLocation | null) => void;
}

const API_V2_BASE = 'https://provinces.open-api.vn/api/v2';

let cachedProvinces: ProvinceItem[] | null = null;
const cachedWardsByProvince = new Map<number, WardItem[]>();
let cachedFallbackLocations: VnLocation[] | null = null;

function stripDiacritics(input: string): string {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchesTokens(haystack: string, query: string): boolean {
  const normalized = stripDiacritics(query);
  if (!normalized) return true;
  const tokens = normalized.split(' ').filter(Boolean);
  return tokens.every((t) => haystack.includes(t));
}

async function loadLocalFallback(): Promise<VnLocation[]> {
  if (cachedFallbackLocations) return cachedFallbackLocations;
  try {
    const res = await fetch('/data/vn-locations.json');
    if (!res.ok) return [];
    const data = (await res.json()) as VnLocation[];
    cachedFallbackLocations = Array.isArray(data) ? data : [];
    return cachedFallbackLocations;
  } catch {
    return [];
  }
}

async function fetchProvinces(): Promise<ProvinceItem[]> {
  if (cachedProvinces) return cachedProvinces;
  try {
    const res = await fetch(`${API_V2_BASE}/p/`, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as Array<{ code: number; name: string }>;
    if (Array.isArray(data) && data.length > 0) {
      cachedProvinces = data.map((p) => ({
        code: Number(p.code),
        name: String(p.name).trim(),
        search: stripDiacritics(p.name),
      }));
      return cachedProvinces;
    }
  } catch {
    // Fallback to local static JSON if external API is unreachable
  }

  const fallback = await loadLocalFallback();
  const map = new Map<number, ProvinceItem>();
  for (const loc of fallback) {
    if (!map.has(loc.pCode)) {
      const parts = loc.label.split(',').map((s) => s.trim());
      const pName = parts[parts.length - 1] || loc.label;
      map.set(loc.pCode, { code: loc.pCode, name: pName, search: stripDiacritics(pName) });
    }
  }
  cachedProvinces = Array.from(map.values()).sort((a, b) => a.code - b.code);
  return cachedProvinces;
}

async function fetchWardsForProvince(provinceCode: number): Promise<WardItem[]> {
  const hit = cachedWardsByProvince.get(provinceCode);
  if (hit) return hit;

  try {
    const res = await fetch(`${API_V2_BASE}/p/${provinceCode}?depth=2`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as {
      code: number;
      wards?: Array<{ code: number; name: string; province_code?: number }>;
    };
    if (Array.isArray(data.wards) && data.wards.length > 0) {
      const wards = data.wards.map((w) => ({
        code: Number(w.code),
        name: String(w.name).trim(),
        provinceCode,
        search: stripDiacritics(w.name),
      }));
      cachedWardsByProvince.set(provinceCode, wards);
      return wards;
    }
  } catch {
    // Fallback to local static JSON
  }

  const fallback = await loadLocalFallback();
  const wards = fallback
    .filter((loc) => loc.pCode === provinceCode)
    .map((loc) => {
      const wName = loc.label.split(',')[0]?.trim() || loc.label;
      return {
        code: loc.wCode,
        name: wName,
        provinceCode,
        search: stripDiacritics(wName),
      };
    });
  cachedWardsByProvince.set(provinceCode, wards);
  return wards;
}

export const AddressAutocomplete: React.FC<AddressAutocompleteProps> = ({
  id = 'co-region',
  value,
  disabled = false,
  onSelect,
}) => {
  const [provinces, setProvinces] = useState<ProvinceItem[]>(() => cachedProvinces || []);
  const [selectedProvince, setSelectedProvince] = useState<ProvinceItem | null>(null);
  const [provinceQuery, setProvinceQuery] = useState('');
  const [provinceOpen, setProvinceOpen] = useState(false);
  const [provinceIndex, setProvinceIndex] = useState(0);

  const [wards, setWards] = useState<WardItem[]>([]);
  const [loadingWards, setLoadingWards] = useState(false);
  const [wardQuery, setWardQuery] = useState('');
  const [wardOpen, setWardOpen] = useState(false);
  const [wardIndex, setWardIndex] = useState(0);

  const provinceBoxRef = useRef<HTMLDivElement | null>(null);
  const wardBoxRef = useRef<HTMLDivElement | null>(null);
  const wardInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    fetchProvinces().then((list) => {
      if (active) setProvinces(list);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedProvince) {
      setWards([]);
      return;
    }
    let active = true;
    setLoadingWards(true);
    fetchWardsForProvince(selectedProvince.code)
      .then((list) => {
        if (active) setWards(list);
      })
      .finally(() => {
        if (active) setLoadingWards(false);
      });
    return () => {
      active = false;
    };
  }, [selectedProvince?.code]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (provinceBoxRef.current && !provinceBoxRef.current.contains(e.target as Node)) {
        setProvinceOpen(false);
      }
      if (wardBoxRef.current && !wardBoxRef.current.contains(e.target as Node)) {
        setWardOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const filteredProvinces = useMemo(
    () => provinces.filter((p) => matchesTokens(p.search, provinceQuery)).slice(0, 10),
    [provinces, provinceQuery]
  );

  const filteredWards = useMemo(
    () => wards.filter((w) => matchesTokens(w.search, wardQuery)).slice(0, 10),
    [wards, wardQuery]
  );

  useEffect(() => setProvinceIndex(0), [provinceQuery, provinceOpen]);
  useEffect(() => setWardIndex(0), [wardQuery, wardOpen]);

  const handleChooseProvince = (p: ProvinceItem) => {
    setSelectedProvince(p);
    setProvinceQuery(p.name);
    setProvinceOpen(false);
    setWardQuery('');
    onSelect(null);
    window.setTimeout(() => {
      wardInputRef.current?.focus();
      setWardOpen(true);
    }, 30);
  };

  const handleChooseWard = (w: WardItem) => {
    if (!selectedProvince) return;
    const label = `${w.name}, ${selectedProvince.name}`;
    setWardQuery(w.name);
    setWardOpen(false);
    onSelect({
      label,
      search: stripDiacritics(label),
      pCode: selectedProvince.code,
      dCode: 0,
      wCode: w.code,
    });
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {/* Step 1: Tỉnh / Thành phố */}
      <div ref={provinceBoxRef} className="relative">
        <label
          htmlFor={`${id}-province`}
          className="block font-mono text-[10px] font-bold uppercase tracking-[0.05em] text-[#333333] mb-1.5"
        >
          Tỉnh / Thành phố <span className="text-red-700">*</span>
        </label>
        <div className="relative flex items-center">
          <input
            id={`${id}-province`}
            type="text"
            role="combobox"
            aria-expanded={provinceOpen}
            aria-autocomplete="list"
            autoComplete="off"
            required
            disabled={disabled}
            value={provinceQuery}
            placeholder="Chọn Tỉnh / Thành phố"
            onFocus={() => !disabled && setProvinceOpen(true)}
            onChange={(e) => {
              setProvinceQuery(e.target.value);
              setProvinceOpen(true);
              if (selectedProvince && e.target.value !== selectedProvince.name) {
                setSelectedProvince(null);
                setWardQuery('');
                onSelect(null);
              }
            }}
            onKeyDown={(e) => {
              if (!provinceOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
                setProvinceOpen(true);
                return;
              }
              if (e.key === 'ArrowDown' && filteredProvinces.length > 0) {
                e.preventDefault();
                setProvinceIndex((i) => (i + 1) % filteredProvinces.length);
              } else if (e.key === 'ArrowUp' && filteredProvinces.length > 0) {
                e.preventDefault();
                setProvinceIndex((i) => (i - 1 + filteredProvinces.length) % filteredProvinces.length);
              } else if (e.key === 'Enter' && provinceOpen && filteredProvinces[provinceIndex]) {
                e.preventDefault();
                handleChooseProvince(filteredProvinces[provinceIndex]);
              } else if (e.key === 'Escape') {
                setProvinceOpen(false);
              }
            }}
            className="w-full rounded-none shadow-none border border-[#D4D2CA] focus:border-[#111111] bg-[#F4F3EF] px-3.5 py-2.5 pr-9 text-sm text-[#111111] placeholder:text-[#6E6D68] focus:outline-none disabled:opacity-70 transition-colors"
          />
          {provinceQuery && !disabled ? (
            <button
              type="button"
              onClick={() => {
                setProvinceQuery('');
                setSelectedProvince(null);
                setWardQuery('');
                onSelect(null);
                setProvinceOpen(true);
              }}
              aria-label="Xóa Tỉnh/Thành phố"
              className="absolute right-2.5 p-1 text-[#6E6D68] hover:text-[#111111] cursor-pointer"
            >
              <X size={14} aria-hidden="true" />
            </button>
          ) : (
            <ChevronDown
              size={14}
              aria-hidden="true"
              className="absolute right-3 text-[#6E6D68] pointer-events-none"
            />
          )}
        </div>

        {provinceOpen && !disabled && (
          <ul
            role="listbox"
            className="absolute left-0 right-0 top-full z-40 mt-[-1px] rounded-none shadow-none border border-[#111111] bg-[#F4F3EF] max-h-60 overflow-y-auto divide-y divide-[#D4D2CA]"
          >
            {filteredProvinces.length === 0 ? (
              <li className="px-3.5 py-2.5 font-mono text-xs text-[#6E6D68]">
                Không tìm thấy Tỉnh / Thành phố
              </li>
            ) : (
              filteredProvinces.map((p, idx) => {
                const active = idx === provinceIndex || selectedProvince?.code === p.code;
                return (
                  <li key={p.code} role="option" aria-selected={selectedProvince?.code === p.code}>
                    <button
                      type="button"
                      onMouseEnter={() => setProvinceIndex(idx)}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleChooseProvince(p);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 text-xs rounded-none cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#111111] text-[#F4F3EF] font-semibold'
                          : 'bg-[#F4F3EF] text-[#111111] hover:bg-[#EAE8E1]'
                      }`}
                    >
                      {p.name}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        )}
      </div>

      {/* Step 2: Phường / Xã / Đặc khu */}
      <div ref={wardBoxRef} className="relative">
        <label
          htmlFor={`${id}-ward`}
          className="block font-mono text-[10px] font-bold uppercase tracking-[0.05em] text-[#333333] mb-1.5"
        >
          Phường / Xã <span className="text-red-700">*</span>
        </label>
        <div className="relative flex items-center">
          <input
            ref={wardInputRef}
            id={`${id}-ward`}
            type="text"
            role="combobox"
            aria-expanded={wardOpen}
            aria-autocomplete="list"
            autoComplete="off"
            required
            disabled={disabled || !selectedProvince}
            value={wardQuery}
            placeholder={
              !selectedProvince
                ? 'Chọn Tỉnh/TP trước'
                : loadingWards
                  ? 'Đang tải Phường / Xã...'
                  : 'Chọn Phường / Xã'
            }
            onFocus={() => !disabled && selectedProvince && setWardOpen(true)}
            onChange={(e) => {
              setWardQuery(e.target.value);
              setWardOpen(true);
              if (value) onSelect(null);
            }}
            onKeyDown={(e) => {
              if (!wardOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
                setWardOpen(true);
                return;
              }
              if (e.key === 'ArrowDown' && filteredWards.length > 0) {
                e.preventDefault();
                setWardIndex((i) => (i + 1) % filteredWards.length);
              } else if (e.key === 'ArrowUp' && filteredWards.length > 0) {
                e.preventDefault();
                setWardIndex((i) => (i - 1 + filteredWards.length) % filteredWards.length);
              } else if (e.key === 'Enter' && wardOpen && filteredWards[wardIndex]) {
                e.preventDefault();
                handleChooseWard(filteredWards[wardIndex]);
              } else if (e.key === 'Escape') {
                setWardOpen(false);
              }
            }}
            className="w-full rounded-none shadow-none border border-[#D4D2CA] focus:border-[#111111] bg-[#F4F3EF] px-3.5 py-2.5 pr-9 text-sm text-[#111111] placeholder:text-[#6E6D68] focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
          />
          {wardQuery && !disabled && selectedProvince ? (
            <button
              type="button"
              onClick={() => {
                setWardQuery('');
                onSelect(null);
                setWardOpen(true);
              }}
              aria-label="Xóa Phường/Xã"
              className="absolute right-2.5 p-1 text-[#6E6D68] hover:text-[#111111] cursor-pointer"
            >
              <X size={14} aria-hidden="true" />
            </button>
          ) : (
            <ChevronDown
              size={14}
              aria-hidden="true"
              className="absolute right-3 text-[#6E6D68] pointer-events-none"
            />
          )}
        </div>

        {wardOpen && !disabled && selectedProvince && (
          <ul
            role="listbox"
            className="absolute left-0 right-0 top-full z-40 mt-[-1px] rounded-none shadow-none border border-[#111111] bg-[#F4F3EF] max-h-60 overflow-y-auto divide-y divide-[#D4D2CA]"
          >
            {loadingWards ? (
              <li className="px-3.5 py-2.5 font-mono text-xs text-[#6E6D68]">
                Đang tải danh sách Phường / Xã...
              </li>
            ) : filteredWards.length === 0 ? (
              <li className="px-3.5 py-2.5 font-mono text-xs text-[#6E6D68]">
                Không tìm thấy Phường / Xã phù hợp
              </li>
            ) : (
              filteredWards.map((w, idx) => {
                const active = idx === wardIndex || value?.wCode === w.code;
                return (
                  <li key={w.code} role="option" aria-selected={value?.wCode === w.code}>
                    <button
                      type="button"
                      onMouseEnter={() => setWardIndex(idx)}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleChooseWard(w);
                      }}
                      className={`w-full text-left px-3.5 py-2.5 text-xs rounded-none cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#111111] text-[#F4F3EF] font-semibold'
                          : 'bg-[#F4F3EF] text-[#111111] hover:bg-[#EAE8E1]'
                      }`}
                    >
                      {w.name}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        )}
      </div>
    </div>
  );
};
