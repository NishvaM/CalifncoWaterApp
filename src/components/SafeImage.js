import React, { useEffect, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { COLORS } from "../theme/theme";

/**
 * Renders a product image with graceful fallback to a branded placeholder
 * if the URI is missing or fails to load.
 */
export default function SafeImage({
  uri,
  style,
  resizeMode = "contain",
  placeholderText = "CALIFNCO",
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [uri]);

  if (!uri || failed) {
    return (
      <View style={[style, styles.fallback]}>
        <Text style={styles.fallbackText}>{placeholderText}</Text>
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      style={style}
      resizeMode={resizeMode}
      onError={() => setFailed(true)}
    />
  );
}

const styles = StyleSheet.create({
  fallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: COLORS.surfaceAlt,
  },
  fallbackText: {
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 1.8,
    color: COLORS.muted,
  },
});
