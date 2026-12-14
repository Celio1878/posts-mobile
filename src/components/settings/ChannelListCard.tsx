import { isChannelConfigured, type ChannelTarget } from '@/components/ChannelConfigModal';
import { PlatformBadge } from '@/components/PlatformBadge';
import type { UserSettings } from '@/types';
import { AlertCircle, CheckCircle2, ChevronRight } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export interface ChannelListCardProps {
  settings?: UserSettings | null;
  onSelectChannel: (platform: ChannelTarget) => void;
}

const CHANNEL_ROWS: { key: ChannelTarget; badgePlatform: 'linkedin' | 'twitter' | 'facebook' | 'substack'; label: string }[] = [
  { key: 'linkedin', badgePlatform: 'linkedin', label: 'LinkedIn' },
  { key: 'twitter', badgePlatform: 'twitter', label: 'X (Twitter)' },
  { key: 'meta', badgePlatform: 'facebook', label: 'Meta (FB & IG)' },
  { key: 'substack', badgePlatform: 'substack', label: 'Substack' },
];

export function ChannelListCard({ settings, onSelectChannel }: ChannelListCardProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      <Text style={styles.sectionHeader}>{t('settings.channelsTitle', 'Channel settings')}</Text>
      <View style={styles.card}>
        {CHANNEL_ROWS.map((row, idx) => {
          const isLast = idx === CHANNEL_ROWS.length - 1;
          const isMeta = row.key === 'meta';
          const isConnected = isMeta
            ? isChannelConfigured('facebook', settings) || isChannelConfigured('instagram', settings)
            : isChannelConfigured(row.key, settings);

          const health = isMeta
            ? settings?.credential_health?.facebook === 'expired' ||
              settings?.credential_health?.instagram === 'expired'
              ? 'expired'
              : isConnected
              ? 'valid'
              : 'missing'
            : settings?.credential_health?.[row.key] || (isConnected ? 'valid' : 'missing');

          return (
            <TouchableOpacity
              key={row.key}
              style={[styles.settingRow, !isLast && styles.rowBorder]}
              onPress={() => onSelectChannel(row.key)}
              activeOpacity={0.7}
            >
              <View style={styles.rowLeft}>
                <PlatformBadge platform={row.badgePlatform} size="sm" />
                <Text style={styles.rowLabel} numberOfLines={1}>
                  {row.label}
                </Text>
              </View>
              <View style={styles.rowRight}>
                <View style={styles.statusBadge}>
                  {health === 'expired' ? (
                    <View style={styles.connectedRow}>
                      <AlertCircle size={14} color="#F43F5E" />
                      <Text style={styles.expiredText}>{t('settings.healthExpired', 'Token Expired')}</Text>
                    </View>
                  ) : isConnected ? (
                    <View style={styles.connectedRow}>
                      <CheckCircle2 size={14} color="#10B981" />
                      <Text style={styles.connectedText}>{t('settings.healthValid', 'Connected')}</Text>
                    </View>
                  ) : (
                    <Text style={styles.notConnectedText}>{t('settings.notConfigured', 'Not configured')}</Text>
                  )}
                </View>
                <ChevronRight size={16} color="#6B7280" />
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
  },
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
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1F2937',
    overflow: 'hidden',
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: '#1F2937',
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
    marginRight: 8,
  },
  rowRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  rowLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F9FAFB',
    flexShrink: 1,
  },
  statusBadge: {
    backgroundColor: '#1F2937',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  connectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  connectedText: {
    color: '#10B981',
    fontSize: 11,
    fontWeight: '600',
  },
  expiredText: {
    color: '#F43F5E',
    fontSize: 11,
    fontWeight: '600',
  },
  notConnectedText: {
    color: '#6B7280',
    fontSize: 11,
    fontWeight: '500',
  },
});
