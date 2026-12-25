import { useEffect, useMemo, useRef } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../lib/theme';

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Live Leaflet + OpenStreetMap route map showing Branch, Customer drop, and moving Delivery Partner bike.
 */
export default function LiveTrackingMap({ order }) {
  const webRef = useRef(null);
  const branchLat = order?.kitchen?.latitude ?? null;
  const branchLng = order?.kitchen?.longitude ?? null;
  const customerLat = order?.deliveryLat ?? null;
  const customerLng = order?.deliveryLng ?? null;
  const partnerLat = order?.partner?.currentLat ?? branchLat ?? customerLat;
  const partnerLng = order?.partner?.currentLng ?? branchLng ?? customerLng;

  const hasCoords =
    (branchLat != null && branchLng != null) ||
    (customerLat != null && customerLng != null) ||
    (partnerLat != null && partnerLng != null);

  const distKm = useMemo(() => {
    if (partnerLat != null && partnerLng != null && customerLat != null && customerLng != null) {
      return haversineKm(partnerLat, partnerLng, customerLat, customerLng).toFixed(1);
    }
    return null;
  }, [partnerLat, partnerLng, customerLat, customerLng]);

  const initialCenter = useMemo(() => {
    const lat = partnerLat ?? customerLat ?? branchLat ?? 18.5204;
    const lng = partnerLng ?? customerLng ?? branchLng ?? 73.8567;
    return { lat, lng };
    // intentionally computed once per order id so map doesn't reload on every GPS tick
  }, [order?.id]);

  // Smoothly move bike marker & route polyline when partner GPS updates
  useEffect(() => {
    if (Platform.OS === 'web' || !webRef.current || partnerLat == null || partnerLng == null) return;
    const js = `
      if (window.__updatePartnerPos) {
        window.__updatePartnerPos(${Number(partnerLat)}, ${Number(partnerLng)}, ${branchLat ?? 'null'}, ${branchLng ?? 'null'}, ${customerLat ?? 'null'}, ${customerLng ?? 'null'});
      }
      true;
    `;
    webRef.current.injectJavaScript(js);
  }, [partnerLat, partnerLng, branchLat, branchLng, customerLat, customerLng]);

  const html = useMemo(() => {
    const bLat = branchLat ?? 'null';
    const bLng = branchLng ?? 'null';
    const cLat = customerLat ?? 'null';
    const cLng = customerLng ?? 'null';
    const pLat = partnerLat ?? 'null';
    const pLng = partnerLng ?? 'null';

    return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #09090b; }
    .pin { display: flex; align-items: center; justify-content: center; border-radius: 999px; box-shadow: 0 2px 8px rgba(0,0,0,0.55); }
    .pin-branch { width: 30px; height: 30px; background: #1e1e24; border: 2px solid #f59e0b; font-size: 15px; }
    .pin-cust { width: 30px; height: 30px; background: #064e3b; border: 2px solid #10b981; font-size: 15px; }
    .pin-bike {
      width: 36px; height: 36px; background: #f97316; border: 2px solid #fff; font-size: 18px;
      animation: pulse 1.6s infinite;
    }
    @keyframes pulse {
      0% { box-shadow: 0 0 0 0 rgba(249,115,22,0.7); }
      70% { box-shadow: 0 0 0 12px rgba(249,115,22,0); }
      100% { box-shadow: 0 0 0 0 rgba(249,115,22,0); }
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    var map = L.map('map', { zoomControl: false, attributionControl: false }).setView([${initialCenter.lat}, ${initialCenter.lng}], 14);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { maxZoom: 19 }).addTo(map);

    var branchIcon = L.divIcon({ className: '', html: '<div class="pin pin-branch">🏪</div>', iconSize: [30, 30], iconAnchor: [15, 15] });
    var custIcon = L.divIcon({ className: '', html: '<div class="pin pin-cust">🏠</div>', iconSize: [30, 30], iconAnchor: [15, 15] });
    var bikeIcon = L.divIcon({ className: '', html: '<div class="pin pin-bike">🏍️</div>', iconSize: [36, 36], iconAnchor: [18, 18] });

    var pts = [];
    if (${bLat} !== null && ${bLng} !== null) {
      L.marker([${bLat}, ${bLng}], { icon: branchIcon }).addTo(map);
      pts.push([${bLat}, ${bLng}]);
    }
    if (${cLat} !== null && ${cLng} !== null) {
      L.marker([${cLat}, ${cLng}], { icon: custIcon }).addTo(map);
      pts.push([${cLat}, ${cLng}]);
    }

    var bikeMarker = null;
    if (${pLat} !== null && ${pLng} !== null) {
      bikeMarker = L.marker([${pLat}, ${pLng}], { icon: bikeIcon, zIndexOffset: 500 }).addTo(map);
      pts.push([${pLat}, ${pLng}]);
    }

    var routeLine = L.polyline([], { color: '#f97316', weight: 3.5, dashArray: '7, 7', opacity: 0.9 }).addTo(map);

    function drawRoute(pLat, pLng, bLat, bLng, cLat, cLng) {
      var line = [];
      if (bLat !== null && bLng !== null) line.push([bLat, bLng]);
      if (pLat !== null && pLng !== null) line.push([pLat, pLng]);
      if (cLat !== null && cLng !== null) line.push([cLat, cLng]);
      routeLine.setLatLngs(line);
    }
    drawRoute(${pLat}, ${pLng}, ${bLat}, ${bLng}, ${cLat}, ${cLng});

    if (pts.length > 1) {
      map.fitBounds(pts, { padding: [34, 34], maxZoom: 15 });
    }

    window.__updatePartnerPos = function(pLat, pLng, bLat, bLng, cLat, cLng) {
      if (bikeMarker) {
        bikeMarker.setLatLng([pLat, pLng]);
      } else {
        bikeMarker = L.marker([pLat, pLng], { icon: bikeIcon, zIndexOffset: 500 }).addTo(map);
      }
      drawRoute(pLat, pLng, bLat, bLng, cLat, cLng);
    };
  </script>
</body>
</html>`;
  }, [order?.id]);

  if (!hasCoords) return null;

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <View style={styles.liveBadge}>
          <View style={styles.liveDot} />
          <Text style={styles.liveTxt}>LIVE TRACKING</Text>
        </View>
        <Text style={styles.distTxt}>
          {distKm != null ? `${distKm} km to your location` : 'Partner route active'}
        </Text>
      </View>

      {Platform.OS === 'web' ? (
        <View style={styles.webFallback}>
          <Ionicons name="bicycle" size={24} color={COLORS.brand} />
          <Text style={styles.webTxt}>Live partner tracking is active on mobile.</Text>
        </View>
      ) : (
        <WebView
          ref={webRef}
          source={{ html }}
          style={styles.map}
          scrollEnabled={false}
          javaScriptEnabled
          originWhitelist={['*']}
        />
      )}

      <View style={styles.legend}>
        <Text style={styles.legendItem}>🏪 Branch</Text>
        <Text style={styles.legendItem}>🏍️ {order?.partner?.fullName || 'Partner'}</Text>
        <Text style={styles.legendItem}>🏠 Drop</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(249, 115, 22, 0.35)',
    backgroundColor: COLORS.bg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: COLORS.surfaceAlt,
  },
  liveBadge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: COLORS.brand },
  liveTxt: { color: COLORS.brand, fontSize: 10, fontWeight: '800', letterSpacing: 0.6 },
  distTxt: { color: COLORS.text, fontSize: 11, fontWeight: '600' },
  map: { height: 185, width: '100%', backgroundColor: COLORS.bg },
  webFallback: { height: 120, alignItems: 'center', justifyContent: 'center', gap: 6 },
  webTxt: { color: COLORS.muted, fontSize: 12 },
  legend: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 6,
    backgroundColor: COLORS.surfaceAlt,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  legendItem: { color: COLORS.muted, fontSize: 11, fontWeight: '600' },
});
