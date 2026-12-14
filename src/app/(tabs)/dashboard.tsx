import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { ArrowRight, Bell, CheckCircle, Clock, Send, Sparkles, TrendingUp } from 'lucide-react-native';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BrandLogo } from '@/components/BrandLogo';
import { MetricCard } from '@/components/MetricCard';
import { NotificationsModal } from '@/components/NotificationsModal';
import { PlatformBadge } from '@/components/PlatformBadge';
import { SUPPORTED_PLATFORMS, getPostPlatforms } from '@/constants/platforms';
import { ApiService } from '@/services/api.service';
import { usePostHub } from '@/context/PostHubContext';
import type { AnalyticsData, NotificationItem, QueueItem, SocialPlatform } from '@/types';

export default function DashboardScreen() {
	const { t } = useTranslation();
	const router = useRouter();
	const queryClient = useQueryClient();
	const { installedModels, appSettings } = usePostHub();
	const [notificationsVisible, setNotificationsVisible] = useState(false);
	const [runningPipeline, setRunningPipeline] = useState(false);

	const handleRunTopicPipeline = async () => {
		if (runningPipeline) return;
		setRunningPipeline(true);
		try {
			const sched = await ApiService.getSchedule();
			const topic = sched.active_topics?.[0] || 'ai_engineering';
			await ApiService.triggerPipeline(topic);
			await Promise.all([refetchAnalytics(), refetchQueue(), refetchNotifications()]);
		} catch (err) {
			Alert.alert(
				t('common.error', 'Error'),
				err instanceof Error ? err.message : 'Failed to run topic pipeline.'
			);
		} finally {
			setRunningPipeline(false);
		}
	};

	const {
		data: analytics,
		isRefetching: isAnalyticsRefetching,
		refetch: refetchAnalytics,
	} = useQuery<AnalyticsData>({
		queryKey: ['analytics'],
		queryFn: () => ApiService.getAnalytics(),
	});

	const { data: queue = [], refetch: refetchQueue } = useQuery<QueueItem[]>({
		queryKey: ['queue'],
		queryFn: () => ApiService.getQueue(),
	});

	const {
		data: notifications = [],
		isLoading: isNotificationsLoading,
		refetch: refetchNotifications,
	} = useQuery<NotificationItem[]>({
		queryKey: ['notifications'],
		queryFn: () => ApiService.getNotifications(),
		refetchInterval: 20000,
	});

	const unreadCount = notifications.filter((n) => !n.read).length;

	const isRefreshing = isAnalyticsRefetching;

	const handleRefresh = async () => {
		await Promise.all([refetchAnalytics(), refetchQueue(), refetchNotifications()]);
	};

	const handleMarkAllRead = async () => {
		try {
			await ApiService.markNotificationsRead();
			queryClient.invalidateQueries({ queryKey: ['notifications'] });
		} catch {}
	};

	const handleSelectNotification = async (item: NotificationItem) => {
		if (!item.read) {
			ApiService.markNotificationsRead({ id: item.id, created_at: item.created_at })
				.then(() => queryClient.invalidateQueries({ queryKey: ['notifications'] }))
				.catch(() => {});
		}
		setNotificationsVisible(false);
		const st = (item.event_type || item.status || '').toUpperCase();
		if (st.includes('CREDENTIAL') || st.includes('TOKEN') || st === 'DRAFT_CREATED') {
			router.push('/(tabs)/settings');
		} else if (st === 'AWAITING_APPROVAL' || st === 'DRAFTED' || st === 'DRAFT_EDITED') {
			router.push('/(tabs)/queue');
		} else if (item.post_id) {
			router.push('/(tabs)/history');
		}
	};

  const pendingQueue = queue.filter((item: QueueItem) => {
    const st = item.status.toLowerCase();
    return st === 'pending' || st === 'awaiting_approval' || st === 'drafted';
  });

	return (
		<SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
			<ScrollView
				contentContainerStyle={styles.scrollContent}
				showsVerticalScrollIndicator={false}
				refreshControl={
					<RefreshControl
						refreshing={isRefreshing}
						onRefresh={handleRefresh}
						tintColor='#3B82F6'
						colors={['#3B82F6']}
					/>
				}
			>
				{/* Header */}
				<View style={styles.header}>
					<View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
						<BrandLogo size='md' />
						<View style={{ flex: 1 }}>
							<Text style={styles.greeting} numberOfLines={1}>
								{t('dashboard.greeting', {
									name: t('dashboard.defaultName', 'Creator'),
								})}
							</Text>
							<Text style={styles.subtitle} numberOfLines={1}>
								{t('dashboard.subtitle')}
							</Text>
						</View>
					</View>
					<View style={styles.headerRight}>
						<TouchableOpacity
							style={styles.bellButton}
							onPress={() => setNotificationsVisible(true)}
							activeOpacity={0.75}
						>
							<Bell size={18} color='#E5E7EB' />
							{unreadCount > 0 && (
								<View style={styles.bellBadgeCount}>
									<Text style={styles.bellBadgeText}>
										{unreadCount > 9 ? '9+' : String(unreadCount)}
									</Text>
								</View>
							)}
						</TouchableOpacity>
						<TouchableOpacity
							style={styles.aiBadge}
							onPress={() => router.push('/(tabs)/compose')}
							activeOpacity={0.8}
						>
							<Sparkles size={14} color='#60A5FA' />
							<Text style={styles.aiBadgeText} numberOfLines={1}>
								{t('dashboard.aiStudio')}
							</Text>
						</TouchableOpacity>
					</View>
				</View>

				{/* Metrics Grid */}
				<Text style={styles.sectionTitle}>{t('dashboard.overview')}</Text>
				<View style={styles.metricsGrid}>
					<MetricCard
						style={styles.metricItem}
						title={t('dashboard.totalPublished')}
						value={analytics?.totalPublished ?? analytics?.published_count ?? 0}
						icon={Send}
						accentColor='#3B82F6'
					/>
					<MetricCard
						style={styles.metricItem}
						title={t('dashboard.scheduledPosts')}
						value={analytics?.totalQueued ?? analytics?.awaiting_approval_count ?? 0}
						icon={Clock}
						accentColor='#F59E0B'
					/>
					<MetricCard
						style={styles.metricItem}
						title={t('dashboard.successRate')}
						value={`${analytics?.successRate ?? 100}%`}
						icon={CheckCircle}
						accentColor='#10B981'
					/>
					<MetricCard
						style={styles.metricItem}
						title={t('dashboard.localAi', 'Local AI')}
						value={
							installedModels.length > 0
								? appSettings.active_tier.toUpperCase()
								: t('dashboard.offline', 'Template')
						}
						icon={TrendingUp}
						accentColor='#8B5CF6'
						onPress={() => router.push('/models' as never)}
					/>
				</View>

				<TouchableOpacity
					onPress={() => void handleRunTopicPipeline()}
					disabled={runningPipeline}
					activeOpacity={0.85}
					style={{
						backgroundColor: '#1E293B',
						borderColor: '#334155',
						borderWidth: 1,
						borderRadius: 12,
						paddingVertical: 12,
						paddingHorizontal: 16,
						marginTop: 12,
						marginBottom: 8,
						flexDirection: 'row',
						alignItems: 'center',
						justifyContent: 'space-between',
					}}
				>
					<Text style={{ color: '#F9FAFB', fontSize: 13, fontWeight: '700' }}>
						{runningPipeline
							? t('dashboard.runningPipeline', 'Generating topic draft locally...')
							: t('dashboard.runPipeline', 'Run Topic Pipeline Now')}
					</Text>
					<ArrowRight size={16} color='#60A5FA' />
				</TouchableOpacity>

				{/* Platform Breakdown */}
				<View style={styles.sectionHeader}>
					<Text style={[styles.sectionTitle, styles.sectionHeaderTitle]}>
						{t('dashboard.activeChannels')}
					</Text>
					<TouchableOpacity
						onPress={() => router.push('/(tabs)/settings')}
						hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
					>
						<Text style={styles.seeAllText}>{t('dashboard.viewAll')}</Text>
					</TouchableOpacity>
				</View>

				<View style={styles.platformGrid}>
					{SUPPORTED_PLATFORMS.map((platform) => {
						const count =
							analytics?.platformBreakdown?.[platform] ??
							analytics?.platform_breakdown?.[platform] ??
							0;
						return (
							<View key={platform} style={styles.platformCard}>
								<PlatformBadge platform={platform} size='md' />
								<Text style={styles.platformCount}>{t('dashboard.postsCount', { count })}</Text>
							</View>
						);
					})}
				</View>

				{/* Pending Queue Teaser */}
				<View style={styles.sectionHeader}>
					<Text style={[styles.sectionTitle, styles.sectionHeaderTitle]}>
						{t('dashboard.upNext')}
					</Text>
					{pendingQueue.length > 0 && (
						<TouchableOpacity style={styles.seeAllRow} onPress={() => router.push('/(tabs)/queue')}>
							<Text style={styles.seeAllText}>
								{t('dashboard.viewAll')} ({pendingQueue.length})
							</Text>
							<ArrowRight size={14} color='#3B82F6' />
						</TouchableOpacity>
					)}
				</View>

				{pendingQueue.length === 0 ? (
					<View style={styles.emptyQueueCard}>
						<CheckCircle size={28} color='#10B981' />
						<Text style={styles.emptyQueueTitle}>{t('dashboard.emptyQueueTitle')}</Text>
						<Text style={styles.emptyQueueText}>{t('dashboard.emptyQueueSubtitle')}</Text>
					</View>
				) : (
					<View style={styles.queueList}>
						{pendingQueue.slice(0, 2).map((item: QueueItem) => {
							const platform: SocialPlatform = getPostPlatforms(item)[0] ?? 'linkedin';
							const dateStr = item.scheduledFor || item.created_at;
							const parsed = dateStr ? new Date(dateStr) : null;
							const formattedDate =
								parsed && !Number.isNaN(parsed.getTime())
									? parsed.toLocaleDateString()
									: '';

							return (
								<TouchableOpacity
									key={item.id || item.post_id}
									style={styles.pendingCard}
									onPress={() => router.push('/(tabs)/queue')}
									activeOpacity={0.7}
								>
									<View style={styles.pendingHeader}>
										<PlatformBadge platform={platform} size='sm' />
										<Text style={styles.pendingTime}>
											{formattedDate ? `${t('dashboard.scheduleLabel')} ${formattedDate}` : ''}
										</Text>
									</View>
									<Text style={styles.pendingContent} numberOfLines={2}>
										{item.content || item.post_text}
									</Text>
								</TouchableOpacity>
							);
						})}
					</View>
				)}

				{/* Quick Action CTA */}
				<TouchableOpacity
					style={styles.ctaBanner}
					onPress={() => router.push('/(tabs)/compose')}
					activeOpacity={0.8}
				>
					<View style={styles.ctaIconWrapper}>
						<Sparkles size={24} color='#FFFFFF' />
					</View>
					<View style={styles.ctaTextWrapper}>
						<Text style={styles.ctaTitle}>{t('dashboard.composeWithAi', 'Compose with AI')}</Text>
						<Text style={styles.ctaSubtitle}>
							{t(
								'dashboard.composeWithAiDesc',
								'Generate viral posts optimized for all platforms in seconds.'
							)}
						</Text>
					</View>
					<ArrowRight size={20} color='#93C5FD' />
				</TouchableOpacity>
			</ScrollView>

			<NotificationsModal
				visible={notificationsVisible}
				notifications={notifications}
				isLoading={isNotificationsLoading}
				onClose={() => setNotificationsVisible(false)}
				onMarkAllRead={handleMarkAllRead}
				onSelectNotification={handleSelectNotification}
			/>
		</SafeAreaView>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
		backgroundColor: '#0B0F19',
	},
	scrollContent: {
		paddingHorizontal: 20,
		paddingBottom: 40,
	},
	header: {
		flexDirection: 'row',
		justifyContent: 'space-between',
		alignItems: 'center',
		marginVertical: 18,
		gap: 10,
	},
	headerRight: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 10,
		flexShrink: 0,
	},
	bellButton: {
		width: 38,
		height: 38,
		borderRadius: 12,
		backgroundColor: '#111827',
		borderWidth: 1,
		borderColor: '#1F2937',
		alignItems: 'center',
		justifyContent: 'center',
		position: 'relative',
	},
	bellBadgeCount: {
		position: 'absolute',
		top: -4,
		right: -4,
		minWidth: 17,
		height: 17,
		borderRadius: 9,
		backgroundColor: '#EF4444',
		alignItems: 'center',
		justifyContent: 'center',
		paddingHorizontal: 4,
	},
	bellBadgeText: {
		color: '#FFFFFF',
		fontSize: 10,
		fontWeight: '800',
	},
	greeting: {
		fontSize: 22,
		fontWeight: '800',
		color: '#F9FAFB',
		letterSpacing: -0.4,
	},
	subtitle: {
		fontSize: 13,
		color: '#9CA3AF',
		marginTop: 3,
	},
	aiBadge: {
		flexDirection: 'row',
		alignItems: 'center',
		backgroundColor: 'rgba(59, 130, 246, 0.12)',
		borderWidth: 1,
		borderColor: 'rgba(59, 130, 246, 0.3)',
		borderRadius: 20,
		paddingHorizontal: 12,
		paddingVertical: 6,
		gap: 6,
	},
	aiBadgeText: {
		color: '#60A5FA',
		fontSize: 12,
		fontWeight: '700',
	},
	sectionTitle: {
		fontSize: 15,
		fontWeight: '700',
		color: '#F9FAFB',
		marginBottom: 12,
	},
	sectionHeaderTitle: {
		marginBottom: 0,
		flex: 1,
	},
	metricsGrid: {
		flexDirection: 'row',
		flexWrap: 'wrap',
		justifyContent: 'space-between',
		rowGap: 12,
		marginBottom: 24,
	},
	metricItem: {
		width: '48%',
	},
	sectionHeader: {
		flexDirection: 'row',
		justifyContent: 'space-between',
		alignItems: 'center',
		gap: 12,
		marginTop: 12,
		marginBottom: 12,
	},
	seeAllText: {
		color: '#3B82F6',
		fontSize: 13,
		fontWeight: '600',
	},
	seeAllRow: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 4,
	},
	platformGrid: {
		flexDirection: 'row',
		flexWrap: 'wrap',
		gap: 10,
		marginBottom: 24,
	},
	platformCard: {
		backgroundColor: '#111827',
		borderWidth: 1,
		borderColor: '#1F2937',
		borderRadius: 14,
		padding: 10,
		minWidth: '30%',
		flexGrow: 1,
		alignItems: 'center',
		gap: 8,
	},
	platformCount: {
		color: '#9CA3AF',
		fontSize: 11,
		fontWeight: '600',
	},
	emptyQueueCard: {
		backgroundColor: '#111827',
		borderWidth: 1,
		borderColor: '#1F2937',
		borderRadius: 16,
		padding: 24,
		alignItems: 'center',
		gap: 8,
		marginBottom: 24,
	},
	emptyQueueTitle: {
		color: '#F9FAFB',
		fontSize: 15,
		fontWeight: '700',
		marginTop: 4,
	},
	emptyQueueText: {
		color: '#6B7280',
		fontSize: 13,
		textAlign: 'center',
	},
	queueList: {
		gap: 10,
		marginBottom: 24,
	},
	pendingCard: {
		backgroundColor: '#111827',
		borderWidth: 1,
		borderColor: '#1F2937',
		borderRadius: 14,
		padding: 14,
		gap: 8,
	},
	pendingHeader: {
		flexDirection: 'row',
		justifyContent: 'space-between',
		alignItems: 'center',
	},
	pendingTime: {
		color: '#6B7280',
		fontSize: 11,
	},
	pendingContent: {
		color: '#D1D5DB',
		fontSize: 13,
		lineHeight: 18,
	},
	ctaBanner: {
		flexDirection: 'row',
		alignItems: 'center',
		backgroundColor: '#1D4ED8',
		borderRadius: 16,
		padding: 16,
		gap: 14,
	},
	ctaIconWrapper: {
		width: 44,
		height: 44,
		borderRadius: 12,
		backgroundColor: 'rgba(255, 255, 255, 0.15)',
		alignItems: 'center',
		justifyContent: 'center',
	},
	ctaTextWrapper: {
		flex: 1,
	},
	ctaTitle: {
		color: '#FFFFFF',
		fontSize: 15,
		fontWeight: '700',
	},
	ctaSubtitle: {
		color: '#BFDBFE',
		fontSize: 12,
		marginTop: 2,
		lineHeight: 16,
	},
});
