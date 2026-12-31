import { memo } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  useColorScheme,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";

type ActionButtonProps = {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary";
  disabled?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
};

function ActionButtonBase({
  label,
  onPress,
  variant = "secondary",
  disabled = false,
  containerStyle,
}: ActionButtonProps) {
  const isDark = useColorScheme() === "dark";
  const scale = useSharedValue(1);
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[styles.wrapper, containerStyle, animatedStyle]}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={onPress}
        // Reanimated shared-value writes run on the UI thread by design.
        // eslint-disable-next-line react-hooks/immutability
        onPressIn={() => { scale.value = withSpring(0.97); }}
        // eslint-disable-next-line react-hooks/immutability
        onPressOut={() => { scale.value = withSpring(1); }}
        style={({ pressed }) => [
          styles.button,
          variant === "primary"
            ? styles.primary
            : isDark
              ? styles.secondaryDark
              : styles.secondary,
          pressed && styles.pressed,
          disabled && styles.disabled,
        ]}
      >
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[
            styles.label,
            variant === "primary"
              ? styles.primaryLabel
              : isDark
                ? styles.secondaryLabelDark
                : styles.secondaryLabel,
          ]}
        >
          {label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

export const ActionButton = memo(ActionButtonBase);

const styles = StyleSheet.create({
  wrapper: { minWidth: 0 },
  button: {
    minHeight: 44,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  primary: { backgroundColor: "#0f766e" },
  secondary: { backgroundColor: "#e2e8f0" },
  secondaryDark: { backgroundColor: "#334155" },
  pressed: { opacity: 0.86 },
  disabled: { opacity: 0.55 },
  label: { fontSize: 14, fontWeight: "700", textAlign: "center" },
  primaryLabel: { color: "#ffffff" },
  secondaryLabel: { color: "#0f172a" },
  secondaryLabelDark: { color: "#f8fafc" },
});
