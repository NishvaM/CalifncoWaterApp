import React, { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  LayoutAnimation,
  Platform,
  Pressable,
  UIManager,
} from "react-native";

// Enable LayoutAnimation on Android old-architecture safely
if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export function triggerLayoutEase() {
  try {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
  } catch {
    // Ignore on platforms/modes where LayoutAnimation is a no-op
  }
}

/**
 * Smooth entrance fade + slight vertical slide using native driver.
 */
export function FadeInView({
  children,
  delay = 0,
  duration = 320,
  offsetY = 14,
  style,
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(offsetY)).current;

  useEffect(() => {
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [delay, duration, opacity, translateY]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Tactile spring scale press wrapper for buttons, pills, and cards.
 */
export function ScalePressable({
  children,
  onPress,
  disabled = false,
  scaleTo = 0.96,
  style,
  hitSlop,
  accessibilityRole,
  accessibilityLabel,
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const animateTo = (target) => {
    Animated.spring(scale, {
      toValue: target,
      useNativeDriver: true,
      speed: 28,
      bounciness: 6,
    }).start();
  };

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      onPressIn={() => {
        if (!disabled) animateTo(scaleTo);
      }}
      onPressOut={() => animateTo(1)}
      style={({ pressed }) => [
        style,
        pressed && !disabled && { opacity: 0.94 },
      ]}
    >
      <Animated.View style={{ transform: [{ scale }] }}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

/**
 * Hook that returns an Animated.Value scale that pops whenever `triggerValue` increases.
 */
export function usePopAnimation(triggerValue) {
  const scale = useRef(new Animated.Value(1)).current;
  const prevRef = useRef(triggerValue);

  useEffect(() => {
    if (triggerValue > 0 && triggerValue !== prevRef.current) {
      scale.setValue(0.82);
      Animated.spring(scale, {
        toValue: 1,
        friction: 4,
        tension: 160,
        useNativeDriver: true,
      }).start();
    }
    prevRef.current = triggerValue;
  }, [triggerValue, scale]);

  return scale;
}
