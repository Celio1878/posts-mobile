import React, { useEffect, useRef, useState } from 'react';
import {
  Linking,
  Alert,
  RefreshControl,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as Crypto from 'expo-crypto';
import {
  BookOpen,
  ChevronRight,
  Cpu,
  Download,
  ExternalLink,
  FileText,
  HelpCircle,
  Image as ImageIcon,
  Plus,
  Rss,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react-native';

import { BrandLogo } from '@/components/BrandLogo';
import { isChannelConfigured } from '@/components/ChannelConfigModal';
import { AppKeyboardToolbar } from '@/components/keyboard';
import { ChannelListCard } from '@/components/settings/ChannelListCard';
import {
  ScheduleConfigCard,
  parseCronTimes,
} from '@/components/settings/ScheduleConfigCard';
import { usePostHub } from '@/context/PostHubContext';
import { pickSingleFileSafely } from '@/models/filePicker';
import { ApiService } from '@/services/api.service';
import { triggerLocalNotification } from '@/services/notification.service';
import type { ImageHostProvider } from '@/storage/localDatabase';
import type { ScheduleConfig, SocialPlatform, UserSettings } from '@/types';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const {
    db,
    credStore,
    installedModels,
    appSettings,
    updateAppSettings,
    refreshLocalState,
  } = usePostHub();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [includeSecretsInBackup, setIncludeSecretsInBackup] = useState(false);

  // Custom RSS Feed state
  const [newFeedLabel, setNewFeedLabel] = useState('');
  const [newFeedUrl, setNewFeedUrl] = useState('');
  const [customFeeds, setCustomFeeds] = useState(() => db.listCustomFeeds());

  // Instagram Image Host state
  const [cloudName, setCloudName] = useState(appSettings.cloudinary_cloud_name);
  const [uploadPreset, setUploadPreset] = useState(appSettings.cloudinary_upload_preset);
  const [imgbbKey, setImgbbKey] = useState('');

  useEffect(() => {
    setCloudName(appSettings.cloudinary_cloud_name);
    setUploadPreset(appSettings.cloudinary_upload_preset);
  }, [appSettings.cloudinary_cloud_name, appSettings.cloudinary_upload_preset]);

  const notifications = {
    queueAlerts: appSettings.queue_alerts,
    publishSuccess: appSettings.publish_success_alerts,
    weeklyReport: false,
  };

  const { data: settings } = useQuery<UserSettings>({
    queryKey: ['settings'],
    queryFn: () => ApiService.getSettings({ verify: true }),
  });

  const {
    data: schedule,
    error: scheduleError,
    isFetching: isFetchingSchedule,
    refetch: refetchSchedule,
  } = useQuery({
    queryKey: ['schedule'],
    queryFn: ApiService.getSchedule,
    retry: false,
  });

  const [scheduleDraft, setScheduleDraft] = useState<ScheduleConfig | null>(null);
  const hasScheduleChangesRef = useRef(false);

  const hasScheduleChanges = Boolean(
    schedule &&
      scheduleDraft &&
      (scheduleDraft.enabled !== schedule.enabled ||
        scheduleDraft.cron !== schedule.cron ||
        scheduleDraft.timezone !== schedule.timezone ||
        JSON.stringify([...(scheduleDraft.times || [])].sort()) !==
          JSON.stringify([...(schedule.times || [])].sort()) ||
        JSON.stringify([...(scheduleDraft.platforms || [])].sort()) !==
          JSON.stringify([...(schedule.platforms || [])].sort()) ||
        JSON.stringify([...(scheduleDraft.active_topics || [])].sort()) !==
          JSON.stringify([...(schedule.active_topics || [])].sort()))
  );
  hasScheduleChangesRef.current = hasScheduleChanges;

  useEffect(() => {
    if (schedule && (!scheduleDraft || !hasScheduleChangesRef.current)) {
      setScheduleDraft(schedule);
    }
  }, [schedule]);

  const updateScheduleMutation = useMutation({
    mutationFn: (config: ScheduleConfig) => ApiService.updateScheduleConfig(config),
    onSuccess: (saved) => {
      setScheduleDraft(saved);
      queryClient.setQueryData(['schedule'], saved);
      queryClient.invalidateQueries({ queryKey: ['schedule'] });
      triggerLocalNotification(
        saved.enabled ? 'Reminders Enabled' : 'Reminders Paused',
        saved.enabled
          ? `Local reminder active for ${(saved.platforms || []).join(', ')}`
          : 'Local reminders paused.',
        { id: `sched_${Date.now()}`, event_type: 'SCHEDULE_UPDATED' }
      );
      Alert.alert(
        t('common.success', 'Success'),
        t('settings.scheduleSavedSuccess', 'Schedule saved successfully.')
      );
    },
    onError: (error: Error) => {
      Alert.alert(t('common.error', 'Error'), error.message);
      refetchSchedule();
    },
  });

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['settings'] }),
        queryClient.invalidateQueries({ queryKey: ['schedule'] }),
        refetchSchedule(),
        refreshLocalState(),
      ]);
      setCustomFeeds(db.listCustomFeeds());
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleToggleAutoPublish = (value: boolean) => {
    if (!scheduleDraft) return;
    const currentPlatforms = scheduleDraft.platforms || [];
    if (value && currentPlatforms.length === 0) {
      const configured = (
        ['linkedin', 'twitter', 'substack', 'facebook', 'instagram'] as SocialPlatform[]
      ).filter((p) => isChannelConfigured(p, settings));
      setScheduleDraft({
        ...scheduleDraft,
        enabled: true,
        platforms: configured.length > 0 ? configured : ['linkedin'],
      });
      return;
    }
    setScheduleDraft({ ...scheduleDraft, enabled: value });
  };

  const handleToggleSchedulePlatform = (platform: SocialPlatform) => {
    if (!scheduleDraft) return;
    const currentPlatforms = scheduleDraft.platforms || [];
    let nextPlatforms: SocialPlatform[];
    if (currentPlatforms.includes(platform)) {
      if (currentPlatforms.length <= 1 && scheduleDraft.enabled) {
        Alert.alert(t('common.error', 'Error'), 'Keep at least 1 channel active.');
        return;
      }
      nextPlatforms = currentPlatforms.filter((p) => p !== platform);
    } else {
      nextPlatforms = [...currentPlatforms, platform];
    }
    setScheduleDraft({ ...scheduleDraft, platforms: nextPlatforms });
  };

  const handleToggleScheduleTime = (timeSlot: string) => {
    if (!scheduleDraft) return;
    const currentScheduleTimes =
      scheduleDraft.times && scheduleDraft.times.length > 0
        ? scheduleDraft.times
        : parseCronTimes(scheduleDraft.cron);

    let nextTimes: string[];
    if (currentScheduleTimes.includes(timeSlot)) {
      if (currentScheduleTimes.length <= 1) {
        Alert.alert(t('common.error', 'Error'), 'Select at least 1 daily schedule time.');
        return;
      }
      nextTimes = currentScheduleTimes.filter((item) => item !== timeSlot);
    } else {
      if (currentScheduleTimes.length >= 3) {
        Alert.alert(t('common.error', 'Error'), 'Maximum 3 daily schedule times allowed.');
        return;
      }
      nextTimes = Array.from(new Set([...currentScheduleTimes, timeSlot])).sort();
    }
    const firstTime = nextTimes[0] ?? '09:00';
    const minute = (firstTime.split(':')[1] ?? '00').trim();
    const hours = nextTimes
      .map((item) => parseInt(item.split(':')[0] ?? '9', 10))
      .sort((a, b) => a - b);
    const cron = `${parseInt(minute, 10)} ${hours.join(',')} * * *`;
    setScheduleDraft({ ...scheduleDraft, times: nextTimes, cron });
  };

  const handleToggleScheduleTopic = (topic: string) => {
    if (!scheduleDraft) return;
    const current = scheduleDraft.active_topics || [];
    const next = current.includes(topic)
      ? current.filter((item) => item !== topic)
      : [...current, topic];
    if (next.length === 0 && scheduleDraft.enabled) {
      Alert.alert(t('common.error', 'Error'), t('settings.minOneTopic', 'Keep at least 1 active topic.'));
      return;
    }
    setScheduleDraft({ ...scheduleDraft, active_topics: next });
  };

  const handleChangeTimezone = (tz: string) => {
    if (!scheduleDraft) return;
    setScheduleDraft({ ...scheduleDraft, timezone: tz });
  };

  const handleSaveSchedule = () => {
    if (!scheduleDraft || updateScheduleMutation.isPending || !hasScheduleChanges) return;
    updateScheduleMutation.mutate(scheduleDraft);
  };

  const handleDiscardSchedule = () => {
    if (schedule) setScheduleDraft(schedule);
  };

  const handleToggleNotification = (
    type: 'queueAlerts' | 'publishSuccess' | 'weeklyReport',
    value: boolean
  ) => {
    if (type === 'queueAlerts') updateAppSettings({ queue_alerts: value });
    if (type === 'publishSuccess') updateAppSettings({ publish_success_alerts: value });
  };

  const handleAddCustomFeed = () => {
    const label = newFeedLabel.trim();
    const url = newFeedUrl.trim();
    if (!label || !url.startsWith('https://')) {
      Alert.alert(t('common.error', 'Error'), 'Enter a feed name and an https:// RSS URL.');
      return;
    }
    db.upsertCustomFeed({
      id: `feed_${Crypto.randomUUID()}`,
      label,
      url,
      feed_type: 'rss',
      topic_key: 'custom',
      enabled: true,
    });
    setCustomFeeds(db.listCustomFeeds());
    setNewFeedLabel('');
    setNewFeedUrl('');
  };

  const handleSelectImageHost = (provider: ImageHostProvider) => {
    updateAppSettings({
      image_host_provider: provider,
      cloudinary_cloud_name: cloudName.trim(),
      cloudinary_upload_preset: uploadPreset.trim(),
    });
    if (provider === 'none') {
      Alert.alert(t('common.success', 'Success'), t('settings.imageHostSaved', 'Image host settings saved locally.'));
    }
  };

  const handleSaveImageHost = async (provider: ImageHostProvider) => {
    updateAppSettings({
      image_host_provider: provider,
      cloudinary_cloud_name: cloudName.trim(),
      cloudinary_upload_preset: uploadPreset.trim(),
    });
    if (provider === 'imgbb' && imgbbKey.trim()) {
      await credStore.save({ imgbb_api_key: imgbbKey.trim() });
      setImgbbKey('');
    }
    Alert.alert(t('common.success', 'Success'), t('settings.imageHostSaved', 'Image host settings saved locally.'));
  };

  const handleExportBackup = async () => {
    try {
      const creds = includeSecretsInBackup ? await credStore.load() : undefined;
      const json = db.exportBackupJson(
        creds ? { credentials: creds as Record<string, unknown> } : undefined
      );
      const outFile = new File(Paths.cache, `posthub-backup-${Date.now()}.json`);
      outFile.write(json);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(outFile.uri, {
          mimeType: 'application/json',
          dialogTitle: 'Export PostsHub Backup',
        });
      } else {
        Alert.alert(t('common.success', 'Success'), `Backup written to ${outFile.uri}`);
      }
    } catch (err) {
      Alert.alert(t('common.error', 'Error'), err instanceof Error ? err.message : 'Export failed');
    }
  };

  const handleImportBackup = async () => {
    try {
      const picked = await pickSingleFileSafely();
      if (!picked) return;
      const raw = await picked.text();
      const res = db.importBackupJson(raw);
      if (res.credentials) {
        await credStore.save(res.credentials);
      }
      await refreshLocalState();
      setCustomFeeds(db.listCustomFeeds());
      Alert.alert(
        t('common.success', 'Success'),
        `Imported ${res.importedPosts} posts and ${res.importedFeeds} feeds.`
      );
    } catch (err) {
      Alert.alert(t('common.error', 'Error'), err instanceof Error ? err.message : 'Import failed');
    }
  };

  const handleClearLocalData = () => {
    Alert.alert(
      t('settings.clearLocalTitle', 'Clear All Local Data'),
      t('settings.clearLocalDesc', 'Deletes all local posts, feeds, notifications, and stored credentials from this device.'),
      [
        { text: t('common.cancel', 'Cancel'), style: 'cancel' },
        {
          text: t('settings.clearConfirm', 'Clear Everything'),
          style: 'destructive',
          onPress: async () => {
            db.clearAllData();
            await credStore.clear();
            await refreshLocalState();
            setCustomFeeds([]);
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <KeyboardAwareScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        bottomOffset={40}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor="#3B82F6"
            colors={['#3B82F6']}
          />
        }
      >
        <View style={styles.header}>
          <Text style={styles.title}>{t('settings.title')}</Text>
          <Text style={styles.subtitle}>{t('settings.subtitle')}</Text>
        </View>

        {/* On-Device AI Models */}
        <Text style={styles.sectionHeader}>{t('models.sectionTitle', 'On-Device AI')}</Text>
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.settingRow}
            onPress={() => router.push('/models' as never)}
            activeOpacity={0.75}
          >
            <View style={styles.rowLeft}>
              <Cpu size={18} color="#3B82F6" />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>{t('models.manageTitle', 'Local AI Models (llama.rn)')}</Text>
                <Text style={styles.rowSub}>
                  {installedModels.length > 0
                    ? `${installedModels.length} installed · Active: ${appSettings.active_tier.toUpperCase()}`
                    : t('models.noneInstalled', 'No GGUF model downloaded yet (Template fallback active)')}
                </Text>
              </View>
            </View>
            <ChevronRight size={18} color="#6B7280" />
          </TouchableOpacity>
        </View>

        {/* Channel Settings Card */}
        <ChannelListCard
          settings={settings}
          onSelectChannel={(platform) => {
            router.push({
              pathname: '/modals/channel-config',
              params: { platform },
            });
          }}
        />

        {/* Credentials Setup Manual */}
        <View style={styles.card}>
          <TouchableOpacity
            style={styles.settingRow}
            onPress={() => router.push('/credentials-manual' as never)}
            activeOpacity={0.75}
          >
            <View style={styles.rowLeft}>
              <BookOpen size={18} color="#60A5FA" />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowLabel}>{t('manual.title', 'Credentials Setup Manual')}</Text>
                <Text style={styles.rowSub}>
                  {t('manual.settingsLinkSub', 'Step-by-step API keys, Redirect URIs, scopes & error fixes')}
                </Text>
              </View>
            </View>
            <ChevronRight size={18} color="#6B7280" />
          </TouchableOpacity>
        </View>

        {/* Automation & Schedule Card */}
        <ScheduleConfigCard
          scheduleDraft={scheduleDraft}
          hasScheduleChanges={hasScheduleChanges}
          isSaving={updateScheduleMutation.isPending}
          isFetchingSchedule={isFetchingSchedule}
          scheduleError={scheduleError as Error | null}
          mutationError={updateScheduleMutation.error as Error | null}
          settings={settings}
          notifications={notifications}
          onToggleAutoPublish={handleToggleAutoPublish}
          onToggleSchedulePlatform={handleToggleSchedulePlatform}
          onToggleScheduleTime={handleToggleScheduleTime}
          onToggleScheduleTopic={handleToggleScheduleTopic}
          onChangeTimezone={handleChangeTimezone}
          onSaveSchedule={handleSaveSchedule}
          onDiscardSchedule={handleDiscardSchedule}
          onToggleNotification={handleToggleNotification}
          onRetrySchedule={() => {
            updateScheduleMutation.reset();
            refetchSchedule();
          }}
        />

        {/* Custom RSS Feeds */}
        <Text style={styles.sectionHeader}>{t('settings.customFeeds', 'Custom RSS Feeds')}</Text>
        <View style={styles.card}>
          <View style={styles.innerPad}>
            <TextInput
              style={styles.input}
              placeholder="Feed Name (e.g. Simon Willison)"
              placeholderTextColor="#6B7280"
              value={newFeedLabel}
              onChangeText={setNewFeedLabel}
            />
            <TextInput
              style={styles.input}
              placeholder="https://example.com/feed.xml"
              placeholderTextColor="#6B7280"
              value={newFeedUrl}
              onChangeText={setNewFeedUrl}
              autoCapitalize="none"
            />
            <TouchableOpacity style={styles.smallBtn} onPress={handleAddCustomFeed}>
              <Plus size={15} color="#FFFFFF" />
              <Text style={styles.smallBtnText}>{t('settings.addFeed', 'Add RSS Feed')}</Text>
            </TouchableOpacity>
          </View>
          {customFeeds.map((feed) => (
            <View key={feed.id} style={[styles.settingRow, styles.rowBorder]}>
              <View style={styles.rowLeft}>
                <Rss size={16} color="#F59E0B" />
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowLabel}>{feed.label}</Text>
                  <Text style={styles.rowSub} numberOfLines={1}>{feed.url}</Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => {
                  db.deleteCustomFeed(feed.id);
                  setCustomFeeds(db.listCustomFeeds());
                }}
              >
                <Trash2 size={16} color="#EF4444" />
              </TouchableOpacity>
            </View>
          ))}
        </View>

        {/* Instagram Image Host */}
        <Text style={styles.sectionHeader}>{t('settings.imageHostTitle', 'Instagram Image Host (Optional)')}</Text>
        <View style={styles.card}>
          <View style={styles.innerPad}>
            <View style={styles.chipRow}>
              {(['none', 'cloudinary', 'imgbb'] as ImageHostProvider[]).map((prov) => (
                <TouchableOpacity
                  key={prov}
                  onPress={() => handleSelectImageHost(prov)}
                  style={[
                    styles.modeChip,
                    appSettings.image_host_provider === prov && styles.modeChipActive,
                  ]}
                >
                  <ImageIcon size={13} color={appSettings.image_host_provider === prov ? '#FFFFFF' : '#9CA3AF'} />
                  <Text
                    style={[
                      styles.modeChipText,
                      appSettings.image_host_provider === prov && styles.modeChipTextActive,
                    ]}
                  >
                    {prov === 'none' ? 'Public URL / Share' : prov.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            {appSettings.image_host_provider === 'cloudinary' && (
              <>
                <TextInput
                  style={styles.input}
                  placeholder="Cloudinary Cloud Name"
                  placeholderTextColor="#6B7280"
                  value={cloudName}
                  onChangeText={setCloudName}
                  autoCapitalize="none"
                />
                <TextInput
                  style={styles.input}
                  placeholder="Unsigned Upload Preset"
                  placeholderTextColor="#6B7280"
                  value={uploadPreset}
                  onChangeText={setUploadPreset}
                  autoCapitalize="none"
                />
                <TouchableOpacity style={styles.smallBtn} onPress={() => void handleSaveImageHost('cloudinary')}>
                  <Text style={styles.smallBtnText}>Save Cloudinary Config</Text>
                </TouchableOpacity>
              </>
            )}
            {appSettings.image_host_provider === 'imgbb' && (
              <>
                <TextInput
                  style={styles.input}
                  placeholder="ImgBB API Key"
                  placeholderTextColor="#6B7280"
                  value={imgbbKey}
                  onChangeText={setImgbbKey}
                  autoCapitalize="none"
                />
                <TouchableOpacity style={styles.smallBtn} onPress={() => void handleSaveImageHost('imgbb')}>
                  <Text style={styles.smallBtnText}>Save ImgBB Key</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>

        {/* Backup & Local Data */}
        <Text style={styles.sectionHeader}>{t('settings.backupTitle', 'Backup & Local Data')}</Text>
        <View style={styles.card}>
          <View style={[styles.settingRow, styles.rowBorder]}>
            <View style={styles.rowLeft}>
              <Shield size={18} color="#9CA3AF" />
              <Text style={styles.rowLabel}>{t('settings.includeSecrets', 'Include tokens in export')}</Text>
            </View>
            <Switch
              value={includeSecretsInBackup}
              onValueChange={setIncludeSecretsInBackup}
              trackColor={{ false: '#374151', true: '#2563EB' }}
            />
          </View>

          <TouchableOpacity style={[styles.settingRow, styles.rowBorder]} onPress={() => void handleExportBackup()}>
            <View style={styles.rowLeft}>
              <Download size={18} color="#60A5FA" />
              <Text style={styles.rowLabel}>{t('settings.exportBackup', 'Export JSON Backup')}</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.settingRow, styles.rowBorder]} onPress={() => void handleImportBackup()}>
            <View style={styles.rowLeft}>
              <Upload size={18} color="#34D399" />
              <Text style={styles.rowLabel}>{t('settings.importBackup', 'Import JSON Backup')}</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity style={styles.settingRow} onPress={handleClearLocalData}>
            <View style={styles.rowLeft}>
              <Trash2 size={18} color="#EF4444" />
              <Text style={[styles.rowLabel, { color: '#EF4444' }]}>
                {t('settings.clearLocalTitle', 'Clear All Local Data')}
              </Text>
            </View>
          </TouchableOpacity>
        </View>

        {/* Legal & Open Source */}
        <Text style={styles.sectionHeader}>{t('settings.legal')}</Text>
        <View style={styles.card}>
          <TouchableOpacity
            style={[styles.settingRow, styles.rowBorder]}
            onPress={() => Linking.openURL('https://aldeon.app/postshub/terms')}
          >
            <View style={styles.rowLeft}>
              <FileText size={18} color="#9CA3AF" />
              <Text style={styles.rowLabel}>Terms & Apache-2.0 License</Text>
            </View>
            <ExternalLink size={16} color="#6B7280" />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.settingRow, styles.rowBorder]}
            onPress={() => Linking.openURL('https://aldeon.app/postshub/privacy')}
          >
            <View style={styles.rowLeft}>
              <Shield size={18} color="#9CA3AF" />
              <Text style={styles.rowLabel}>{t('settings.privacyPolicy')}</Text>
            </View>
            <ExternalLink size={16} color="#6B7280" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.settingRow}
            onPress={() => Linking.openURL('https://aldeon.app/postshub/support')}
          >
            <View style={styles.rowLeft}>
              <HelpCircle size={18} color="#9CA3AF" />
              <Text style={styles.rowLabel}>{t('settings.helpSupport')}</Text>
            </View>
            <ExternalLink size={16} color="#6B7280" />
          </TouchableOpacity>
        </View>

        <View style={styles.footerBrandContainer}>
          <BrandLogo size="sm" style={{ marginBottom: 8 }} />
          <Text style={styles.versionText}>{t('settings.versionFooter')}</Text>
        </View>
      </KeyboardAwareScrollView>
      <AppKeyboardToolbar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0F19', overflow: 'hidden' },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 40 },
  header: { paddingTop: 16, paddingBottom: 16 },
  title: { fontSize: 24, fontWeight: '800', color: '#F9FAFB', letterSpacing: -0.5 },
  subtitle: { fontSize: 13, color: '#9CA3AF', marginTop: 4 },
  sectionHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: '#9CA3AF',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
    marginLeft: 4,
  },
  card: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 24,
  },
  innerPad: { padding: 14, gap: 10 },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  rowBorder: { borderBottomWidth: 1, borderBottomColor: '#1F2937' },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  rowLabel: { fontSize: 15, fontWeight: '500', color: '#F9FAFB' },
  rowSub: { fontSize: 12, color: '#9CA3AF', marginTop: 2 },
  input: {
    backgroundColor: '#0B0F19',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#F9FAFB',
    fontSize: 14,
  },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#2563EB',
    borderRadius: 10,
    paddingVertical: 10,
  },
  smallBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  modeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#0B0F19',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  modeChipActive: { backgroundColor: '#2563EB', borderColor: '#3B82F6' },
  modeChipText: { color: '#9CA3AF', fontSize: 12, fontWeight: '600' },
  modeChipTextActive: { color: '#FFFFFF' },
  versionText: { color: '#4B5563', fontSize: 11, textAlign: 'center' },
  footerBrandContainer: { alignItems: 'center', marginTop: 8, marginBottom: 8 },
});
