import { EmptyState } from '@/components/EmptyState';
import { PlatformBadge } from '@/components/PlatformBadge';
import { PostCard } from '@/components/PostCard';
import { SUPPORTED_PLATFORMS, getPlatformLabel, getPostPlatforms } from '@/constants/platforms';
import { ApiService } from '@/services/api.service';
import { triggerLocalNotification } from '@/services/notification.service';
import type { PostItem, SocialPlatform } from '@/types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import * as Haptics from 'expo-haptics';
import { History, Search, X } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
	Alert,
	Linking,
	RefreshControl,
	ScrollView,
	StyleSheet,
	Text,
	TextInput,
	TouchableOpacity,
	View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const FILTER_PLATFORMS: ('all' | SocialPlatform)[] = ['all', ...SUPPORTED_PLATFORMS];

export default function HistoryScreen() {
	const { t } = useTranslation();
	const queryClient = useQueryClient();
  const [selectedPlatform, setSelectedPlatform] = useState<'all' | SocialPlatform>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'failed'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [extraPosts, setExtraPosts] = useState<PostItem[]>([]);
  const [nextLastKey, setNextLastKey] = useState<string | undefined>(undefined);
  const [loadingMore, setLoadingMore] = useState(false);

  const {
    data: firstPage,
    isRefetching,
    refetch,
  } = useQuery<{ items: PostItem[]; lastKey?: string }>({
    queryKey: ['history'],
    queryFn: () => ApiService.getPostsPage(20),
  });

  useEffect(() => {
    if (!firstPage) return;
    setExtraPosts([]);
    setNextLastKey(firstPage.lastKey);
  }, [firstPage]);

  const posts = useMemo(() => {
    const base = firstPage?.items ?? [];
    return [...base, ...extraPosts];
  }, [firstPage, extraPosts]);

  const handleLoadMore = async () => {
    if (!nextLastKey || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await ApiService.getPostsPage(20, nextLastKey);
      setExtraPosts((prev) => [...prev, ...page.items]);
      setNextLastKey(page.lastKey);
    } catch (err) {
      Alert.alert(t('common.error', 'Error'), err instanceof Error ? err.message : 'Unable to load more posts.');
    } finally {
      setLoadingMore(false);
    }
  };

	const platformCounts = useMemo(() => {
		const counts: Record<string, number> = { all: posts.length };
		for (const p of SUPPORTED_PLATFORMS) {
			counts[p] = posts.filter((post) => getPostPlatforms(post).includes(p)).length;
		}
		return counts;
	}, [posts]);

	const handleSelectPlatform = (platformId: 'all' | SocialPlatform) => {
		Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
		setSelectedPlatform(platformId);
	};

	const handleOpenLink = (url?: string) => {
		if (!url) {
			Alert.alert(
				t('history.noLinkTitle', 'No Link'),
				t('history.noLinkDesc', 'This post does not have a live public URL yet.')
			);
			return;
		}
		Linking.openURL(url).catch(() => {
			Alert.alert(t('common.error', 'Error'), t('history.openLinkError', 'Unable to open post link.'));
		});
	};

	const handleRetry = async (postId: string) => {
		try {
			await ApiService.retryPost(postId);
			queryClient.invalidateQueries({ queryKey: ['notifications'] });
			queryClient.invalidateQueries({ queryKey: ['analytics'] });
			triggerLocalNotification(
				'Retry Initiated',
				`Retrying publication for post ${postId.slice(0, 8)}.`,
				{ id: `${postId}_RETRY_${Date.now()}`, event_type: 'APPROVED', post_id: postId }
			);
			Alert.alert(
				t('history.retrySuccessTitle', 'Retry Initiated'),
				t('history.retrySuccessDesc', 'Retrying publication for uncompleted channels.')
			);
			refetch();
		} catch (err: any) {
			Alert.alert(
				t('common.error', 'Error'),
				err?.message || t('history.retryError', 'Failed to retry post.')
			);
		}
	};

	const filteredPosts = posts.filter((post: PostItem) => {
		const postPlatforms = getPostPlatforms(post);
		const matchesPlatform = selectedPlatform === 'all' || postPlatforms.includes(selectedPlatform);
		const st = (post.status || '').toUpperCase();
		const matchesStatus =
			statusFilter === 'all' ||
			(statusFilter === 'published' && (st === 'PUBLISHED' || st === 'PARTIALLY_PUBLISHED' || st === 'DRAFT_CREATED')) ||
			(statusFilter === 'failed' && st === 'FAILED');
		const postContent = post.content || post.post_text || '';
		const matchesSearch =
			!searchQuery.trim() || postContent.toLowerCase().includes(searchQuery.toLowerCase());
		return matchesPlatform && matchesStatus && matchesSearch;
	});

	return (
		<SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
			{/* Header */}
			<View style={styles.header}>
				<Text style={styles.title}>{t('history.title')}</Text>
				<Text style={styles.subtitle}>{t('history.subtitle')}</Text>
			</View>

			{/* Search Bar */}
			<View style={styles.searchContainer}>
				<Search size={18} color='#6B7280' style={styles.searchIcon} />
				<TextInput
					style={styles.searchInput}
					placeholder={t('history.searchPlaceholder')}
					placeholderTextColor='#6B7280'
					value={searchQuery}
					onChangeText={setSearchQuery}
					clearButtonMode='while-editing'
				/>
				{searchQuery.length > 0 && (
					<TouchableOpacity
						onPress={() => setSearchQuery('')}
						hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
					>
						<X size={16} color='#9CA3AF' />
					</TouchableOpacity>
				)}
			</View>

			{/* Platform Filter Chips */}
			<View style={styles.filterContainer}>
				<ScrollView
					horizontal
					showsHorizontalScrollIndicator={false}
					style={styles.filterScrollView}
					contentContainerStyle={styles.filterScroll}
				>
					{FILTER_PLATFORMS.map((platformId) => {
						const isActive = selectedPlatform === platformId;
						const label =
							platformId === 'all' ? t('history.filterAll', 'All') : getPlatformLabel(platformId);
						const count = platformCounts[platformId] ?? 0;

						return (
							<TouchableOpacity
								key={platformId}
								style={[styles.filterChip, isActive && styles.filterChipActive]}
								onPress={() => handleSelectPlatform(platformId)}
								activeOpacity={0.7}
							>
								{platformId !== 'all' && <PlatformBadge platform={platformId} size='sm' />}
								{platformId === 'all' && (
									<Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
										{label}
									</Text>
								)}
								<View style={[styles.countBadge, isActive && styles.countBadgeActive]}>
									<Text style={[styles.countBadgeText, isActive && styles.countBadgeTextActive]}>
										{count}
									</Text>
								</View>
							</TouchableOpacity>
						);
					})}
				</ScrollView>
			</View>

			{/* Status Filter Chips */}
			<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 20, marginBottom: 12 }}>
				{(['all', 'published', 'failed'] as const).map((st) => {
					const active = statusFilter === st;
					const label =
						st === 'all'
							? t('history.filterAll', 'All')
							: st === 'published'
							? t('history.filterPublished', 'Published')
							: t('history.filterFailed', 'Failed');
					return (
						<TouchableOpacity
							key={st}
							onPress={() => setStatusFilter(st)}
							style={[styles.filterChip, active && styles.filterChipActive]}
						>
							<Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
								{label}
							</Text>
						</TouchableOpacity>
					);
				})}
			</View>

			{/* Posts List */}
			<ScrollView
				style={styles.listScrollView}
				contentContainerStyle={styles.scrollContent}
				showsVerticalScrollIndicator={false}
				keyboardDismissMode='on-drag'
				keyboardShouldPersistTaps='handled'
				refreshControl={
					<RefreshControl
						refreshing={isRefetching}
						onRefresh={() => void refetch()}
						tintColor='#3B82F6'
						colors={['#3B82F6']}
					/>
				}
			>
				{filteredPosts.length === 0 ? (
					<EmptyState
						icon={History}
						title={t('history.emptyTitle')}
						description={t('history.emptySubtitle')}
					/>
				) : (
					<View style={styles.list}>
						{filteredPosts.map((post: PostItem) => (
							<PostCard
								key={post.id || post.post_id}
								item={post}
								mode='history'
								onOpenLink={handleOpenLink}
								onRetry={handleRetry}
							/>
						))}
						{nextLastKey && (
							<TouchableOpacity
								style={{
									backgroundColor: '#111827',
									borderWidth: 1,
									borderColor: '#374151',
									borderRadius: 12,
									paddingVertical: 12,
									alignItems: 'center',
									marginTop: 4,
								}}
								onPress={() => void handleLoadMore()}
								disabled={loadingMore}
							>
								<Text style={{ color: '#E5E7EB', fontSize: 13, fontWeight: '600' }}>
									{loadingMore ? t('history.loadingMore', 'Loading...') : t('history.loadMore', 'Load More')}
								</Text>
							</TouchableOpacity>
						)}
					</View>
				)}
			</ScrollView>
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
	searchContainer: {
		flexDirection: 'row',
		alignItems: 'center',
		backgroundColor: '#111827',
		borderWidth: 1,
		borderColor: '#1F2937',
		borderRadius: 14,
		marginHorizontal: 20,
		marginBottom: 12,
		paddingHorizontal: 14,
	},
	searchIcon: {
		marginRight: 10,
	},
	searchInput: {
		flex: 1,
		color: '#F9FAFB',
		fontSize: 14,
		paddingVertical: 12,
	},
	filterContainer: {
		marginBottom: 12,
	},
	filterScrollView: {
		flexGrow: 0,
		flexShrink: 0,
	},
	filterScroll: {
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
	listScrollView: {
		flex: 1,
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
