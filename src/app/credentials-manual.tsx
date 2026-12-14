import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Search,
  Settings,
  ShieldCheck,
  X,
} from 'lucide-react-native';
import { AppKeyboardToolbar } from '@/components/keyboard';
import {
  getMobileCredentialsManual,
  type MobileManualChannelId,
} from '@/constants/credentialsManual';

type FilterTab = 'all' | MobileManualChannelId;

export default function CredentialsManualScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ channel?: string }>();

  const manual = useMemo(() => getMobileCredentialsManual(i18n.language), [i18n.language]);

  const initialChannel: FilterTab =
    params.channel === 'linkedin' ||
    params.channel === 'twitter' ||
    params.channel === 'meta' ||
    params.channel === 'substack' ||
    params.channel === 'image-host'
      ? params.channel
      : 'all';

  const [selectedFilter, setSelectedFilter] = useState<FilterTab>(initialChannel);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedValue, setCopiedValue] = useState<string | null>(null);

  useEffect(() => {
    if (
      params.channel === 'linkedin' ||
      params.channel === 'twitter' ||
      params.channel === 'meta' ||
      params.channel === 'substack' ||
      params.channel === 'image-host'
    ) {
      setSelectedFilter(params.channel);
    }
  }, [params.channel]);

  const handleCopy = async (value: string) => {
    try {
      await Clipboard.setStringAsync(value);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      setCopiedValue(value);
      setTimeout(() => {
        setCopiedValue((prev) => (prev === value ? null : prev));
      }, 2000);
    } catch {
      Alert.alert(t('common.error', 'Error'), t('manual.copyFailed', 'Could not copy to clipboard.'));
    }
  };

  const handleOpenPortal = async (url: string) => {
    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(t('common.error', 'Error'), t('manual.openPortalError', 'Unable to open developer portal URL.'));
    }
  };

  const q = searchQuery.trim().toLowerCase();

  const filteredChannels = useMemo(() => {
    return manual.channels.filter((ch) => {
      if (selectedFilter !== 'all' && ch.id !== selectedFilter) return false;
      if (!q) return true;
      const haystack = [
        ch.name,
        ch.tagline,
        ch.notes ?? '',
        ...ch.authModes,
        ...ch.copyables.map((c) => `${c.label} ${c.value}`),
        ...ch.steps.map((s) => `${s.title} ${s.detail}`),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [manual.channels, selectedFilter, q]);

  const filteredTroubleshooting = useMemo(() => {
    if (!q) return manual.troubleshooting;
    return manual.troubleshooting.filter((item) =>
      `${item.code} ${item.platform} ${item.symptom} ${item.fix}`.toLowerCase().includes(q)
    );
  }, [manual.troubleshooting, q]);

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Sticky Top Bar */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          activeOpacity={0.75}
        >
          <ArrowLeft size={20} color="#F9FAFB" />
        </TouchableOpacity>
        <View style={styles.headerTextWrap}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {t('manual.title', 'Credentials Setup Manual')}
          </Text>
          <Text style={styles.headerSubtitle} numberOfLines={1}>
            {t('manual.subtitle', 'Step-by-step API keys, URIs & troubleshooting')}
          </Text>
        </View>
        <BookOpen size={20} color="#60A5FA" />
      </View>

      {/* Search Bar */}
      <View style={styles.searchWrap}>
        <Search size={16} color="#6B7280" style={{ marginRight: 8 }} />
        <TextInput
          style={styles.searchInput}
          placeholder={t('manual.searchPlaceholder', 'Search platform, scope, URI, or error (e.g. 9007)...')}
          placeholderTextColor="#6B7280"
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity
            onPress={() => setSearchQuery('')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <X size={16} color="#9CA3AF" />
          </TouchableOpacity>
        )}
      </View>

      {/* Filter Pills */}
      <View style={styles.filterBarWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          <TouchableOpacity
            onPress={() => setSelectedFilter('all')}
            style={[styles.filterChip, selectedFilter === 'all' && styles.filterChipActive]}
            activeOpacity={0.75}
          >
            <Text style={[styles.filterChipText, selectedFilter === 'all' && styles.filterChipTextActive]}>
              {t('manual.filterAll', 'All')}
            </Text>
          </TouchableOpacity>
          {manual.channels.map((ch) => {
            const active = selectedFilter === ch.id;
            return (
              <TouchableOpacity
                key={ch.id}
                onPress={() => setSelectedFilter(ch.id)}
                style={[styles.filterChip, active && styles.filterChipActive]}
                activeOpacity={0.75}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {ch.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Body */}
      <KeyboardAwareScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: Math.max(insets.bottom + 24, 40) },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        bottomOffset={40}
      >
        {/* Local Security Banner */}
        <View style={styles.securityCard}>
          <ShieldCheck size={18} color="#34D399" />
          <Text style={styles.securityText}>{manual.securitySummary}</Text>
        </View>

        {/* Channel Walkthrough Cards */}
        {filteredChannels.map((ch) => (
          <View key={ch.id} style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{ch.name}</Text>
                <Text style={styles.cardTagline}>{ch.tagline}</Text>
              </View>
            </View>

            <View style={styles.modeBadgesRow}>
              {ch.authModes.map((mode) => (
                <View key={mode} style={styles.modeBadge}>
                  <Text style={styles.modeBadgeText}>{mode}</Text>
                </View>
              ))}
            </View>

            <View style={styles.actionLinksRow}>
              <TouchableOpacity
                onPress={() => void handleOpenPortal(ch.portalUrl)}
                style={styles.portalBtn}
                activeOpacity={0.8}
              >
                <ExternalLink size={14} color="#93C5FD" />
                <Text style={styles.portalBtnText} numberOfLines={1}>
                  {ch.portalLabel}
                </Text>
              </TouchableOpacity>

              {ch.configTarget && (
                <TouchableOpacity
                  onPress={() =>
                    router.push({
                      pathname: '/modals/channel-config',
                      params: { platform: ch.configTarget! },
                    })
                  }
                  style={styles.configBtn}
                  activeOpacity={0.8}
                >
                  <Settings size={14} color="#FFFFFF" />
                  <Text style={styles.configBtnText} numberOfLines={1}>
                    {t('manual.configureBtn', 'Configure')}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Copyable URIs & Scopes */}
            {ch.copyables.length > 0 && (
              <View style={styles.copyablesSection}>
                <Text style={styles.subSectionLabel}>
                  {t('manual.copyablesTitle', 'Exact Redirect URIs & Scopes')}
                </Text>
                {ch.copyables.map((item) => {
                  const isCopied = copiedValue === item.value;
                  return (
                    <View key={item.label} style={styles.copyBox}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.copyLabel}>{item.label}</Text>
                        <Text style={styles.copyValue}>{item.value}</Text>
                      </View>
                      <TouchableOpacity
                        onPress={() => void handleCopy(item.value)}
                        style={styles.copyBtn}
                        activeOpacity={0.75}
                      >
                        {isCopied ? (
                          <Check size={14} color="#34D399" />
                        ) : (
                          <Copy size={14} color="#93C5FD" />
                        )}
                        <Text style={[styles.copyBtnText, isCopied && { color: '#34D399' }]}>
                          {isCopied ? t('manual.copied', 'Copied') : t('manual.copy', 'Copy')}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            )}

            {/* Numbered Steps */}
            <View style={styles.stepsList}>
              {ch.steps.map((step, idx) => (
                <View key={step.title} style={styles.stepItem}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>{idx + 1}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.stepTitle}>{step.title}</Text>
                    <Text style={styles.stepDetail}>{step.detail}</Text>
                  </View>
                </View>
              ))}
            </View>

            {ch.notes && (
              <View style={styles.noteBox}>
                <Text style={styles.noteText}>{ch.notes}</Text>
              </View>
            )}
          </View>
        ))}

        {/* Token Lifecycle */}
        <View style={styles.card}>
          <View style={styles.sectionTitleRow}>
            <Clock size={16} color="#60A5FA" />
            <Text style={styles.cardTitle}>
              {t('manual.lifecycleTitle', 'Token Expiration & Renewal')}
            </Text>
          </View>
          {manual.tokenLifecycle.map((row) => (
            <View key={`${row.platform}-${row.method}`} style={styles.lifecycleRow}>
              <View style={styles.lifecycleTop}>
                <Text style={styles.lifecyclePlatform}>{row.platform}</Text>
                <Text style={styles.lifecycleSpan}>{row.lifespan}</Text>
              </View>
              <Text style={styles.lifecycleMethod}>{row.method}</Text>
              <Text style={styles.lifecycleRenewal}>{row.renewal}</Text>
            </View>
          ))}
        </View>

        {/* Troubleshooting */}
        <View style={styles.card}>
          <View style={styles.sectionTitleRow}>
            <AlertTriangle size={16} color="#F87171" />
            <Text style={styles.cardTitle}>
              {t('manual.troubleshootingTitle', 'Common Errors & Fixes')}
            </Text>
          </View>
          {filteredTroubleshooting.map((item) => (
            <View key={item.code} style={styles.troubleRow}>
              <View style={styles.lifecycleTop}>
                <Text style={styles.troubleCode}>{item.code}</Text>
                <Text style={styles.troublePlatform}>{item.platform}</Text>
              </View>
              <Text style={styles.troubleSymptom}>{item.symptom}</Text>
              <Text style={styles.troubleFix}>{item.fix}</Text>
            </View>
          ))}
        </View>
      </KeyboardAwareScrollView>
      <AppKeyboardToolbar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0F19', overflow: 'hidden' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1F2937',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTextWrap: { flex: 1, minWidth: 0 },
  headerTitle: { color: '#F9FAFB', fontSize: 17, fontWeight: '800' },
  headerSubtitle: { color: '#9CA3AF', fontSize: 12, marginTop: 1 },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 12,
    marginHorizontal: 16,
    marginTop: 12,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    color: '#F9FAFB',
    fontSize: 14,
    paddingVertical: 10,
  },
  filterBarWrap: { marginTop: 10, marginBottom: 4 },
  filterRow: { paddingHorizontal: 16, gap: 8, paddingVertical: 4 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  filterChipActive: { backgroundColor: 'rgba(59, 130, 246, 0.18)', borderColor: '#3B82F6' },
  filterChipText: { color: '#9CA3AF', fontSize: 12, fontWeight: '600' },
  filterChipTextActive: { color: '#93C5FD' },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 14 },
  securityCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: 'rgba(16, 185, 129, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.28)',
    borderRadius: 14,
    padding: 14,
  },
  securityText: { flex: 1, color: '#A7F3D0', fontSize: 12, lineHeight: 18 },
  card: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  cardTitle: { color: '#F9FAFB', fontSize: 17, fontWeight: '800' },
  cardTagline: { color: '#9CA3AF', fontSize: 12, marginTop: 3, lineHeight: 17 },
  modeBadgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  modeBadge: {
    backgroundColor: '#1F2937',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  modeBadgeText: { color: '#D1D5DB', fontSize: 11, fontWeight: '600' },
  actionLinksRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  portalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
  },
  portalBtnText: { color: '#93C5FD', fontSize: 12, fontWeight: '700' },
  configBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    backgroundColor: '#2563EB',
  },
  configBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  copyablesSection: { gap: 8 },
  subSectionLabel: {
    color: '#9CA3AF',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  copyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#0B0F19',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 10,
    padding: 10,
  },
  copyLabel: { color: '#9CA3AF', fontSize: 11, fontWeight: '600' },
  copyValue: { color: '#E5E7EB', fontSize: 11, fontFamily: 'monospace', marginTop: 2 },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1F2937',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  copyBtnText: { color: '#93C5FD', fontSize: 11, fontWeight: '700' },
  stepsList: { gap: 10 },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: '#0B0F19',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 12,
    padding: 12,
  },
  stepNumber: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumberText: { color: '#93C5FD', fontSize: 11, fontWeight: '800' },
  stepTitle: { color: '#F9FAFB', fontSize: 13, fontWeight: '700', marginBottom: 3 },
  stepDetail: { color: '#D1D5DB', fontSize: 12, lineHeight: 18 },
  noteBox: {
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    borderRadius: 10,
    padding: 10,
  },
  noteText: { color: '#FDE68A', fontSize: 11, lineHeight: 16 },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lifecycleRow: {
    backgroundColor: '#0B0F19',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  lifecycleTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  lifecyclePlatform: { color: '#F9FAFB', fontSize: 13, fontWeight: '700' },
  lifecycleSpan: { color: '#FCD34D', fontSize: 11, fontFamily: 'monospace', fontWeight: '700' },
  lifecycleMethod: { color: '#93C5FD', fontSize: 11, fontWeight: '600' },
  lifecycleRenewal: { color: '#9CA3AF', fontSize: 12, lineHeight: 17 },
  troubleRow: {
    backgroundColor: '#0B0F19',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  troubleCode: { color: '#FDA4AF', fontSize: 12, fontFamily: 'monospace', fontWeight: '700' },
  troublePlatform: { color: '#9CA3AF', fontSize: 11, fontWeight: '600' },
  troubleSymptom: { color: '#E5E7EB', fontSize: 12, fontWeight: '600' },
  troubleFix: { color: '#9CA3AF', fontSize: 12, lineHeight: 17 },
});
