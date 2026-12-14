import React from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Cpu, Download, FolderOpen, Trash2, CheckCircle2, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import {
  MODEL_TIERS,
  TIER_ORDER,
  formatBytesCompact,
  getArtifactForTier,
  getTierStatus,
} from '@/models/catalog';
import type { ModelTierId } from '@/storage/localDatabase';
import { usePostHub } from '@/context/PostHubContext';

export default function ModelsModalScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    installedModels,
    appSettings,
    downloadState,
    recommendedTier,
    downloadModelTier,
    cancelModelDownload,
    activateModelTier,
    deleteModelTier,
    importLocalModelFile,
    updateAppSettings,
  } = usePostHub();

  const isBusy = downloadState.phase === 'downloading' || downloadState.phase === 'verifying';

  const handleDownload = async (tier: ModelTierId) => {
    try {
      await downloadModelTier(tier);
    } catch (err) {
      Alert.alert(
        t('common.error', 'Error'),
        err instanceof Error ? err.message : 'Download failed'
      );
    }
  };

  const handleImport = async () => {
    try {
      const imported = await importLocalModelFile();
      if (imported) {
        Alert.alert(
          t('common.success', 'Success'),
          t('models.importSuccess', `Imported ${imported.filename} cleanly.`)
        );
      }
    } catch (err) {
      Alert.alert(
        t('common.error', 'Error'),
        err instanceof Error ? err.message : 'Import failed'
      );
    }
  };

  return (
    <View style={[styles.container, { paddingTop: 22 }]}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Cpu size={20} color="#3B82F6" />
          <Text style={styles.title} numberOfLines={1}>
            {t('models.title', 'On-Device AI Models')}
          </Text>
        </View>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
          <X size={20} color="#9CA3AF" />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom + 24, 40) },
        ]}
      >
        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>
            {t('models.zeroCloudTitle', '100% Private Local Inference')}
          </Text>
          <Text style={styles.bannerDesc}>
            {t(
              'models.zeroCloudDesc',
              `Apache-2.0 GGUF models verified via streaming SHA-256. Recommended for your device: ${recommendedTier.tier.toUpperCase()}.`
            )}
          </Text>
        </View>

        <View style={styles.modeCard}>
          <Text style={styles.modeLabel}>{t('models.memoryMode', 'Memory Strategy')}</Text>
          <View style={styles.modeRow}>
            {(['sequential', 'resident'] as const).map((mode) => (
              <TouchableOpacity
                key={mode}
                onPress={() => updateAppSettings({ memory_mode: mode })}
                style={[
                  styles.modeChip,
                  appSettings.memory_mode === mode && styles.modeChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.modeChipText,
                    appSettings.memory_mode === mode && styles.modeChipTextActive,
                  ]}
                >
                  {mode === 'resident'
                    ? t('models.resident', 'Keep Loaded (Fast)')
                    : t('models.sequential', 'Load on Demand (Low RAM)')}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {TIER_ORDER.map((tierId) => {
          const def = MODEL_TIERS[tierId];
          const spec = getArtifactForTier(tierId);
          const status = getTierStatus(tierId, installedModels, appSettings);
          const isCurrentDownload = downloadState.activeTier === tierId && isBusy;

          return (
            <View key={tierId} style={[styles.card, status === 'active' && styles.cardActive]}>
              <View style={styles.cardHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>
                    {tierId.toUpperCase()} · {spec.label}
                  </Text>
                  <Text style={styles.cardMeta}>
                    {formatBytesCompact(def.totalBytes)} · {def.minRamGb} GB+ RAM · {spec.license}
                  </Text>
                </View>
                {status === 'active' && (
                  <View style={styles.activeBadge}>
                    <CheckCircle2 size={14} color="#10B981" />
                    <Text style={styles.activeBadgeText}>{t('models.active', 'Active')}</Text>
                  </View>
                )}
              </View>

              {isCurrentDownload && (
                <View style={styles.progressBox}>
                  <ActivityIndicator size="small" color="#3B82F6" />
                  <Text style={styles.progressText}>
                    {downloadState.phase === 'verifying'
                      ? t('models.verifying', 'Verifying SHA-256 checksum...')
                      : `${formatBytesCompact(downloadState.overallBytesWritten)} / ${formatBytesCompact(
                          downloadState.overallBytesTotal
                        )}`}
                  </Text>
                  <TouchableOpacity onPress={cancelModelDownload}>
                    <Text style={styles.cancelText}>{t('common.cancel', 'Cancel')}</Text>
                  </TouchableOpacity>
                </View>
              )}

              <View style={styles.actionsRow}>
                {status === 'missing' && !isCurrentDownload && (
                  <TouchableOpacity
                    disabled={isBusy}
                    onPress={() => void handleDownload(tierId)}
                    style={[styles.primaryBtn, isBusy && styles.disabled]}
                  >
                    <Download size={15} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>
                      {t('models.download', 'Download')}
                    </Text>
                  </TouchableOpacity>
                )}

                {status === 'installed' && tierId !== 'vision' && (
                  <TouchableOpacity
                    onPress={() => void activateModelTier(tierId)}
                    style={styles.primaryBtn}
                  >
                    <Text style={styles.primaryBtnText}>{t('models.activate', 'Use Model')}</Text>
                  </TouchableOpacity>
                )}

                {(status === 'installed' || status === 'active') && (
                  <TouchableOpacity
                    onPress={() => void deleteModelTier(tierId)}
                    style={styles.dangerBtn}
                  >
                    <Trash2 size={15} color="#F87171" />
                    <Text style={styles.dangerBtnText}>{t('models.delete', 'Remove')}</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        })}

        <TouchableOpacity onPress={() => void handleImport()} style={styles.importBtn}>
          <FolderOpen size={16} color="#93C5FD" />
          <Text style={styles.importBtnText}>
            {t('models.importLocal', 'Import Local .gguf File')}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#111827' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1F2937',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 },
  title: { color: '#F9FAFB', fontSize: 18, fontWeight: '700', flex: 1 },
  closeBtn: { padding: 6 },
  content: { padding: 20, gap: 14 },
  banner: {
    backgroundColor: '#0B0F19',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1E3A8A',
  },
  bannerTitle: { color: '#93C5FD', fontSize: 14, fontWeight: '700', marginBottom: 4 },
  bannerDesc: { color: '#9CA3AF', fontSize: 13, lineHeight: 18 },
  modeCard: {
    backgroundColor: '#0B0F19',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1F2937',
    gap: 10,
  },
  modeLabel: { color: '#D1D5DB', fontSize: 13, fontWeight: '600' },
  modeRow: { flexDirection: 'row', gap: 8 },
  modeChip: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: '#1F2937',
    alignItems: 'center',
  },
  modeChipActive: { backgroundColor: '#2563EB' },
  modeChipText: { color: '#9CA3AF', fontSize: 12, fontWeight: '600', textAlign: 'center' },
  modeChipTextActive: { color: '#FFFFFF' },
  card: {
    backgroundColor: '#0B0F19',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1F2937',
    gap: 12,
  },
  cardActive: { borderColor: '#10B981' },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  cardTitle: { color: '#F9FAFB', fontSize: 15, fontWeight: '700' },
  cardMeta: { color: '#9CA3AF', fontSize: 12, marginTop: 4 },
  activeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#065F4633',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  activeBadgeText: { color: '#34D399', fontSize: 11, fontWeight: '700' },
  progressBox: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#111827',
    padding: 10,
    borderRadius: 10,
  },
  progressText: { flex: 1, color: '#D1D5DB', fontSize: 12 },
  cancelText: { color: '#F87171', fontSize: 12, fontWeight: '700' },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#2563EB',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#7F1D1D33',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  dangerBtnText: { color: '#F87171', fontSize: 13, fontWeight: '700' },
  disabled: { opacity: 0.5 },
  importBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1D4ED8',
    backgroundColor: '#1E3A8A22',
  },
  importBtnText: { color: '#93C5FD', fontSize: 14, fontWeight: '600' },
});
