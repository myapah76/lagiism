import { Loader2, MapPin } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { locationService } from '../../../services/location.service';
import { LocationSuggestionDto } from '../../../types/api';

interface StreetAddressAutocompleteProps {
  id?: string;
  countryId: string;
  value: string;
  disabled?: boolean;
  placeholder?: string;
  onChange: (nextValue: string) => void;
  onSelectSuggestion: (suggestion: LocationSuggestionDto) => void;
}

export const StreetAddressAutocomplete: React.FC<StreetAddressAutocompleteProps> = ({
  id = 'co-street',
  countryId,
  value,
  disabled = false,
  placeholder = 'Số nhà, tên đường...',
  onChange,
  onSelectSuggestion,
}) => {
  const [suggestions, setSuggestions] = useState<LocationSuggestionDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const skipNextFetchRef = useRef(false);

  const isVietnam = countryId === 'VN';

  useEffect(() => {
    if (!isVietnam || disabled) {
      setSuggestions([]);
      setIsOpen(false);
      return;
    }
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }
    const trimmed = value.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setIsOpen(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const res = await locationService.autocomplete(trimmed, countryId);
        if (!cancelled) {
          setSuggestions(res);
          setHighlightedIndex(0);
          setIsOpen(res.length > 0);
        }
      } catch {
        if (!cancelled) {
          setSuggestions([]);
          setIsOpen(false);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [value, countryId, isVietnam, disabled]);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen]);

  const handleChoose = (item: LocationSuggestionDto) => {
    skipNextFetchRef.current = true;
    setIsOpen(false);
    setSuggestions([]);
    onSelectSuggestion(item);
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="relative flex items-center">
        <input
          id={id}
          type="text"
          role={isVietnam ? 'combobox' : undefined}
          aria-expanded={isVietnam ? isOpen : undefined}
          aria-autocomplete={isVietnam ? 'list' : undefined}
          autoComplete="off"
          required
          disabled={disabled}
          value={value}
          placeholder={placeholder}
          onFocus={() => {
            if (isVietnam && !disabled && suggestions.length > 0) {
              setIsOpen(true);
            }
          }}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (!isOpen || suggestions.length === 0) return;
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setHighlightedIndex((prev) => (prev + 1) % suggestions.length);
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setHighlightedIndex((prev) => (prev - 1 + suggestions.length) % suggestions.length);
            } else if (e.key === 'Enter' && suggestions[highlightedIndex]) {
              e.preventDefault();
              handleChoose(suggestions[highlightedIndex]);
            } else if (e.key === 'Escape') {
              setIsOpen(false);
            }
          }}
          className="w-full rounded-none shadow-none border border-[#D4D2CA] focus:border-[#111111] bg-[#F4F3EF] px-3.5 py-2.5 pr-9 text-sm text-[#111111] placeholder:text-[#6E6D68] focus:outline-none disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
        />
        {isVietnam && (
          <span className="absolute right-3 text-[#6E6D68] pointer-events-none">
            {loading ? (
              <Loader2 size={14} className="animate-spin" aria-hidden="true" />
            ) : (
              <MapPin size={14} aria-hidden="true" />
            )}
          </span>
        )}
      </div>

      {isVietnam && isOpen && !disabled && suggestions.length > 0 && (
        <ul
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-[-1px] rounded-none shadow-none border border-[#111111] bg-[#F4F3EF] max-h-64 overflow-y-auto divide-y divide-[#D4D2CA]"
        >
          {suggestions.map((item, idx) => {
            const active = idx === highlightedIndex;
            return (
              <li
                key={`${item.address}-${item.wardId || idx}`}
                role="option"
                aria-selected={active}
              >
                <button
                  type="button"
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    handleChoose(item);
                  }}
                  className={`w-full text-left px-3.5 py-2.5 rounded-none cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#111111] text-[#F4F3EF]'
                      : 'bg-[#F4F3EF] text-[#111111] hover:bg-[#111111] hover:text-[#F4F3EF]'
                  }`}
                >
                  <p className="text-xs font-semibold leading-snug">
                    {item.streetLine || item.adminLabel}
                  </p>
                  {item.streetLine && item.adminLabel && (
                    <p
                      className={`text-[11px] mt-0.5 ${
                        active ? 'text-[#F4F3EF]/75' : 'text-[#6E6D68]'
                      }`}
                    >
                      {item.adminLabel}
                    </p>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
