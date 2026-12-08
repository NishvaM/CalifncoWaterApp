import React, { useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";

import { WebView } from "react-native-webview";
import { COLORS, RADIUS } from "../theme/theme";

export default function MapPicker({ onLocationSelect, initialLocation = null }) {
  const webViewRef = useRef(null);

  const [selectedLocation, setSelectedLocation] = useState(
    initialLocation?.latitude != null && initialLocation?.longitude != null
      ? {
          latitude: Number(initialLocation.latitude),
          longitude: Number(initialLocation.longitude),
        }
      : null
  );
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);

  const initialLat =
    initialLocation?.latitude != null ? Number(initialLocation.latitude) : 10.8505;
  const initialLon =
    initialLocation?.longitude != null ? Number(initialLocation.longitude) : 76.2711;
  const initialZoom = initialLocation?.latitude != null ? 15 : 7;

  const mapHTML = useMemo(
    () => `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport"
          content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
        <link
          rel="stylesheet"
          href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
        />
        <script
          src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js">
        </script>
        <style>
          html, body, #map {
            height: 100%;
            width: 100%;
            margin: 0;
            padding: 0;
          }
        </style>
      </head>
      <body>
        <div id="map"></div>
        <script>
          const map = L.map("map").setView([${initialLat}, ${initialLon}], ${initialZoom});

          L.tileLayer(
            "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
            {
              attribution: "&copy; OpenStreetMap contributors",
              maxZoom: 19
            }
          ).addTo(map);

          let marker = null;

          function placeMarker(latitude, longitude, label) {
            if (marker) {
              map.removeLayer(marker);
            }
            marker = L.marker([latitude, longitude]).addTo(map);
            marker.bindPopup(label || "Selected location").openPopup();
          }

          window.setMapLocation = function(latitude, longitude, label) {
            map.setView([latitude, longitude], 16);
            placeMarker(latitude, longitude, label || "Selected location");
          };

          ${
            initialLocation?.latitude != null && initialLocation?.longitude != null
              ? `placeMarker(${initialLat}, ${initialLon}, "Current Pin");`
              : ""
          }

          map.on("click", function(event) {
            const latitude = event.latlng.lat;
            const longitude = event.latlng.lng;
            const selected = { latitude, longitude };

            placeMarker(latitude, longitude, "Selected location");

            if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
              window.ReactNativeWebView.postMessage(JSON.stringify(selected));
            }
          });
        </script>
      </body>
    </html>
  `,
    [initialLat, initialLon, initialZoom, initialLocation]
  );

  const handleSearchPlace = async () => {
    const queryText = searchText.trim();
    if (!queryText) return;

    try {
      setSearching(true);
      setSearchResults([]);

      const response = await fetch(
        "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&q=" +
          encodeURIComponent(queryText),
        {
          headers: {
            Accept: "application/json",
            "User-Agent": "CalifncoWaterApp/1.0",
          },
        }
      );

      if (!response.ok) {
        throw new Error("Search unavailable");
      }

      const data = await response.json();
      if (!Array.isArray(data) || data.length === 0) {
        Alert.alert("No Results", "No matching places found. Try another search or tap on the map.");
        return;
      }

      setSearchResults(data);
    } catch (error) {
      Alert.alert(
        "Search Unavailable",
        "Could not search places right now. You can tap directly on the map."
      );
    } finally {
      setSearching(false);
    }
  };

  const handlePickSearchResult = (place) => {
    const latitude = Number(place.lat);
    const longitude = Number(place.lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;

    setSelectedLocation({
      latitude,
      longitude,
      prefetchedAddress: place.display_name || "",
    });
    setSearchResults([]);

    const safeLabel = JSON.stringify(place.display_name || "Selected location");
    webViewRef.current?.injectJavaScript(
      `window.setMapLocation && window.setMapLocation(${latitude}, ${longitude}, ${safeLabel}); true;`
    );
  };

  const handleConfirmLocation = async () => {
    if (!selectedLocation) {
      Alert.alert(
        "Select Location",
        "Please tap on the map or search for your place first."
      );
      return;
    }

    setLoading(true);
    const { latitude, longitude, prefetchedAddress } = selectedLocation;

    try {
      if (prefetchedAddress) {
        onLocationSelect?.({
          address: prefetchedAddress,
          latitude,
          longitude,
        });
        return;
      }

      const response = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}`,
        {
          headers: {
            Accept: "application/json",
            "User-Agent": "CalifncoWaterApp/1.0",
          },
        }
      );

      if (!response.ok) {
        throw new Error("Reverse geocode error");
      }

      const result = await response.json();
      const address =
        result?.display_name ||
        `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;

      onLocationSelect?.({
        address,
        latitude,
        longitude,
      });
    } catch (error) {
      // Fall back to coordinate string so checkout is never blocked if Nominatim rate-limits
      onLocationSelect?.({
        address: `Pinned Location (${latitude.toFixed(5)}, ${longitude.toFixed(5)})`,
        latitude,
        longitude,
      });
    } finally {
      setLoading(false);
    }
  };

  const handleMapMessage = (event) => {
    try {
      const location = JSON.parse(event.nativeEvent.data);
      if (
        location &&
        Number.isFinite(Number(location.latitude)) &&
        Number.isFinite(Number(location.longitude))
      ) {
        setSelectedLocation({
          latitude: Number(location.latitude),
          longitude: Number(location.longitude),
        });
      }
    } catch (error) {
      console.log("Map message error:", error);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Select Your Location</Text>

      <Text style={styles.subtitle}>
        Search a place or tap directly on the map to drop a pin.
      </Text>

      <View style={styles.searchRow}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search city, area, or landmark..."
          placeholderTextColor="#849187"
          value={searchText}
          onChangeText={setSearchText}
          returnKeyType="search"
          onSubmitEditing={handleSearchPlace}
        />
        <TouchableOpacity
          style={styles.searchButton}
          onPress={handleSearchPlace}
          disabled={searching}
        >
          {searching ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.searchButtonText}>Find</Text>
          )}
        </TouchableOpacity>
      </View>

      {searchResults.length > 0 && (
        <View style={styles.resultsList}>
          {searchResults.map((place) => (
            <TouchableOpacity
              key={String(place.place_id)}
              style={styles.resultItem}
              onPress={() => handlePickSearchResult(place)}
            >
              <Text style={styles.resultText} numberOfLines={2}>
                {place.display_name}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      <View style={styles.mapContainer}>
        <WebView
          ref={webViewRef}
          originWhitelist={["*"]}
          source={{ html: mapHTML }}
          onMessage={handleMapMessage}
          javaScriptEnabled
          domStorageEnabled
          nestedScrollEnabled
          style={styles.map}
        />
      </View>

      {selectedLocation && (
        <Text style={styles.coordinates}>
          Pinned: {selectedLocation.latitude.toFixed(5)},{" "}
          {selectedLocation.longitude.toFixed(5)}
        </Text>
      )}

      <TouchableOpacity
        style={[styles.button, !selectedLocation && styles.buttonMuted]}
        onPress={handleConfirmLocation}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.buttonText}>Use This Location</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 10,
    padding: 13,
    backgroundColor: COLORS.surfaceAlt,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  title: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.forest,
    marginBottom: 3,
  },
  subtitle: {
    fontSize: 12.5,
    color: COLORS.muted,
    marginBottom: 10,
  },
  searchRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    borderRadius: RADIUS.sm,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: COLORS.ink,
  },
  searchButton: {
    backgroundColor: COLORS.sage,
    paddingHorizontal: 14,
    borderRadius: RADIUS.sm,
    justifyContent: "center",
    alignItems: "center",
    minWidth: 62,
  },
  searchButtonText: {
    color: COLORS.surface,
    fontWeight: "700",
    fontSize: 13,
  },
  resultsList: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.lineStrong,
    marginBottom: 10,
    overflow: "hidden",
  },
  resultItem: {
    paddingVertical: 9,
    paddingHorizontal: 11,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.line,
  },
  resultText: {
    fontSize: 12.5,
    color: COLORS.ink,
  },
  mapContainer: {
    height: 290,
    overflow: "hidden",
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.line,
  },
  map: {
    flex: 1,
  },
  coordinates: {
    marginTop: 9,
    fontSize: 12,
    color: COLORS.sage,
    fontWeight: "700",
  },
  button: {
    backgroundColor: COLORS.forest,
    padding: 13,
    borderRadius: RADIUS.sm,
    alignItems: "center",
    marginTop: 10,
  },
  buttonMuted: {
    opacity: 0.85,
  },
  buttonText: {
    color: COLORS.surface,
    fontSize: 14,
    fontWeight: "800",
  },
});
