import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Clock } from 'lucide-react-native';
import { ApiService } from '@/services/api.service';
import { triggerLocalNotification } from '@/services/notification.service';
import { PostCard } from '@/components/PostCard';
import { EditPostModal } from '@/components/EditPostModal';
import { EmptyState } from '@/components/EmptyState';
import type { QueueItem } from '@/types';
import { useTranslation } from 'react-i18next';

type FilterType = 'all' | 'pending' | 'approved' | 'rejected';

export default function QueueScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [filter, setFilter] = useState<FilterType>('pending');
  const [editingItem, setEditingItem] = useState<QueueItem | null>(null);

  const {
    data: queue = [],
    isLoading,
    isRefetching,
    refetch,
  } = useQuery<QueueItem[]>({
    queryKey: ['queue'],
    queryFn: ApiService.getQueue,
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => ApiService.approveQueueItem(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ['queue'] });
      queryClient.invalidateQueries({ queryKey: ['history'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      triggerLocalNotification(
        'Post Approved',
        `Post ${id.slice(0, 8)} approved — publishing to selected channels.`,
        { id: `${id}_APPROVED`, event_type: 'APPROVED', post_id: id }
      );
    },
    onError: (err: any) => {
      Alert.alert('Error', err.message || 'Failed to approve item.');
    },
  });

  const rejectMutation = useMutation({
    mutationFn: (id: string) => ApiService.rejectQueueItem(id),
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ['queue'] });
      queryClient.invalidateQueries({ queryKey: ['history'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      triggerLocalNotification(
        'Post Cancelled / Rejected',
        `Post ${id.slice(0, 8)} was cancelled and removed from the queue.`,
        { id: `${id}_REJECTED`, event_type: 'REJECTED', post_id: id }
      );
    },
    onError: (err: any) => {
      Alert.alert('Error', err.message || 'Failed to reject item.');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      updates,
      scheduledFor,
    }: {
      id: string;
      updates: {
        headline?: string;
        post_text: string;
        x_post_text?: string;
        facebook_post?: string;
        instagram_caption?: string;
        substack_article?: string;
      };
      scheduledFor: string;
    }) => ApiService.updateQueueItem(id, { ...updates, scheduledFor }),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['queue'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      setEditingItem(null);
      triggerLocalNotification(
        'Draft Updated',
        `Saved edits to draft ${variables.id.slice(0, 8)}.`,
        { id: `${variables.id}_DRAFT_EDITED_${Date.now()}`, event_type: 'DRAFT_EDITED', post_id: variables.id }
      );
    },
    onError: (err: any) => {
      Alert.alert('Error', err.message || 'Failed to save edits.');
    },
  });

  const filteredQueue = queue.filter((item: QueueItem) => {
    if (filter === 'all') return true;
    const itemStatus = String(item.status || '').toLowerCase();
    if (filter === 'pending') {
      return itemStatus === 'pending' || itemStatus === 'awaiting_approval' || itemStatus === 'drafted';
    }
    return itemStatus === filter || (filter === 'rejected' && itemStatus === 'failed');
  });

  const filterOptions: { label: string; value: FilterType }[] = [
    { label: t('queue.statusPending'), value: 'pending' },
    { label: t('queue.statusApproved'), value: 'approved' },
    { label: t('queue.statusRejected', 'Rejected'), value: 'rejected' },
    { label: t('history.filterAll'), value: 'all' },
  ];

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>{t('queue.title')}</Text>
          <Text style={styles.subtitle}>
            {t('queue.subtitle')}
          </Text>
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filtersWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.filtersScrollView}
          contentContainerStyle={styles.filtersContainer}
        >
          {filterOptions.map((opt) => {
            const isActive = filter === opt.value;
            const count =
              opt.value === 'all'
                ? queue.length
                : queue.filter((i: QueueItem) => {
                    const status = String(i.status || '').toLowerCase();
                    if (opt.value === 'pending') {
                      return status === 'pending' || status === 'awaiting_approval' || status === 'drafted';
                    }
                    if (opt.value === 'rejected') {
                      return status === 'rejected' || status === 'failed';
                    }
                    return status === opt.value;
                  }).length;

            return (
              <TouchableOpacity
                key={opt.value}
                style={[styles.filterChip, isActive && styles.filterChipActive]}
                onPress={() => setFilter(opt.value)}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.filterChipText,
                    isActive && styles.filterChipTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
                <View
                  style={[
                    styles.countBadge,
                    isActive && styles.countBadgeActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.countBadgeText,
                      isActive && styles.countBadgeTextActive,
                    ]}
                  >
                    {count}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* List */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => void refetch()}
            tintColor="#3B82F6"
            colors={['#3B82F6']}
          />
        }
      >
        {filteredQueue.length === 0 ? (
          <EmptyState
            icon={Clock}
            title={t('queue.emptyTitle')}
            description={t('queue.emptySubtitle')}
          />
        ) : (
          <View style={styles.list}>
            {filteredQueue.map((item: QueueItem) => {
              const itemId = item.id || item.post_id;
              const isBusy = approveMutation.isPending || rejectMutation.isPending || updateMutation.isPending;
              return (
                <PostCard
                  key={itemId}
                  item={item}
                  mode="queue"
                  disabled={isBusy}
                  onApprove={() => approveMutation.mutate(itemId)}
                  onReject={() =>
                    Alert.alert(
                      t('queue.confirmRejectTitle', 'Reject Draft?'),
                      t('queue.confirmRejectMsg', 'This draft will be archived and will not be published.'),
                      [
                        { text: t('common.cancel', 'Cancel'), style: 'cancel' },
                        {
                          text: t('postCard.reject', 'Reject'),
                          style: 'destructive',
                          onPress: () => rejectMutation.mutate(itemId),
                        },
                      ]
                    )
                  }
                  onEdit={() => setEditingItem(item)}
                />
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Edit Modal */}
      {editingItem && (
        <EditPostModal
          visible={!!editingItem}
          item={editingItem}
          onClose={() => setEditingItem(null)}
          onSave={async (updates, scheduledFor) => {
            const itemId = editingItem.id || editingItem.post_id;
            await updateMutation.mutateAsync({
              id: itemId,
              updates,
              scheduledFor,
            });
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0F19',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#F9FAFB',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    color: '#9CA3AF',
    marginTop: 4,
  },
  filtersWrap: {
    marginBottom: 12,
  },
  filtersScrollView: {
    flexGrow: 0,
    flexShrink: 0,
  },
  filtersContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    gap: 8,
    alignItems: 'center',
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 20,
    paddingVertical: 6,
    paddingHorizontal: 12,
    gap: 6,
  },
  filterChipActive: {
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    borderColor: '#3B82F6',
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#9CA3AF',
  },
  filterChipTextActive: {
    color: '#60A5FA',
  },
  countBadge: {
    backgroundColor: '#1F2937',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  countBadgeActive: {
    backgroundColor: '#3B82F6',
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#9CA3AF',
  },
  countBadgeTextActive: {
    color: '#FFFFFF',
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  list: {
    gap: 14,
    paddingTop: 4,
  },
});
