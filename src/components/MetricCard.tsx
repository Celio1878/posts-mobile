import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

interface MetricCardProps {
  title?: string;
  label?: string;
  value: number | string;
  icon: React.ComponentType<{ size?: number; color?: string }> | React.ReactNode;
  subtitle?: string;
  highlightColor?: string;
  accentColor?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
}

function renderCardIcon(
  icon: MetricCardProps['icon'],
  color: string
) {
  if (React.isValidElement(icon)) {
    return icon;
  }
  if (
    typeof icon === 'function' ||
    (typeof icon === 'object' && icon !== null && '$$typeof' in icon)
  ) {
    const IconComponent = icon as React.ElementType;
    return <IconComponent size={16} color={color} />;
  }
  return null;
}

export function MetricCard({
  title,
  label,
  value,
  icon,
  subtitle,
  highlightColor,
  accentColor,
  onPress,
  style,
}: MetricCardProps) {
  const color = accentColor || highlightColor || '#3B82F6';
  const textLabel = title || label || '';

  const content = (
    <>
      <View style={styles.header}>
        <Text style={styles.label} numberOfLines={2}>
          {textLabel}
        </Text>
        <View style={[styles.iconContainer, { backgroundColor: `${color}20` }]}>
          {renderCardIcon(icon, color)}
        </View>
      </View>
      <Text
        style={[styles.value, { color }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
      >
        {value}
      </Text>
      {subtitle ? (
        <Text style={styles.subtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}
    </>
  );

  if (onPress) {
    return (
      <TouchableOpacity
        style={[styles.card, style]}
        onPress={onPress}
        activeOpacity={0.8}
      >
        {content}
      </TouchableOpacity>
    );
  }

  return <View style={[styles.card, style]}>{content}</View>;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#111827',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1F2937',
    justifyContent: 'space-between',
    minHeight: 102,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 8,
  },
  label: {
    flex: 1,
    flexShrink: 1,
    color: '#9CA3AF',
    fontSize: 13,
    fontWeight: '500',
    lineHeight: 17,
  },
  iconContainer: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  value: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  subtitle: {
    color: '#6B7280',
    fontSize: 12,
    marginTop: 4,
  },
});
