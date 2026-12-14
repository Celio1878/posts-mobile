import React from 'react';
import { View, Image, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

export type BrandLogoSize = 'sm' | 'md' | 'lg' | 'xl' | number;

interface BrandLogoProps {
  size?: BrandLogoSize;
  glow?: boolean;
  style?: StyleProp<ViewStyle>;
}

const SIZE_MAP: Record<'sm' | 'md' | 'lg' | 'xl', number> = {
  sm: 28,
  md: 40,
  lg: 56,
  xl: 80,
};

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  glow = true,
  style,
}) => {
  const pixelSize = typeof size === 'number' ? size : SIZE_MAP[size];
  const borderRadius = Math.round(pixelSize * 0.24);

  return (
    <View
      style={[
        styles.container,
        {
          width: pixelSize,
          height: pixelSize,
          borderRadius,
        },
        glow && styles.glow,
        style,
      ]}
    >
      <Image
        source={require('../../assets/icon.png')}
        style={{
          width: pixelSize,
          height: pixelSize,
          borderRadius,
        }}
        resizeMode="cover"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    backgroundColor: '#0B0F19',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.25)',
  },
  glow: {
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
});
