import { memo, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

function FacilitySkeletonBase() {
  const opacity = useSharedValue(0.8);
  const reduceMotion = useReducedMotion();
  const animatedStyle = useAnimatedStyle(() => ({ opacity: opacity.value }));

  useEffect(() => {
    // Reanimated shared-value writes run on the UI thread by design.
    // eslint-disable-next-line react-hooks/immutability
    opacity.value = reduceMotion
      ? 0.75
      : withRepeat(withTiming(0.35, { duration: 800 }), -1, true);
    return () => cancelAnimation(opacity);
  }, [opacity, reduceMotion]);

  return (
    <View accessibilityLabel="Memuat fasilitas dari server" accessible>
      {[0, 1].map((item) => (
        <Animated.View key={item} style={[styles.row, animatedStyle]}>
          <View style={styles.marker} />
          <View style={styles.textLines}>
            <View style={styles.titleLine} />
            <View style={styles.detailLine} />
          </View>
          <View style={styles.distance} />
        </Animated.View>
      ))}
    </View>
  );
}

export const FacilitySkeleton = memo(FacilitySkeletonBase);

const styles = StyleSheet.create({
  row: {
    minHeight: 58,
    marginTop: 8,
    padding: 10,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#f1f5f9",
  },
  marker: { width: 12, height: 12, borderRadius: 6, backgroundColor: "#cbd5e1" },
  textLines: { flex: 1, gap: 7 },
  titleLine: { height: 10, width: "70%", borderRadius: 5, backgroundColor: "#cbd5e1" },
  detailLine: { height: 8, width: "48%", borderRadius: 4, backgroundColor: "#dbe3eb" },
  distance: { width: 44, height: 9, borderRadius: 5, backgroundColor: "#cbd5e1" },
});
