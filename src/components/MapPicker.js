
import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from "react-native";

import { WebView } from "react-native-webview";

export default function MapPicker({ onLocationSelect }) {
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [loading, setLoading] = useState(false);

  const mapHTML = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta name="viewport"
          content="width=device-width, initial-scale=1.0">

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
          const map = L.map("map").setView(
            [10.8505, 76.2711],
            7
          );

          L.tileLayer(
            "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
            {
              attribution: "&copy; OpenStreetMap contributors",
              maxZoom: 19
            }
          ).addTo(map);

          let marker = null;
          let selected = null;

          map.on("click", function(event) {
            const latitude = event.latlng.lat;
            const longitude = event.latlng.lng;

            selected = {
              latitude: latitude,
              longitude: longitude
            };

            if (marker) {
              map.removeLayer(marker);
            }

            marker = L.marker([
              latitude,
              longitude
            ]).addTo(map);

            marker.bindPopup(
              "Selected location"
            ).openPopup();

            document.getElementById("map").dataset.selected =
              JSON.stringify(selected);
          });
        </script>
      </body>
    </html>
  `;

  const handleConfirmLocation = async () => {
    if (!selectedLocation) {
      Alert.alert(
        "Select Location",
        "Please tap on the map to select your location."
      );
      return;
    }

    setLoading(true);

    try {
      const { latitude, longitude } = selectedLocation;

      const response = await fetch(
        "https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=" +
          latitude +
          "&lon=" +
          longitude,
        {
          headers: {
            "Accept": "application/json",
            "User-Agent": "CalifncoWaterApp/1.0",
          },
        }
      );

      const result = await response.json();

      const address =
        result.display_name ||
        `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;

      onLocationSelect?.({
        address,
        latitude,
        longitude,
      });
    } catch (error) {
      Alert.alert(
        "Location",
        "Could not get the address. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleMapMessage = (event) => {
    try {
      const location = JSON.parse(event.nativeEvent.data);
      setSelectedLocation(location);
    } catch (error) {
      console.log("Map message error:", error);
    }
  };

  const interactiveMapHTML = mapHTML.replace(
    "document.getElementById(\"map\").dataset.selected =",
    "window.ReactNativeWebView.postMessage(JSON.stringify(selected)); document.getElementById(\"map\").dataset.selected ="
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>
        Select Your Location
      </Text>

      <Text style={styles.subtitle}>
        Tap on the map to place a location marker.
      </Text>

      <View style={styles.mapContainer}>
        <WebView
          originWhitelist={["*"]}
          source={{ html: interactiveMapHTML }}
          onMessage={handleMapMessage}
          javaScriptEnabled
          domStorageEnabled
          style={styles.map}
        />
      </View>

      {selectedLocation && (
        <Text style={styles.coordinates}>
          Selected: {selectedLocation.latitude.toFixed(5)},
          {" "}{selectedLocation.longitude.toFixed(5)}
        </Text>
      )}

      <TouchableOpacity
        style={styles.button}
        onPress={handleConfirmLocation}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.buttonText}>
            Use This Location
          </Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 15,
    padding: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
  },

  title: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#173F35",
    marginBottom: 5,
  },

  subtitle: {
    fontSize: 13,
    color: "#666666",
    marginBottom: 12,
  },

  mapContainer: {
    height: 320,
    overflow: "hidden",
    borderRadius: 12,
  },

  map: {
    flex: 1,
  },

  coordinates: {
    marginTop: 10,
    fontSize: 12,
    color: "#555555",
  },

  button: {
    backgroundColor: "#173F35",
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 12,
  },

  buttonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "bold",
  },
});
