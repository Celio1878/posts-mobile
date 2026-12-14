import React from 'react';
import {
  Modal,
  Pressable,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  Clock,
  FileText,
  KeyRound,
  AlertTriangle,
  X,
  XCircle,
} from 'lucide-react-native';
import type { NotificationItem } from '@/types';

interface NotificationsModalProps {
  visible: boolean;
  notifications: NotificationItem[];
  isLoading?: boolean;
  onClose: () => void;
  onMarkAllRead: () => void;
  onSelectNotification?: (item: NotificationItem) => void;
}

function formatTimestamp(ts?: number): string {
  if (!ts) return 'Just now';
  const ms = ts < 10_000_000_000 ? ts * 1000 : ts;
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) return 'Recently';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getNotificationMeta(item: NotificationItem) {
  const st = (item.event_type || item.status || '').toUpperCase();
  if (st.includes('PUBLISHED') && !st.includes('PARTIAL')) {
    return {
      icon: CheckCircle2,
      color: '#10B981',
      bg: 'rgba(16, 185, 129, 0.12)',
      defaultTitle: 'Post Published',
    };
  }
  if (st === 'APPROVED') {
    return {
      icon: CheckCircle2,
      color: '#3B82F6',
      bg: 'rgba(59, 130, 246, 0.12)',
      defaultTitle: 'Post Approved',
    };
  }
  if (st === 'REJECTED' || st === 'DRAFT_DELETED') {
    return {
      icon: XCircle,
      color: '#EF4444',
      bg: 'rgba(239, 68, 68, 0.12)',
      defaultTitle: 'Post Cancelled / Rejected',
    };
  }
  if (st === 'FAILED' || st === 'FAILED_TO_QUEUE') {
    return {
      icon: XCircle,
      color: '#EF4444',
      bg: 'rgba(239, 68, 68, 0.12)',
      defaultTitle: 'Publishing Failed',
    };
  }
  if (st === 'PARTIALLY_PUBLISHED' || st === 'DRAFT_CREATED' || st.includes('EXPIR')) {
    return {
      icon: AlertTriangle,
      color: '#F59E0B',
      bg: 'rgba(245, 158, 11, 0.12)',
      defaultTitle: st === 'DRAFT_CREATED' ? 'Substack Verification Needed' : 'Action Required',
    };
  }
  if (st.includes('CREDENTIAL')) {
    return {
      icon: KeyRound,
      color: '#8B5CF6',
      bg: 'rgba(139, 92, 246, 0.12)',
      defaultTitle: 'Credentials Updated',
    };
  }
  if (st === 'AWAITING_APPROVAL' || st === 'SCHEDULE_UPDATED') {
    return {
      icon: Clock,
      color: '#60A5FA',
      bg: 'rgba(96, 165, 250, 0.12)',
      defaultTitle: st === 'SCHEDULE_UPDATED' ? 'Schedule Updated' : 'Draft Awaiting Approval',
    };
  }
  return {
    icon: FileText,
    color: '#9CA3AF',
    bg: 'rgba(156, 163, 175, 0.12)',
    defaultTitle: 'Draft Activity',
  };
}

export function NotificationsModal({
  visible,
  notifications,
  isLoading,
  onClose,
  onMarkAllRead,
  onSelectNotification,
}: NotificationsModalProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 20) }]}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.bellBadge}>
                <Bell size={18} color="#60A5FA" />
              </View>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.title} numberOfLines={1}>
                  {t('notifications.title', 'Notifications')}
                </Text>
                <Text style={styles.subtitle} numberOfLines={1}>
                  {unreadCount > 0
                    ? t('notifications.unreadCount', '{{count}} unread', { count: unreadCount })
                    : t('notifications.allCaughtUp', 'All caught up')}
                </Text>
              </View>
            </View>
            <View style={styles.headerActions}>
              {unreadCount > 0 && (
                <TouchableOpacity style={styles.markReadBtn} onPress={onMarkAllRead} activeOpacity={0.7}>
                  <CheckCheck size={14} color="#60A5FA" />
                  <Text style={styles.markReadText} numberOfLines={1}>
                    {t('notifications.markAllRead', 'Mark all read')}
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.closeBtn} onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <X size={20} color="#9CA3AF" />
              </TouchableOpacity>
            </View>
          </View>

              {isLoading ? (
                <View style={styles.emptyBox}>
                  <ActivityIndicator size="large" color="#3B82F6" />
                </View>
              ) : notifications.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Bell size={36} color="#4B5563" />
                  <Text style={styles.emptyTitle}>{t('notifications.emptyTitle', 'No notifications yet')}</Text>
                  <Text style={styles.emptySubtitle}>
                    {t(
                      'notifications.emptySubtitle',
                      'Alerts for drafts, approvals, cancellations, published posts, and credential updates will appear here.'
                    )}
                  </Text>
                </View>
              ) : (
            <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
              {notifications.map((item) => {
                const meta = getNotificationMeta(item);
                const Icon = meta.icon;
                const isUnread = !item.read;

                return (
                  <TouchableOpacity
                    key={item.id || String(item.created_at)}
                    style={[styles.card, isUnread && styles.cardUnread]}
                    activeOpacity={0.8}
                    onPress={() => onSelectNotification?.(item)}
                  >
                    <View style={[styles.iconWrap, { backgroundColor: meta.bg }]}>
                      <Icon size={18} color={meta.color} />
                    </View>
                    <View style={styles.cardBody}>
                      <View style={styles.cardHeaderRow}>
                        <Text style={styles.cardTitle} numberOfLines={1}>
                          {item.title || meta.defaultTitle}
                        </Text>
                        <Text style={styles.timeText}>{formatTimestamp(item.created_at)}</Text>
                      </View>
                      <Text style={styles.cardMessage}>{item.message}</Text>
                    </View>
                    {isUnread && <View style={styles.unreadDot} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#0B0F19',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: '#1F2937',
    maxHeight: '84%',
    minHeight: '50%',
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1F2937',
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    flexShrink: 1,
    minWidth: 0,
  },
  bellBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(59, 130, 246, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#F9FAFB',
    fontSize: 17,
    fontWeight: '800',
  },
  subtitle: {
    color: '#9CA3AF',
    fontSize: 12,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexShrink: 0,
  },
  markReadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.25)',
  },
  markReadText: {
    color: '#60A5FA',
    fontSize: 12,
    fontWeight: '700',
  },
  closeBtn: {
    padding: 4,
  },
  emptyBox: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  emptyTitle: {
    color: '#F9FAFB',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 6,
  },
  emptySubtitle: {
    color: '#9CA3AF',
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  list: {
    padding: 16,
    gap: 10,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 14,
    padding: 14,
    gap: 12,
  },
  cardUnread: {
    borderColor: 'rgba(59, 130, 246, 0.45)',
    backgroundColor: '#131C31',
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  cardBody: {
    flex: 1,
    gap: 4,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    color: '#F9FAFB',
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  timeText: {
    color: '#6B7280',
    fontSize: 11,
    fontWeight: '500',
  },
  cardMessage: {
    color: '#D1D5DB',
    fontSize: 13,
    lineHeight: 18,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#3B82F6',
    marginTop: 6,
  },
});
