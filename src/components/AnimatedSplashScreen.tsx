import React, { useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Pressable,
  Image,
  useWindowDimensions,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
  withRepeat,
  withSequence,
  withDelay,
  Easing,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';

interface AnimatedSplashScreenProps {
  isReady: boolean;
  onFinish: () => void;
}

export const AnimatedSplashScreen: React.FC<AnimatedSplashScreenProps> = ({
  isReady,
  onFinish,
}) => {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const logoSize = Math.min(width * 0.32, 130);
  const dismissedRef = useRef(false);
  const finishedRef = useRef(false);

  const logoScale = useSharedValue(0.6);
  const logoOpacity = useSharedValue(0);
  const glowScale = useSharedValue(0.8);
  const glowOpacity = useSharedValue(0.2);
  const textOpacity = useSharedValue(0);
  const textTranslateY = useSharedValue(16);
  const screenOpacity = useSharedValue(1);

  const triggerHaptic = useCallback(() => {
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    } catch {
      // Haptics not available
    }
  }, []);

  const handleFinish = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    onFinish();
  }, [onFinish]);

  useEffect(() => {
    triggerHaptic();

    logoOpacity.value = withTiming(1, { duration: 500, easing: Easing.out(Easing.ease) });
    logoScale.value = withSpring(1, {
      damping: 12,
      stiffness: 90,
      mass: 0.8,
    });

    glowOpacity.value = withRepeat(
      withSequence(
        withTiming(0.65, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.25, { duration: 1200, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
    glowScale.value = withRepeat(
      withSequence(
        withTiming(1.18, { duration: 1200, easing: Easing.inOut(Easing.ease) }),
        withTiming(0.92, { duration: 1200, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );

    textOpacity.value = withDelay(
      350,
      withTiming(1, { duration: 600, easing: Easing.out(Easing.ease) })
    );
    textTranslateY.value = withDelay(
      350,
      withSpring(0, { damping: 14, stiffness: 100 })
    );
  }, [triggerHaptic, logoScale, logoOpacity, glowScale, glowOpacity, textOpacity, textTranslateY]);

  const dismissSplash = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    screenOpacity.value = withTiming(
      0,
      { duration: 350, easing: Easing.inOut(Easing.ease) },
      (finished) => {
        if (finished) {
          scheduleOnRN(handleFinish);
        }
      }
    );
    // Guarantee dismissal even if native animation callback is interrupted
    setTimeout(() => {
      handleFinish();
    }, 450);
  }, [screenOpacity, handleFinish]);

  useEffect(() => {
    if (isReady) {
      const timer = setTimeout(() => {
        dismissSplash();
      }, 900);
      return () => clearTimeout(timer);
    }
  }, [isReady, dismissSplash]);

  const handleTap = () => {
    if (isReady) {
      dismissSplash();
    } else {
      triggerHaptic();
    }
  };

  const animatedLogoStyle = useAnimatedStyle(() => ({
    opacity: logoOpacity.value,
    transform: [{ scale: logoScale.value }],
  }));

  const animatedGlowStyle = useAnimatedStyle(() => ({
    opacity: glowOpacity.value,
    transform: [{ scale: glowScale.value }],
  }));

  const animatedTextStyle = useAnimatedStyle(() => ({
    opacity: textOpacity.value,
    transform: [{ translateY: textTranslateY.value }],
  }));

  const animatedScreenStyle = useAnimatedStyle(() => ({
    opacity: screenOpacity.value,
  }));

  return (
    <Animated.View style={[styles.container, animatedScreenStyle]}>
      <Pressable style={styles.pressable} onPress={handleTap}>
        {/* Soft concentric ambient halo (no CSS blur filter for full RN compatibility) */}
        <Animated.View
          style={[
            styles.glowHaloOuter,
            {
              width: logoSize * 1.9,
              height: logoSize * 1.9,
              borderRadius: logoSize * 0.95,
            },
            animatedGlowStyle,
          ]}
        />
        <Animated.View
          style={[
            styles.glowHaloInner,
            {
              width: logoSize * 1.4,
              height: logoSize * 1.4,
              borderRadius: logoSize * 0.7,
            },
            animatedGlowStyle,
          ]}
        />

        {/* Central Logo Container */}
        <Animated.View
          style={[
            styles.logoContainer,
            {
              width: logoSize,
              height: logoSize,
              borderRadius: Math.round(logoSize * 0.24),
            },
            animatedLogoStyle,
          ]}
        >
          <Image
            source={require('../../assets/icon.png')}
            style={styles.logoImage}
            resizeMode="cover"
          />
        </Animated.View>

        {/* Brand Text & Tagline */}
        <Animated.View style={[styles.textContainer, animatedTextStyle]}>
          <Text style={styles.brandTitle}>PostHub</Text>
          <Text style={styles.brandTagline}>{t('splash.tagline')}</Text>
        </Animated.View>

        {/* Subtle Indicator */}
        <View style={styles.footerContainer}>
          <View style={styles.pulseDot} />
        </View>
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#0B0F19',
    zIndex: 9999,
  },
  pressable: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  glowHaloOuter: {
    position: 'absolute',
    backgroundColor: 'rgba(59, 130, 246, 0.14)',
  },
  glowHaloInner: {
    position: 'absolute',
    backgroundColor: 'rgba(59, 130, 246, 0.24)',
  },
  logoContainer: {
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(59, 130, 246, 0.4)',
    shadowColor: '#3B82F6',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 12,
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  textContainer: {
    alignItems: 'center',
    marginTop: 28,
  },
  brandTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#F8FAFC',
    letterSpacing: 0.8,
  },
  brandTagline: {
    fontSize: 14,
    fontWeight: '500',
    color: '#94A3B8',
    marginTop: 6,
    letterSpacing: 0.3,
  },
  footerContainer: {
    position: 'absolute',
    bottom: 50,
    alignItems: 'center',
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#3B82F6',
    opacity: 0.6,
  },
});
