import type { ConfigContext, ExpoConfig } from 'expo/config';
import { AndroidConfig, type ConfigPlugin, withGradleProperties } from 'expo/config-plugins';
import { version } from './package.json';

const withCustomGradleJvmArgs: ConfigPlugin = (config) => {
  return withGradleProperties(config, (cfg) => {
    AndroidConfig.BuildProperties.updateAndroidBuildProperty(
      cfg.modResults,
      'org.gradle.jvmargs',
      '-Xmx4096m -XX:MaxMetaspaceSize=1024m -XX:+HeapDumpOnOutOfMemoryError',
      { removePropWhenValueIsNull: false }
    );
    AndroidConfig.BuildProperties.updateAndroidBuildProperty(
      cfg.modResults,
      'org.gradle.workers.max',
      '4',
      { removePropWhenValueIsNull: false }
    );
    return cfg;
  });
};

const APP_NAME = 'PostHub';
const BUNDLE_IDENTIFIER = 'com.aldeon.posthub';
const PACKAGE_NAME = 'com.aldeon.posthub';
const SCHEME = 'posthub';

export default ({ config }: ConfigContext): ExpoConfig => {
  const isArm64Only =
    process.env.EAS_BUILD_PROFILE === 'production' ||
    process.env.POSTHUB_ANDROID_ARM64_ONLY === '1';
  const buildArchs = isArm64Only ? ['arm64-v8a'] : ['arm64-v8a', 'x86_64'];
  const enableIosMemoryEntitlements = process.env.POSTHUB_IOS_LARGE_MEMORY === '1';
  const easProjectId =
    process.env.EXPO_PUBLIC_EAS_PROJECT_ID?.trim() || '20a135f6-9c74-4378-91dc-efd6423dae03';

  return withCustomGradleJvmArgs({
    ...config,
    name: APP_NAME,
    slug: 'posthub',
    owner: 'aldeon-org',
    version,
    orientation: 'portrait',
    icon: './assets/icon.png',
    scheme: SCHEME,
    userInterfaceStyle: 'dark',
    platforms: ['android', 'ios'],
    updates: {
      url: `https://u.expo.dev/${easProjectId}`,
    },
    runtimeVersion: {
      policy: 'appVersion',
    },
    ios: {
      ...config.ios,
      bundleIdentifier: BUNDLE_IDENTIFIER,
      icon: './assets/icon.png',
      supportsTablet: true,
      userInterfaceStyle: 'dark',
      infoPlist: {
        ...(config.ios?.infoPlist || {}),
        NSPhotoLibraryUsageDescription:
          'PostHub needs access to your photos to attach images to social posts.',
        ITSAppUsesNonExemptEncryption: false,
        CFBundleAllowMixedLocalizations: true,
        CFBundleURLTypes: [
          {
            CFBundleURLSchemes: [SCHEME],
          },
        ],
      },
    },
    android: {
      package: PACKAGE_NAME,
      adaptiveIcon: {
        foregroundImage: './assets/adaptive-icon.png',
        backgroundColor: '#0B0F19',
      },
      userInterfaceStyle: 'dark',
      softwareKeyboardLayoutMode: 'pan',
      permissions: ['android.permission.POST_NOTIFICATIONS'],
    },
    plugins: [
      'expo-router',
      'expo-sqlite',
      'expo-secure-store',
      'expo-updates',
      'expo-localization',
      [
        'expo-notifications',
        {
          color: '#3B82F6',
          defaultChannel: 'default',
        },
      ],
      [
        'expo-image-picker',
        {
          photosPermission: 'PostHub needs access to your photos to attach images to social posts.',
          cameraPermission: false,
        },
      ],
      [
        'llama.rn',
        {
          enableEntitlements: enableIosMemoryEntitlements,
        },
      ],
      [
        'expo-build-properties',
        {
          android: {
            buildArchs,
            ndkVersion: '27.1.12297006',
          },
        },
      ],
    ],
    experiments: {
      typedRoutes: true,
    },
    extra: {
      router: {},
      eas: {
        projectId: easProjectId,
      },
    },
  });
};
