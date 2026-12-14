import { mock } from 'bun:test';

(globalThis as any).__DEV__ = false;
(globalThis as any).expo = {
  EventEmitter: class {
    addListener = mock(() => ({ remove: mock() }));
    removeListener = mock();
    emit = mock();
  },
  modules: {},
};

mock.module('react-native', () => ({
  Platform: { OS: 'ios', select: (s: any) => s.ios ?? s.default },
  NativeModules: {},
  NativeEventEmitter: class {},
  DeviceEventEmitter: { addListener: mock(), removeListener: mock() },
  AppState: { addEventListener: mock(() => ({ remove: mock() })) },
  Alert: { alert: mock() },
  Share: { share: mock(async () => ({ action: 'sharedAction' })) },
  Linking: {
    openURL: mock(),
    canOpenURL: mock(async () => true),
    getInitialURL: mock(async () => null),
    addEventListener: mock(() => ({ remove: mock() })),
  },
  RefreshControl: mock(() => null),
  useColorScheme: mock(() => 'dark'),
  Pressable: mock((props: any) => props.children ?? null),
  View: mock((props: any) => props.children ?? null),
  Text: mock((props: any) => props.children ?? null),
  TextInput: mock(() => null),
  Image: mock(() => null),
  TouchableOpacity: mock((props: any) => props.children ?? null),
  ScrollView: mock((props: any) => props.children ?? null),
  ActivityIndicator: mock(() => null),
  Modal: mock((props: any) => props.children ?? null),
  KeyboardAvoidingView: mock((props: any) => props.children ?? null),
  TouchableWithoutFeedback: mock((props: any) => props.children ?? null),
  Keyboard: {
    dismiss: mock(() => {}),
    addListener: mock(() => ({ remove: mock() })),
    removeListener: mock(() => {}),
    isVisible: mock(() => false),
  },
  StyleSheet: {
    create: (s: any) => s,
    absoluteFill: {},
    absoluteFillObject: {},
  },
  Dimensions: {
    get: mock(() => ({ width: 390, height: 844, scale: 3, fontScale: 1 })),
    set: mock(() => {}),
    addEventListener: mock(() => ({ remove: mock() })),
  },
  useWindowDimensions: mock(() => ({ width: 390, height: 844, scale: 3, fontScale: 1 })),
  Appearance: {
    getColorScheme: mock(() => 'dark'),
    addChangeListener: mock(() => ({ remove: mock() })),
  },
  UIManager: { getViewManagerConfig: mock(() => null) },
  requireNativeComponent: mock(() => () => null),
}));

mock.module('react-native-safe-area-context', () => ({
  useSafeAreaInsets: mock(() => ({ top: 47, bottom: 34, left: 0, right: 0 })),
  SafeAreaProvider: mock((props: any) => props.children ?? null),
  SafeAreaView: mock((props: any) => props.children ?? null),
}));

mock.module('react-native-keyboard-controller', () => ({
  KeyboardProvider: mock((props: any) => props.children ?? null),
  KeyboardAwareScrollView: mock((props: any) => props.children ?? null),
  KeyboardAvoidingView: mock((props: any) => props.children ?? null),
  KeyboardToolbar: Object.assign(mock((props: any) => props.children ?? null), {
    Prev: mock(() => null),
    Next: mock(() => null),
    Done: mock(() => null),
  }),
  useKeyboardHandler: mock(),
  useKeyboardAnimation: mock(() => ({ height: { value: 0 }, progress: { value: 0 } })),
  useKeyboardState: mock(() => 'light'),
}));

mock.module('expo-router', () => ({
  useRouter: () => ({
    push: mock(() => {}),
    replace: mock(() => {}),
    back: mock(() => {}),
    dismiss: mock(() => {}),
    setParams: mock(() => {}),
  }),
  useLocalSearchParams: () => ({}),
  useSegments: () => ['(tabs)'],
  usePathname: () => '/(tabs)/dashboard',
  Link: mock((props: any) => props.children ?? null),
  Redirect: mock(() => null),
  Slot: mock((props: any) => props.children ?? null),
  Stack: Object.assign(mock((props: any) => props.children ?? null), {
    Screen: mock(() => null),
  }),
  Tabs: Object.assign(mock((props: any) => props.children ?? null), {
    Screen: mock(() => null),
  }),
}));

mock.module('expo-crypto', () => ({
  randomUUID: mock(() => `uuid-${Math.random().toString(36).slice(2, 10)}`),
  digestStringAsync: mock(async (_algorithm: string, input: string) => `hashed_${input}`),
  CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  CryptoEncoding: { BASE64: 'base64', HEX: 'hex' },
}));

const secureMap = new Map<string, string>();
mock.module('expo-secure-store', () => ({
  getItemAsync: mock(async (k: string) => secureMap.get(k) ?? null),
  setItemAsync: mock(async (k: string, v: string) => {
    secureMap.set(k, v);
  }),
  deleteItemAsync: mock(async (k: string) => {
    secureMap.delete(k);
  }),
}));

