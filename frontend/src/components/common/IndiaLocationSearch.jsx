import React, { useEffect, useState } from 'react';
import { Search, MapPin, X } from 'lucide-react';
import { geoService } from '../../services/api';
import { useApp } from '../../context/AppContext';

export default function IndiaLocationSearch({
  activeLocation,
  onSelectLocation,
  onClear,
  placeholder = 'Search any city, village or PIN in India...',
}) {
  const { forceDemo } = useApp();
  const [query, setQuery] = useState(activeLocation || '');
  const [suggestions, setSuggestions] = useState([]);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setQuery(activeLocation || '');
  }, [activeLocation]);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2 || q === activeLocation) {
      setSuggestions([]);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const res = await geoService.suggest(q, forceDemo);
        setSuggestions(res.suggestions || []);
      } catch {
        setSuggestions([]);
      }
    }, 240);
    return () => clearTimeout(t);
  }, [query, activeLocation, forceDemo]);

  const submitQuery = (e) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (cleaned.length < 2) return;
    setOpen(false);
    onSelectLocation(cleaned);
  };

  return (
    <form onSubmit={submitQuery} className="relative flex items-center gap-1.5">
      <div className="relative">
        <Search className="w-3.5 h-3.5 text-[#7a897f] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 180)}
          placeholder={placeholder}
          aria-label="Search any place in India"
          className="pl-8 pr-7 py-2 rounded-xl bg-white border border-[#10291a]/15 text-sm w-64 sm:w-72 focus:outline-none focus:ring-2 focus:ring-[#087f5b]/30"
        />
        {(query || activeLocation) && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSuggestions([]);
              if (onClear) onClear();
            }}
            aria-label="Clear location search"
            className="absolute right-2 top-1/2 -translate-y-1/2 text-[#7a897f] hover:text-[#10291a] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}

        {open && suggestions.length > 0 && (
          <div className="absolute left-0 right-0 mt-1.5 rounded-xl bg-white border border-[#10291a]/15 shadow-xl overflow-hidden z-50 max-h-60 overflow-y-auto">
            {suggestions.map((s, idx) => (
              <button
                key={`${s.label}-${idx}`}
                type="button"
                onMouseDown={() => {
                  const chosen = s.label || s.name;
                  setQuery(chosen);
                  setOpen(false);
                  onSelectLocation(chosen);
                }}
                className="w-full text-left px-3 py-2 hover:bg-[#e5eee6] flex items-center gap-2 text-xs cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5 text-[#087f5b] shrink-0" />
                <span className="truncate font-medium text-[#10291a]">{s.label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <button
        type="submit"
        className="px-3 py-2 rounded-xl bg-[#123d2a] text-[#c6f35c] text-xs font-medium hover:bg-[#087f5b] hover:text-white transition-colors cursor-pointer"
      >
        Check
      </button>
    </form>
  );
}
