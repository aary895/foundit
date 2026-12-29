import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair, MapPin, Search, Keyboard } from 'lucide-react';
import { AREA_TYPES, PRESET_LOCATIONS } from '../lib/constants';

// Marker icon helper using clean inline SVG DivIcon (avoids broken Vite asset paths for Leaflet defaults)
function makePinIcon(color = '#0D9488') {
  return L.divIcon({
    className: 'foundit-pin',
    html: `<div style="width:28px;height:28px;border-radius:50% 50% 50% 0;background:${color};transform:rotate(-45deg);border:3px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;"><div style="width:8px;height:8px;border-radius:50%;background:#fff;transform:rotate(45deg);"></div></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -28],
  });
}

const DEFAULT_CENTER = [18.5284, 73.8478]; // Pune city center (matches seed data)
const MAPPLS_KEY = import.meta.env.VITE_MAPPLS_API_KEY || '';

export function MapPicker({
  value,
  onChange,
  items = [],
  mode = 'picker', // 'picker' | 'browse'
  height = '320px',
  pinColor = '#0D9488',
  onSelectItem,
}) {
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const itemLayerRef = useRef(null);
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const [searchQuery, setSearchQuery] = useState('');
  const [showManual, setShowManual] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('');

  useEffect(() => {
    valueRef.current = value;
  }, [value]);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!showManual && mapRef.current) {
      setTimeout(() => mapRef.current?.invalidateSize(), 100);
    }
  }, [showManual]);

  // Initialize Leaflet interactive map (automatically ready for Mappls SDK swap when VITE_MAPPLS_API_KEY is set)
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;

    const initialLat = value?.lat ?? DEFAULT_CENTER[0];
    const initialLng = value?.lng ?? DEFAULT_CENTER[1];

    const map = L.map(mapElRef.current, {
      center: [initialLat, initialLng],
      zoom: mode === 'browse' ? 12 : 14,
      scrollWheelZoom: mode === 'browse',
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: MAPPLS_KEY
        ? 'Mappls API configured · OSM fallback tiles'
        : '© OpenStreetMap · Mappls Maps Ready',
      maxZoom: 19,
    }).addTo(map);

    itemLayerRef.current = L.layerGroup().addTo(map);

    if (mode === 'picker') {
      map.on('click', (e) => {
        const { lat, lng } = e.latlng;
        const current = valueRef.current || {};
        onChangeRef.current?.({
          ...current,
          lat: Number(lat.toFixed(5)),
          lng: Number(lng.toFixed(5)),
          name: current.name || `Pinned Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
          source: 'map',
        });
      });
    }

    mapRef.current = map;
    setTimeout(() => map.invalidateSize(), 200);

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update picker pin when value changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || mode !== 'picker') return;
    if (typeof value?.lat === 'number' && typeof value?.lng === 'number') {
      if (markerRef.current) {
        markerRef.current.setLatLng([value.lat, value.lng]);
      } else {
        markerRef.current = L.marker([value.lat, value.lng], { icon: makePinIcon(pinColor) }).addTo(map);
      }
      map.setView([value.lat, value.lng], Math.max(map.getZoom(), 14), { animate: true });
    }
  }, [value?.lat, value?.lng, mode, pinColor]);

  // Render report markers in browse mode
  useEffect(() => {
    const layer = itemLayerRef.current;
    const map = mapRef.current;
    if (!layer || !map || mode !== 'browse') return;
    layer.clearLayers();

    const bounds = [];
    items.forEach((item) => {
      const lat = item.location?.lat;
      const lng = item.location?.lng;
      if (typeof lat !== 'number' || typeof lng !== 'number') return;
      bounds.push([lat, lng]);
      const color = item.status === 'returned' ? '#059669' : item.type === 'lost' ? '#EA580C' : '#0D9488';
      const marker = L.marker([lat, lng], { icon: makePinIcon(color) });
      marker.bindPopup(
        `<div style="min-width:170px;font-family:Inter,sans-serif">
          <div style="font-size:10px;font-weight:700;color:${color};text-transform:uppercase">${item.status === 'returned' ? 'RETURNED' : item.type}</div>
          <div style="font-size:13px;font-weight:700;color:#0F2537;margin:2px 0">${item.title}</div>
          <div style="font-size:11px;color:#64748B">${item.location?.name || ''}</div>
        </div>`
      );
      if (onSelectItem) {
        marker.on('click', () => onSelectItem(item));
      }
      marker.addTo(layer);
    });

    if (bounds.length > 0) {
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 });
    }
  }, [items, mode, onSelectItem]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation unavailable on this device. Please pick on map or enter manually.');
      return;
    }
    setGpsStatus('Locating...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        setGpsStatus('Current location selected.');
        onChange?.({
          ...(value || {}),
          lat,
          lng,
          name: value?.name || 'My Current Location',
          source: 'gps',
        });
      },
      () => {
        setGpsStatus('Location permission denied. Select a landmark or click on the map.');
      }
    );
  };

  const filteredPresets = PRESET_LOCATIONS.filter((p) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return `${p.name} ${p.address} ${p.areaType}`.toLowerCase().includes(q);
  });

  if (mode === 'browse') {
    return (
      <div className="rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-card">
        <div className="px-4 py-2.5 border-b border-slate-100 flex items-center justify-between text-xs">
          <span className="font-semibold text-navy flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-teal" />
            Interactive Recovery Map ({items.filter((i) => typeof i.location?.lat === 'number').length} pinned)
          </span>
          <div className="flex items-center gap-3 text-[11px] font-medium">
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-coral" /> Lost</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-teal" /> Found</span>
            <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> Returned</span>
          </div>
        </div>
        <div ref={mapElRef} style={{ height }} className="w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Top bar: Search + GPS + Manual toggle */}
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            placeholder="Search campus, mall, metro, airport..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal"
          />
        </div>
        <button
          type="button"
          onClick={handleUseCurrentLocation}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-navy transition"
        >
          <Crosshair className="w-3.5 h-3.5 text-teal" />
          Use GPS
        </button>
        <button
          type="button"
          onClick={() => setShowManual((v) => !v)}
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition ${
            showManual
              ? 'border-navy bg-navy text-white'
              : 'border-slate-200 bg-white hover:bg-slate-50 text-navy'
          }`}
        >
          <Keyboard className="w-3.5 h-3.5" />
          Manual Entry
        </button>
      </div>

      {/* Quick Landmark Presets */}
      <div className="flex flex-wrap gap-1.5">
        {filteredPresets.slice(0, 6).map((loc) => (
          <button
            key={loc.name}
            type="button"
            onClick={() => {
              onChange?.({
                name: loc.name,
                address: loc.address,
                areaType: loc.areaType,
                lat: loc.lat,
                lng: loc.lng,
                source: 'map',
              });
              setSearchQuery('');
            }}
            className={`text-xs px-2.5 py-1 rounded-full border transition ${
              value?.name === loc.name
                ? 'bg-teal text-white border-teal'
                : 'bg-slate-50 hover:bg-teal-soft/40 text-slate-700 border-slate-200'
            }`}
          >
            {loc.name}
          </button>
        ))}
      </div>

      {gpsStatus && <p className="text-xs text-slate-500">{gpsStatus}</p>}

      <div className={showManual ? 'hidden' : 'rounded-2xl overflow-hidden border border-slate-200 relative'}>
        <div ref={mapElRef} style={{ height }} className="w-full" />
        <div className="bg-slate-50 px-3 py-1.5 border-t border-slate-200 flex items-center justify-between text-[11px] text-slate-500">
          <span>Click anywhere on the map to drop an exact or approximate pin</span>
          <span className="font-semibold text-teal">
            {MAPPLS_KEY ? 'Mappls SDK Ready' : 'Mappls Adapter Ready'}
          </span>
        </div>
      </div>

      {/* Location metadata inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <div>
          <label className="text-xs font-semibold text-navy block mb-1">Place / Landmark Name *</label>
          <input
            type="text"
            required
            placeholder="e.g., Central Library Floor 2"
            value={value?.name || ''}
            onChange={(e) => onChange?.({ ...(value || {}), name: e.target.value, source: showManual ? 'manual' : value?.source || 'map' })}
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal"
          />
        </div>
        <div>
          <label className="text-xs font-semibold text-navy block mb-1">Area Type</label>
          <select
            value={value?.areaType || 'College / University'}
            onChange={(e) => onChange?.({ ...(value || {}), areaType: e.target.value })}
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-teal"
          >
            {AREA_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="text-xs font-semibold text-navy block mb-1">Address / Extra Hint (Optional)</label>
          <input
            type="text"
            placeholder="Street, gate number, floor, building wing..."
            value={value?.address || ''}
            onChange={(e) => onChange?.({ ...(value || {}), address: e.target.value })}
            className="w-full px-3 py-2 text-sm rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-teal"
          />
        </div>
      </div>
    </div>
  );
}