mock.module('expo-file-system', () => {
  class MockFile {
    uri: string;
    name: string;
    exists = false;
    size = 0;
    constructor(...parts: any[]) {
      const joined = parts.map((p) => (typeof p === 'string' ? p : p?.uri ?? '')).join('/');
      this.uri = joined;
      this.name = joined.split('/').pop() ?? '';
    }
    write = mock(() => {});
    delete = mock(() => {});
    copy = mock(async () => {});
    move = mock(async () => {});
    text = mock(async () => '');
    bytes = mock(async () => new Uint8Array());
    static pickFileAsync = mock(async () => ({ canceled: true, result: null }));
  }
  class MockDirectory {
    uri: string;
    exists = true;
    constructor(...parts: any[]) {
      this.uri = parts.map((p) => (typeof p === 'string' ? p : p?.uri ?? '')).join('/');
    }
    create = mock(() => {});
    list = mock(() => []);
  }
  return {
    File: MockFile,
    Directory: MockDirectory,
    DownloadTask: class {
      downloadAsync = mock(async () => null);
      cancel = mock(() => {});
      release = mock(() => {});
    },
    Paths: { document: 'file:///mock-doc', cache: 'file:///mock-cache', availableDiskSpace: 10e9 },
  };
});

mock.module('expo-sharing', () => ({
  isAvailableAsync: mock(async () => true),
  shareAsync: mock(async () => {}),
}));

mock.module('expo-clipboard', () => ({
  setStringAsync: mock(async () => true),
  getStringAsync: mock(async () => ''),
}));

mock.module('llama.rn', () => ({
  initLlama: mock(async () => ({
    completion: mock(async () => ({ content: '{}' })),
    clearCache: mock(async () => {}),
    release: mock(async () => {}),
  })),
}));

mock.module('@shopify/react-native-skia', () => ({
  Canvas: mock((props: any) => props.children ?? null),
  RoundedRect: mock((props: any) => props.children ?? null),
  LinearGradient: mock(() => null),
  Text: mock(() => null),
  matchFont: mock(() => ({})),
  useCanvasRef: mock(() => ({ current: null })),
  vec: mock((x: number, y: number) => ({ x, y })),
  ImageFormat: { PNG: 0 },
}));

mock.module('expo-haptics', () => ({
  impactAsync: mock(async () => {}),
  notificationAsync: mock(async () => {}),
  selectionAsync: mock(async () => {}),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

mock.module('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: mock(async () => ({ status: 'granted' })),
  launchImageLibraryAsync: mock(async () => ({ canceled: true, assets: [] })),
}));

mock.module('react-native-reanimated', () => ({
  default: {
    View: mock((props: any) => props.children ?? null),
    Text: mock((props: any) => props.children ?? null),
    ScrollView: mock((props: any) => props.children ?? null),
    createAnimatedComponent: (c: any) => c,
  },
  FadeIn: { duration: () => ({ delay: () => ({}) }) },
  FadeInDown: { duration: () => ({ delay: () => ({}) }) },
  FadeInUp: { duration: () => ({ delay: () => ({}) }) },
  useSharedValue: (val: any) => ({ value: val }),
  useAnimatedStyle: (fn: any) => fn(),
  withTiming: (val: any) => val,
  withSpring: (val: any) => val,
  withRepeat: (val: any) => val,
  withSequence: (val: any) => val,
  withDelay: (_d: any, val: any) => val,
  Easing: { out: () => () => {}, inOut: () => () => {}, ease: () => {} },
}));

mock.module('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...args: any[]) => any, ...args: any[]) => fn(...args),
  runOnJS: (fn: (...args: any[]) => any) => fn,
  runOnUI: (fn: (...args: any[]) => any) => fn,
}));

mock.module('lucide-react-native', () => {
  const DummyIcon = mock(() => null);
  return new Proxy({}, { get: () => DummyIcon });
});

mock.module('expo-localization', () => ({
  getLocales: mock(() => [{ languageCode: 'en', languageTag: 'en-US' }]),
  getCalendars: mock(() => [{ timeZone: 'UTC' }]),
}));

mock.module('expo-notifications', () => ({
  setNotificationHandler: mock(() => {}),
  setNotificationChannelAsync: mock(async () => {}),
  getPermissionsAsync: mock(async () => ({ status: 'granted' })),
  requestPermissionsAsync: mock(async () => ({ status: 'granted' })),
  scheduleNotificationAsync: mock(async () => 'mock-notif-id'),
  cancelAllScheduledNotificationsAsync: mock(async () => {}),
  SchedulableTriggerInputTypes: { DAILY: 'daily' },
  AndroidImportance: { MAX: 5, HIGH: 4, DEFAULT: 3 },
}));

mock.module('expo-device', () => ({
  isDevice: true,
  totalMemory: 6 * 1024 * 1024 * 1024,
}));

mock.module('expo-constants', () => ({
  default: {
    expoConfig: { extra: { eas: { projectId: 'mock-project-id' } } },
    easConfig: { projectId: 'mock-project-id' },
  },
}));

mock.module('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, options?: any) => (options?.defaultValue ? options.defaultValue : key),
    i18n: { changeLanguage: mock(async () => {}), language: 'en' },
  }),
  initReactI18next: { type: '3rdParty', init: mock(() => {}) },
  I18nextProvider: (props: any) => props.children ?? null,
}));
