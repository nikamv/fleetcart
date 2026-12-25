import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed, Search } from 'lucide-react';

// Fix default Leaflet marker icon paths in Vite bundles
const pinIcon = L.divIcon({
  className: 'fleetcart-map-pin',
  html: '<div style="width:18px;height:18px;border-radius:9999px;background:#ef4444;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.6);"></div>',
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

const DEFAULT_CENTER = [18.5204, 73.8567]; // Pune default fallback

export default function MapLocationPicker({ lat, lng, onSelect }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState('');

  const parsedLat = lat !== '' && lat != null && Number.isFinite(Number(lat)) ? Number(lat) : null;
  const parsedLng = lng !== '' && lng != null && Number.isFinite(Number(lng)) ? Number(lng) : null;

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;

    const initial = parsedLat != null && parsedLng != null ? [parsedLat, parsedLng] : DEFAULT_CENTER;
    const map = L.map(containerRef.current, { center: initial, zoom: parsedLat != null ? 15 : 12 });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker(initial, { icon: pinIcon, draggable: true }).addTo(map);
    if (parsedLat == null || parsedLng == null) {
      marker.setOpacity(0.45);
    }

    const emit = (latVal, lngVal) => {
      marker.setOpacity(1);
      onSelect(Number(latVal.toFixed(6)), Number(lngVal.toFixed(6)));
    };

    map.on('click', (e) => {
      marker.setLatLng(e.latlng);
      emit(e.latlng.lat, e.latlng.lng);
    });

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      emit(pos.lat, pos.lng);
    });

    mapRef.current = map;
    markerRef.current = marker;

    setTimeout(() => map.invalidateSize(), 150);

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Sync manual lat/lng input edits onto the map pin
  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    if (parsedLat != null && parsedLng != null) {
      markerRef.current.setLatLng([parsedLat, parsedLng]);
      markerRef.current.setOpacity(1);
    }
  }, [parsedLat, parsedLng]);

  const handleSearch = async () => {
    if (!query.trim()) return;
    setSearching(true);
    setSearchError('');
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query.trim())}`,
      );
      const data = await res.json();
      if (!Array.isArray(data) || data.length === 0) {
        setSearchError('Location not found. Try a broader city or area name.');
        return;
      }
      const nextLat = Number(Number(data[0].lat).toFixed(6));
      const nextLng = Number(Number(data[0].lon).toFixed(6));
      mapRef.current?.setView([nextLat, nextLng], 15);
      markerRef.current?.setLatLng([nextLat, nextLng]);
      markerRef.current?.setOpacity(1);
      onSelect(nextLat, nextLng);
    } catch {
      setSearchError('Could not search map right now.');
    } finally {
      setSearching(false);
    }
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setSearchError('Geolocation is not supported in this browser.');
      return;
    }
    setSearchError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        mapRef.current?.setView([nextLat, nextLng], 16);
        markerRef.current?.setLatLng([nextLat, nextLng]);
        markerRef.current?.setOpacity(1);
        onSelect(nextLat, nextLng);
      },
      () => setSearchError('Location permission denied.'),
    );
  };

  return (
    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleSearch();
              }
            }}
            placeholder="Search area, street, or city on map..."
            className="w-full rounded-lg border border-slate-200 bg-surface py-1.5 pl-8 pr-3 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>
        <button
          type="button"
          onClick={handleSearch}
          disabled={searching}
          className="rounded-lg border border-slate-200 bg-surface px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          {searching ? 'Finding...' : 'Search'}
        </button>
        <button
          type="button"
          onClick={useCurrentLocation}
          className="flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-500"
        >
          <LocateFixed size={13} /> Use GPS
        </button>
      </div>

      {searchError && <p className="text-xs text-red-400">{searchError}</p>}

      <div ref={containerRef} className="h-56 w-full overflow-hidden rounded-lg border border-slate-200" />
      <p className="text-xs text-slate-500">
        Click anywhere on the map or drag the red pin to set the exact branch latitude &amp; longitude.
      </p>
    </div>
  );
}
