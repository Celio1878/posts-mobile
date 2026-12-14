import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { PlatformBadge } from '@/components/PlatformBadge';
import { getPostPlatforms } from '@/constants/platforms';
import { stripHtmlPreview } from '@/utils/html';
import type { PostItem, QueueItem } from '@/types';
import { Check, X, Edit3, ExternalLink, RotateCcw } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

export interface PostCardProps {
  item: PostItem | QueueItem;
  mode?: 'queue' | 'history';
  onApprove?: (id: string) => void;
  onReject?: (id: string) => void;
  onEdit?: (item: QueueItem) => void;
  onOpenUrl?: (url: string) => void;
  onOpenLink?: (url?: string) => void;
  onRetry?: (id: string) => void;
  disabled?: boolean;
}

export function PostCard({
  item,
  mode,
  onApprove,
  onReject,
  onEdit,
  onOpenUrl,
  onOpenLink,
  onRetry,
  disabled = false,
}: PostCardProps) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const [imageLoadFailed, setImageLoadFailed] = useState(false);

  const platforms = getPostPlatforms(item);

  const rawPostText =
    ('content' in item && item.content) ||
    item.post_text ||
    item.x_post_text ||
    ('facebook_post' in item && item.facebook_post) ||
    item.facebook_post_text ||
    item.instagram_caption ||
    (typeof ('substack_article' in item && item.substack_article) === 'string'
      ? (item.substack_article as string)
      : '') ||
    '';
  const postText = stripHtmlPreview(rawPostText);

  const rawDate = ('scheduledFor' in item && item.scheduledFor) || item.created_at;
  const parsedDate = rawDate ? new Date(rawDate) : null;
  const dateFormatted =
    parsedDate && !isNaN(parsedDate.getTime())
      ? parsedDate.toLocaleDateString(undefined, {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

  const statusStr = String(item.status || 'UNKNOWN');
  const isDrafted = statusStr === 'DRAFTED' || statusStr === 'drafted';
  const isQueue =
    mode === 'queue' &&
    (statusStr === 'AWAITING_APPROVAL' || statusStr === 'pending' || isDrafted);

  const isApproved =
    statusStr === 'APPROVED' ||
    statusStr === 'PUBLISHED' ||
    statusStr === 'approved' ||
    statusStr === 'published';

  const isPartiallyPublished =
    statusStr === 'PARTIALLY_PUBLISHED' ||
    statusStr === 'partially_published' ||
    statusStr === 'DRAFT_CREATED' ||
    statusStr === 'draft_created';

  const isFailed =
    statusStr === 'FAILED' ||
    statusStr === 'REJECTED' ||
    statusStr === 'failed' ||
    statusStr === 'rejected';

  const previewText =
    !expanded && postText.length > 200
      ? postText.slice(0, 200) + '...'
      : postText;

  const itemId = item.id || item.post_id;
  const externalLink =
    ('permalink' in item && item.permalink) ||
    ('externalUrl' in item && item.externalUrl) ||
    ('substack_url' in item && item.substack_url);

  const canRetry = Boolean(onRetry) && (isFailed || isPartiallyPublished || isDrafted);

  const handleLinkPress = () => {
    if (onOpenLink) {
      onOpenLink(externalLink || undefined);
    } else if (onOpenUrl && externalLink) {
      onOpenUrl(externalLink);
    }
  };

  return (
    <View style={styles.card}>
      {/* Header with Topic & Status/Date */}
      <View style={styles.header}>
        <View style={styles.topicBadge}>
          <Text style={styles.topicText} numberOfLines={1}>
            {item.topic_label || item.topic || t('postCard.socialUpdate', 'Social Update')}
          </Text>
        </View>
        <Text style={styles.dateText}>{dateFormatted}</Text>
      </View>

      {/* Target Platforms */}
      <View style={styles.platformsRow}>
        {platforms.map((p) => (
          <PlatformBadge key={p} platform={p} size="sm" />
        ))}
      </View>

      {/* Post Text Content */}
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => setExpanded(!expanded)}
      >
        <Text style={styles.content}>{previewText}</Text>
        {postText.length > 200 && (
          <Text style={styles.seeMore}>
            {expanded ? t('postCard.showLess', 'Show less') : t('postCard.showMore', 'Show more')}
          </Text>
        )}
      </TouchableOpacity>

      {/* Media Preview if attached */}
      {item.image_url && !imageLoadFailed && (
        <Image
          source={{ uri: item.image_url }}
          style={styles.imagePreview}
          resizeMode="cover"
          onError={() => setImageLoadFailed(true)}
        />
      )}

      {/* Error Box if failed */}
      {'channel_errors' in item && item.channel_errors && Object.keys(item.channel_errors).length > 0 ? (
        <View style={styles.errorBox}>
          {Object.entries(item.channel_errors).map(([ch, msg]) =>
            msg ? (
              <Text key={ch} style={styles.errorText}>
                {ch.toUpperCase()}: {msg}
              </Text>
            ) : null
          )}
        </View>
      ) : 'error' in item && Boolean(item.error) ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{item.error}</Text>
        </View>
      ) : null}

      {/* Footer Actions */}
      {isQueue ? (
        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.editBtn, disabled && { opacity: 0.5 }]}
            onPress={() => onEdit?.(item as QueueItem)}
            disabled={disabled}
            activeOpacity={0.8}
          >
            <Edit3 size={15} color="#F59E0B" />
            <Text style={styles.editBtnText}>{t('queue.edit', 'Edit')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, styles.rejectBtn, disabled && { opacity: 0.5 }]}
            onPress={() => onReject?.(itemId)}
            disabled={disabled}
            activeOpacity={0.8}
          >
            <X size={15} color="#EF4444" />
            <Text style={styles.rejectBtnText}>{t('postCard.reject', 'Reject')}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, styles.approveBtn, disabled && { opacity: 0.5 }]}
            onPress={() => onApprove?.(itemId)}
            disabled={disabled}
            activeOpacity={0.8}
          >
            <Check size={15} color="#10B981" />
            <Text style={styles.approveBtnText}>{t('queue.approve', 'Approve')}</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.historyFooter}>
          <View style={styles.historyStatusGroup}>
            <View
              style={[
                styles.statusPill,
                isApproved && styles.statusApproved,
                isPartiallyPublished && styles.statusPartial,
                isFailed && styles.statusFailed,
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  isApproved && styles.statusApprovedText,
                  isPartiallyPublished && styles.statusPartialText,
                  isFailed && styles.statusFailedText,
                ]}
              >
                {statusStr.toUpperCase()}
              </Text>
            </View>

            {canRetry && (
              <TouchableOpacity
                style={styles.retryBtn}
                onPress={() => onRetry?.(itemId)}
                activeOpacity={0.7}
              >
                <RotateCcw size={12} color="#F59E0B" />
                <Text style={styles.retryBtnText}>{t('postCard.retry', 'Retry')}</Text>
              </TouchableOpacity>
            )}
          </View>

          {externalLink && (
            <TouchableOpacity
              style={styles.linkBtn}
              onPress={handleLinkPress}
              activeOpacity={0.7}
            >
              <ExternalLink size={14} color="#60A5FA" />
              <Text style={styles.linkBtnText}>{t('postCard.viewLive', 'View Live')}</Text>
            </TouchableOpacity>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#111827',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  topicBadge: {
    backgroundColor: '#1F2937',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    flexShrink: 1,
  },
  topicText: {
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '600',
  },
  dateText: {
    color: '#6B7280',
    fontSize: 12,
  },
  platformsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  content: {
    color: '#F9FAFB',
    fontSize: 14,
    lineHeight: 21,
  },
  seeMore: {
    color: '#60A5FA',
    fontSize: 13,
    fontWeight: '500',
    marginTop: 6,
  },
  imagePreview: {
    width: '100%',
    height: 160,
    borderRadius: 10,
    marginTop: 12,
    backgroundColor: '#1F2937',
  },
  actionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: 8,
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#1F2937',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    borderWidth: 1,
    gap: 5,
  },
  editBtn: {
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderColor: 'rgba(245, 158, 11, 0.3)',
  },
  editBtnText: {
    color: '#F59E0B',
    fontSize: 13,
    fontWeight: '600',
  },
  rejectBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  rejectBtnText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '600',
  },
  approveBtn: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  approveBtnText: {
    color: '#10B981',
    fontSize: 13,
    fontWeight: '600',
  },
  historyFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#1F2937',
  },
  historyStatusGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    flexShrink: 1,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#1F2937',
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#9CA3AF',
  },
  statusApproved: {
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
  },
  statusApprovedText: {
    color: '#10B981',
  },
  statusFailed: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
  },
  statusFailedText: {
    color: '#EF4444',
  },
  statusPartial: {
    backgroundColor: 'rgba(245, 158, 11, 0.15)',
  },
  statusPartialText: {
    color: '#F59E0B',
  },
  errorBox: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderColor: 'rgba(239, 68, 68, 0.25)',
    borderWidth: 1,
    borderRadius: 8,
    padding: 8,
    marginTop: 10,
  },
  errorText: {
    color: '#F87171',
    fontSize: 11,
    fontFamily: 'monospace',
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
  },
  retryBtnText: {
    color: '#F59E0B',
    fontSize: 11,
    fontWeight: '600',
  },
  linkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  linkBtnText: {
    color: '#60A5FA',
    fontSize: 12,
    fontWeight: '600',
  },
});
