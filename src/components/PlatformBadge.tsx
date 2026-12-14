import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { SocialPlatform } from '@/types';
import { PLATFORM_CONFIG } from '@/constants/platforms';

interface PlatformBadgeProps {
  platform: SocialPlatform;
  size?: 'sm' | 'md' | 'lg';
}

export function PlatformBadge({ platform, size = 'md' }: PlatformBadgeProps) {
  const config = PLATFORM_CONFIG[platform] || {
    label: platform,
    color: '#A1A1AA',
    bgColor: '#27272A',
  };

  const isSmall = size === 'sm';
  const isLarge = size === 'lg';

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: config.bgColor },
        isSmall && styles.badgeSm,
        isLarge && styles.badgeLg,
      ]}
    >
      <Text
        style={[
          styles.text,
          { color: config.color },
          isSmall && styles.textSm,
          isLarge && styles.textLg,
        ]}
      >
        {config.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    alignSelf: 'flex-start',
  },
  badgeSm: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeLg: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  textSm: {
    fontSize: 10,
  },
  textLg: {
    fontSize: 12,
  },
});
