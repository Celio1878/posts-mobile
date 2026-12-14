import { isChannelConfigured } from '@/components/ChannelConfigModal';
import { PlatformBadge } from '@/components/PlatformBadge';
import { SUPPORTED_PLATFORMS } from '@/constants/platforms';
import { BUILTIN_TOPIC_KEYS } from '@/pipeline/topics';
import type { ScheduleConfig, SocialPlatform, UserSettings } from '@/types';
import { AlertCircle, CheckCircle2, Clock, Save, Share2 } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';

export interface ScheduleConfigCardProps {
	scheduleDraft: ScheduleConfig | null;
	hasScheduleChanges: boolean;
	isSaving: boolean;
	isFetchingSchedule: boolean;
	scheduleError?: Error | null;
	mutationError?: Error | null;
	settings?: UserSettings | null;
	notifications: {
		queueAlerts: boolean;
		publishSuccess: boolean;
		weeklyReport: boolean;
	};
	onToggleAutoPublish: (value: boolean) => void;
	onToggleSchedulePlatform: (platform: SocialPlatform) => void;
	onToggleScheduleTime: (timeSlot: string) => void;
	onToggleScheduleTopic?: (topic: string) => void;
	onChangeTimezone?: (tz: string) => void;
	onSaveSchedule: () => void;
	onDiscardSchedule: () => void;
	onToggleNotification: (type: 'queueAlerts' | 'publishSuccess' | 'weeklyReport', value: boolean) => void;
	onRetrySchedule?: () => void;
}

export function parseCronTimes(cron?: string): string[] {
	if (!cron) return ['10:00'];
	const parts = cron.trim().split(/\s+/);
	const minute = (parts[0] ?? '0').padStart(2, '0');
	const hoursPart = parts[1];
	if (!hoursPart) return ['10:00'];
	return hoursPart
		.split(',')
		.map((h) => `${h.padStart(2, '0')}:${minute}`)
		.sort();
}

export function ScheduleConfigCard({
	scheduleDraft,
	hasScheduleChanges,
	isSaving,
	isFetchingSchedule,
	scheduleError,
	mutationError,
	settings,
	notifications,
	onToggleAutoPublish,
	onToggleSchedulePlatform,
	onToggleScheduleTime,
	onToggleScheduleTopic,
	onChangeTimezone,
	onSaveSchedule,
	onDiscardSchedule,
	onToggleNotification,
	onRetrySchedule,
}: ScheduleConfigCardProps) {
	const { t } = useTranslation();

	const currentScheduleTimes =
		scheduleDraft?.times && scheduleDraft.times.length > 0
			? scheduleDraft.times
			: parseCronTimes(scheduleDraft?.cron);

	const availableTimeSlots = Array.from(
		new Set(['09:00', '12:00', '15:00', '18:00', '21:00', ...currentScheduleTimes])
	).sort();

	return (
		<View style={styles.container}>
			<Text style={styles.sectionHeader}>{t('settings.automation')}</Text>
			<View style={styles.card}>
				{/* Toggle scheduled generation */}
				<View style={[styles.settingRow, styles.rowBorder]}>
					<View style={styles.rowLeft}>
						<Clock size={18} color='#9CA3AF' />
						<View style={{ flex: 1 }}>
							<Text style={styles.rowLabel}>Scheduled generation</Text>
							<Text style={styles.rowDescription}>
								{scheduleDraft
									? `${scheduleDraft.cron} (${scheduleDraft.timezone}) · ${
											scheduleDraft.active_topics?.length || 0
										} topics · ${scheduleDraft.platforms?.join(', ') || 'no platforms'}`
									: 'Schedule unavailable until loaded'}
							</Text>
						</View>
					</View>
					<Switch
						value={
							!scheduleError &&
							!mutationError &&
							!isFetchingSchedule &&
							(scheduleDraft?.enabled ?? false)
						}
						onValueChange={onToggleAutoPublish}
						disabled={
							!scheduleDraft || isFetchingSchedule || isSaving || !!scheduleError || !!mutationError
						}
						trackColor={{ false: '#374151', true: '#3B82F6' }}
						thumbColor='#FFFFFF'
					/>
				</View>

				{/* Target Channels for Schedule */}
				{scheduleDraft && (
					<View style={[styles.settingRow, styles.rowBorder, styles.columnRow]}>
						<View style={styles.rowHeader}>
							<View style={styles.rowLeftMini}>
								<Share2 size={16} color='#9CA3AF' />
								<Text style={styles.rowLabel}>
									Target Channels ({scheduleDraft.platforms?.length || 0})
								</Text>
							</View>
							<Text style={styles.rowDescription}>Channels to publish</Text>
						</View>
						<View style={styles.chipContainer}>
							{SUPPORTED_PLATFORMS.map((platform) => {
								const isSelected = (scheduleDraft.platforms || []).includes(platform);
								const isChannelReady = isChannelConfigured(platform, settings);
								return (
									<TouchableOpacity
										key={platform}
										onPress={() => onToggleSchedulePlatform(platform)}
										disabled={isSaving}
										style={[
											styles.chip,
											isSelected ? styles.chipSelected : styles.chipUnselected,
											!isChannelReady && !isSelected && styles.chipDisabled,
										]}
									>
										<PlatformBadge platform={platform} size='sm' />
									</TouchableOpacity>
								);
							})}
						</View>
					</View>
				)}

				{/* Daily Schedule Times */}
				{scheduleDraft && (
					<View style={[styles.settingRow, styles.rowBorder, styles.columnRow]}>
						<View style={styles.rowHeader}>
							<View style={styles.rowLeftMini}>
								<Clock size={16} color='#9CA3AF' />
								<Text style={styles.rowLabel}>
									Daily dispatch times ({currentScheduleTimes.length}/3)
								</Text>
							</View>
							<Text style={styles.rowDescription}>1-3 per day</Text>
						</View>
						<View style={styles.chipContainer}>
							{availableTimeSlots.map((timeSlot) => {
								const isSelected = currentScheduleTimes.includes(timeSlot);
								return (
									<TouchableOpacity
										key={timeSlot}
										onPress={() => onToggleScheduleTime(timeSlot)}
										disabled={isSaving}
										style={[
											styles.timeChip,
											isSelected ? styles.chipSelected : styles.chipUnselected,
											isSaving && { opacity: 0.7 },
										]}
									>
										<Text
											style={[
												styles.timeChipText,
												isSelected ? styles.chipTextSelected : styles.chipTextUnselected,
											]}
										>
											{isSelected ? `✓ ${timeSlot}` : timeSlot}
										</Text>
									</TouchableOpacity>
								);
							})}
						</View>
					</View>
				)}

				{/* Active Topics & Timezone */}
				{scheduleDraft && onToggleScheduleTopic && (
					<View style={[styles.settingRow, styles.rowBorder, styles.columnRow]}>
						<View style={styles.rowHeader}>
							<Text style={styles.rowLabel}>
								{t('settings.activeTopics', 'Active Topics')} ({scheduleDraft.active_topics?.length || 0})
							</Text>
						</View>
						<View style={styles.chipContainer}>
							{BUILTIN_TOPIC_KEYS.map((topic) => {
								const isSelected = (scheduleDraft.active_topics || []).includes(topic);
								return (
									<TouchableOpacity
										key={topic}
										onPress={() => onToggleScheduleTopic(topic)}
										disabled={isSaving}
										style={[styles.timeChip, isSelected ? styles.chipSelected : styles.chipUnselected]}
									>
										<Text
											style={[
												styles.timeChipText,
												isSelected ? styles.chipTextSelected : styles.chipTextUnselected,
											]}
										>
											{topic.replace(/_/g, ' ')}
										</Text>
									</TouchableOpacity>
								);
							})}
						</View>
					</View>
				)}

				{scheduleDraft && onChangeTimezone && (
					<View style={[styles.settingRow, styles.rowBorder, styles.columnRow]}>
						<View style={styles.rowHeader}>
							<Text style={styles.rowLabel}>{t('settings.timezone', 'Timezone')}</Text>
						</View>
						<View style={styles.chipContainer}>
							{['America/Sao_Paulo', 'UTC', 'America/New_York', 'Europe/London'].map((tz) => {
								const isSelected = scheduleDraft.timezone === tz;
								return (
									<TouchableOpacity
										key={tz}
										onPress={() => onChangeTimezone(tz)}
										disabled={isSaving}
										style={[styles.timeChip, isSelected ? styles.chipSelected : styles.chipUnselected]}
									>
										<Text
											style={[
												styles.timeChipText,
												isSelected ? styles.chipTextSelected : styles.chipTextUnselected,
											]}
										>
											{tz}
										</Text>
									</TouchableOpacity>
								);
							})}
						</View>
					</View>
				)}

				{/* Schedule Action Row (Save & Discard) */}
				{scheduleDraft && (
					<View
						style={[
							styles.settingRow,
							styles.rowBorder,
							styles.actionRow,
							{
								backgroundColor: hasScheduleChanges ? 'rgba(245, 158, 11, 0.05)' : 'transparent',
							},
						]}
					>
						<View style={styles.actionHeader}>
							<View style={styles.actionStatus}>
								{hasScheduleChanges ? (
									<AlertCircle size={14} color='#F59E0B' />
								) : (
									<CheckCircle2 size={14} color='#10B981' />
								)}
								<Text
									style={[
										styles.actionStatusText,
										{ color: hasScheduleChanges ? '#F59E0B' : '#10B981' },
									]}
								>
									{hasScheduleChanges
										? t('settings.scheduleUnsaved', 'Unsaved schedule modifications')
										: t('settings.scheduleSynced', 'Schedule saved locally')}
								</Text>
							</View>
							{hasScheduleChanges && (
								<TouchableOpacity onPress={onDiscardSchedule} disabled={isSaving} activeOpacity={0.7}>
									<Text style={styles.discardButtonText}>
										{t('settings.discardSchedule', 'Discard')}
									</Text>
								</TouchableOpacity>
							)}
						</View>

						<TouchableOpacity
							onPress={onSaveSchedule}
							disabled={!hasScheduleChanges || isSaving}
							activeOpacity={0.8}
							style={[
								styles.saveButton,
								{
									backgroundColor: hasScheduleChanges ? '#2563EB' : '#1F2937',
									borderColor: hasScheduleChanges ? '#3B82F6' : '#374151',
									opacity: isSaving ? 0.7 : 1,
								},
							]}
						>
							{isSaving ? (
								<ActivityIndicator size='small' color='#FFFFFF' />
							) : (
								<Save size={16} color={hasScheduleChanges ? '#FFFFFF' : '#6B7280'} />
							)}
							<Text
								style={[styles.saveButtonText, { color: hasScheduleChanges ? '#FFFFFF' : '#6B7280' }]}
							>
								{isSaving
									? t('common.saving', 'Saving...')
									: t('settings.saveSchedule', 'Save Schedule')}
							</Text>
						</TouchableOpacity>
					</View>
				)}

				{/* Error / Retry row */}
				{(scheduleError || mutationError) && (
					<TouchableOpacity style={styles.settingRow} onPress={onRetrySchedule} activeOpacity={0.7}>
						<Text style={styles.errorText}>
							{scheduleError?.message || mutationError?.message} · Tap to retry
						</Text>
					</TouchableOpacity>
				)}

				{/* Push Notification Toggle */}
				<View style={styles.settingRow}>
					<View style={styles.rowLeft}>
						<Share2 size={18} color='#9CA3AF' />
						<View style={{ flex: 1 }}>
							<Text style={styles.rowLabel} numberOfLines={2}>
								{t('settings.pushNotifications')}
							</Text>
						</View>
					</View>
					<Switch
						value={notifications.queueAlerts}
						onValueChange={(val) => onToggleNotification('queueAlerts', val)}
						trackColor={{ false: '#374151', true: '#3B82F6' }}
						thumbColor='#FFFFFF'
					/>
				</View>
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
		gap: 12,
		flex: 1,
	},
	rowLeftMini: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 8,
	},
	rowHeader: {
		flexDirection: 'row',
		flexWrap: 'wrap',
		alignItems: 'center',
		justifyContent: 'space-between',
		gap: 6,
		width: '100%',
	},
	rowLabel: {
		fontSize: 15,
		fontWeight: '500',
		color: '#F9FAFB',
	},
	rowDescription: {
		fontSize: 12,
		color: '#9CA3AF',
		marginTop: 2,
	},
	columnRow: {
		flexDirection: 'column',
		alignItems: 'flex-start',
		gap: 10,
	},
	chipContainer: {
		flexDirection: 'row',
		flexWrap: 'wrap',
		gap: 8,
		width: '100%',
	},
	chip: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 6,
		paddingHorizontal: 10,
		paddingVertical: 6,
		borderRadius: 8,
		borderWidth: 1,
	},
	timeChip: {
		paddingHorizontal: 12,
		paddingVertical: 6,
		borderRadius: 8,
		borderWidth: 1,
	},
	chipSelected: {
		backgroundColor: '#1E40AF',
		borderColor: '#3B82F6',
	},
	chipUnselected: {
		backgroundColor: '#1F2937',
		borderColor: '#374151',
	},
	chipDisabled: {
		opacity: 0.6,
	},
	chipText: {
		fontSize: 12,
	},
	timeChipText: {
		fontSize: 12,
		fontFamily: 'monospace',
	},
	chipTextSelected: {
		color: '#FFFFFF',
		fontWeight: '700',
	},
	chipTextUnselected: {
		color: '#9CA3AF',
		fontWeight: '500',
	},
	actionRow: {
		flexDirection: 'column',
		alignItems: 'stretch',
		gap: 12,
		paddingVertical: 14,
	},
	actionHeader: {
		flexDirection: 'row',
		flexWrap: 'wrap',
		alignItems: 'center',
		justifyContent: 'space-between',
		gap: 8,
	},
	actionStatus: {
		flexDirection: 'row',
		alignItems: 'center',
		gap: 6,
		flex: 1,
		minWidth: 0,
	},
	actionStatusText: {
		fontSize: 12,
		fontWeight: '600',
	},
	discardButtonText: {
		fontSize: 12,
		color: '#9CA3AF',
		fontWeight: '500',
	},
	saveButton: {
		flexDirection: 'row',
		alignItems: 'center',
		justifyContent: 'center',
		gap: 8,
		paddingVertical: 10,
		borderRadius: 10,
		borderWidth: 1,
	},
	saveButtonText: {
		fontSize: 13,
		fontWeight: '700',
	},
	errorText: {
		fontSize: 12,
		color: '#EF4444',
	},
});
