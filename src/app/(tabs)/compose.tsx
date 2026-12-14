import { CoverStudioModal } from '@/components/CoverStudioModal';
import { AppKeyboardToolbar } from '@/components/keyboard';
import { PlatformBadge } from '@/components/PlatformBadge';
import { PLATFORM_CONFIG, SUPPORTED_PLATFORMS } from '@/constants/platforms';
import { usePostHub } from '@/context/PostHubContext';
import type { EditorialScorecard } from '@/engine/editorialCritic';
import type { HookVariant } from '@/engine/prompts';
import { copyCaptionAndShare } from '@/publishers/shareFallback';
import { AiService } from '@/services/ai.service';
import { ApiService } from '@/services/api.service';
import { triggerLocalNotification } from '@/services/notification.service';
import type { SocialPlatform, SubstackArticlePayload, UserSettings } from '@/types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Buffer } from 'buffer';
import { Directory, File, Paths } from 'expo-file-system';
import * as Crypto from 'expo-crypto';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { Image as ImageIcon, Send, Share2, Sparkles, Wand2, X, Zap } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

const PLATFORMS = SUPPORTED_PLATFORMS.map((id) => PLATFORM_CONFIG[id]);
const TONES = ['Professional', 'Engaging', 'Technical', 'Casual', 'Inspiring'] as const;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export default function ComposeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { hasVisionPack } = usePostHub();

  const [selectedPlatforms, setSelectedPlatforms] = useState<SocialPlatform[]>(['linkedin']);
  const [activeEditPlatform, setActiveEditPlatform] = useState<SocialPlatform>('linkedin');
  const [initializedDefaults, setInitializedDefaults] = useState(false);
  const [topicPrompt, setTopicPrompt] = useState('');
  const [headline, setHeadline] = useState('');
  const [selectedTone, setSelectedTone] = useState<string>('Professional');
  const [content, setContent] = useState('');
  const [contentByPlatform, setContentByPlatform] = useState<Partial<Record<SocialPlatform, string>>>({});
  const [substackArticle, setSubstackArticle] = useState<SubstackArticlePayload | null>(null);
  const [hookVariants, setHookVariants] = useState<HookVariant[]>([]);
  const [scorecard, setScorecard] = useState<EditorialScorecard | null>(null);
  const [analyzingVision, setAnalyzingVision] = useState(false);

  const [imageS3Key, setImageS3Key] = useState<string | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [publicImageUrl, setPublicImageUrl] = useState('');
  const [coverStudioVisible, setCoverStudioVisible] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [generatingImage, setGeneratingImage] = useState(false);

  const [isGenerating, setIsGenerating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { data: settings } = useQuery<UserSettings | null>({
    queryKey: ['settings'],
    queryFn: () => ApiService.getSettings(),
  });

  useEffect(() => {
    if (initializedDefaults || !settings?.configuredPlatforms) return;
    const connected = SUPPORTED_PLATFORMS.filter((p) => settings.configuredPlatforms?.[p]);
    if (connected.length > 0 && connected[0]) {
      setSelectedPlatforms(connected);
      setActiveEditPlatform(connected[0]);
    }
    setInitializedDefaults(true);
  }, [settings, initializedDefaults]);

  const togglePlatform = (platform: SocialPlatform) => {
    if (selectedPlatforms.includes(platform)) {
      if (selectedPlatforms.length === 1) {
        Alert.alert(t('common.error', 'Error'), t('compose.selectAtLeastOneChannel', 'Select at least one channel.'));
        return;
      }
      const next = selectedPlatforms.filter((p) => p !== platform);
      setSelectedPlatforms(next);
      setContentByPlatform((prev) => {
        const copy = { ...prev };
        delete copy[platform];
        return copy;
      });
      if (activeEditPlatform === platform && next[0]) {
        setActiveEditPlatform(next[0]);
      }
    } else {
      setSelectedPlatforms([...selectedPlatforms, platform]);
      setActiveEditPlatform(platform);
    }
  };

  const activeText = contentByPlatform[activeEditPlatform] ?? content;
  const handleActiveTextChange = (val: string) => {
    setContent(val);
    setContentByPlatform((prev) => ({ ...prev, [activeEditPlatform]: val }));
  };

  const handleAIGenerate = async () => {
    const promptToUse = topicPrompt.trim();
    if (!promptToUse) {
      Alert.alert(t('common.error', 'Error'), t('compose.aiPromptPlaceholder', 'Describe your post idea first.'));
      return;
    }

    try {
      setIsGenerating(true);
      const res = await AiService.generateOmnichannelContent(promptToUse, selectedPlatforms, undefined, selectedTone);
      const byPlatform: Partial<Record<SocialPlatform, string>> = {};
      for (const p of selectedPlatforms) {
        if (res.platforms[p]) byPlatform[p] = res.platforms[p];
      }
      const first = selectedPlatforms[0];
      setContentByPlatform(byPlatform);
      setContent((first && byPlatform[first]) || '');
      setHookVariants(res.hook_variants ?? []);
      setScorecard(res.scorecard ?? AiService.scoreDrafts(byPlatform));
      if (res.substack_article) {
        setSubstackArticle(res.substack_article);
        if (!headline.trim() && res.substack_article.title) {
          setHeadline(res.substack_article.title);
        }
      }
    } catch (err: unknown) {
      Alert.alert(t('common.error', 'Error'), err instanceof Error ? err.message : 'Failed to generate copy.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePickImage = async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: false,
        quality: 0.85,
        base64: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      if (!asset.base64) {
        Alert.alert(t('common.error', 'Error'), t('compose.imageReadError', 'Could not read image data.'));
        return;
      }
      const approxBytes = (asset.base64.length * 3) / 4;
      if (approxBytes > MAX_IMAGE_BYTES) {
        Alert.alert(t('common.error', 'Error'), t('compose.imageTooLarge', 'Image must be 5 MB or smaller.'));
        return;
      }
      setUploadingImage(true);
      const mediaDir = new Directory(Paths.document, 'posthub-media');
      if (!mediaDir.exists) mediaDir.create({ intermediates: true, idempotent: true });
      const ext = asset.mimeType === 'image/png' ? 'png' : 'jpg';
      const destFile = new File(mediaDir, `upload-${Crypto.randomUUID()}.${ext}`);
      const binary = new Uint8Array(Buffer.from(asset.base64, 'base64'));
      destFile.write(binary);
      setImageS3Key(destFile.uri);
      setImagePreviewUrl(destFile.uri);
    } catch (err: unknown) {
      Alert.alert(t('common.error', 'Error'), err instanceof Error ? err.message : 'Failed to attach image.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleGenerateCoverImage = () => {
    setCoverStudioVisible(true);
  };

  const handleAnalyzeVisionOffline = async () => {
    if (!imagePreviewUrl) return;
    if (!hasVisionPack) {
      Alert.alert(
        t('models.title', 'On-Device AI Models'),
        t('compose.installVisionFirst', 'Download the SmolVLM2 500M Vision pack (~545 MB) in Local AI Models first.'),
        [
          { text: t('common.cancel', 'Cancel'), style: 'cancel' },
          { text: t('models.title', 'Open Models'), onPress: () => router.push('/models' as never) },
        ]
      );
      return;
    }
    try {
      setAnalyzingVision(true);
      const res = await AiService.analyzeImageOffline(imagePreviewUrl, topicPrompt || headline, selectedTone);
      if (!topicPrompt.trim()) setTopicPrompt(`${res.visual_summary}\nAlt-text: ${res.alt_text}`);
      const next: Partial<Record<SocialPlatform, string>> = { ...contentByPlatform };
      if (selectedPlatforms.includes('linkedin') && res.linkedin_draft) next.linkedin = res.linkedin_draft;
      if (selectedPlatforms.includes('twitter') && res.twitter_draft) next.twitter = res.twitter_draft;
      if (selectedPlatforms.includes('instagram') && res.instagram_caption) next.instagram = res.instagram_caption;
      setContentByPlatform(next);
      setContent(next[activeEditPlatform] ?? res.linkedin_draft ?? '');
      setScorecard(AiService.scoreDrafts(next));
    } catch (err: unknown) {
      Alert.alert(t('common.error', 'Error'), err instanceof Error ? err.message : 'Vision analysis failed.');
    } finally {
      setAnalyzingVision(false);
    }
  };

  const handleApplyHook = (hook: string) => {
    const next: Partial<Record<SocialPlatform, string>> = { ...contentByPlatform };
    for (const p of selectedPlatforms) {
      if (p === 'substack') continue;
      const curr = (next[p] ?? '').trim();
      if (!curr) continue;
      const lines = curr.split('\n');
      lines[0] = hook;
      next[p] = lines.join('\n');
    }
    setContentByPlatform(next);
    if (next[activeEditPlatform]) setContent(next[activeEditPlatform]!);
    setScorecard(AiService.scoreDrafts(next));
  };

  // Validate EACH selected platform against ITS OWN tailored copy
  const isOverLimit = selectedPlatforms.some((p) => {
    const limit = PLATFORMS.find((item) => item.id === p)?.maxChars ?? 5000;
    const textForPlatform = contentByPlatform[p] ?? activeText;
    return textForPlatform.length > limit;
  });

  const activeLimit = PLATFORMS.find((item) => item.id === activeEditPlatform)?.maxChars ?? 5000;
  const activeIsOverLimit = activeText.length > activeLimit;
  const hasAnyContent = selectedPlatforms.some((p) => Boolean((contentByPlatform[p] ?? content).trim()));

  const handleSubmit = async (publishNow = false) => {
    if (isSubmitting || isGenerating) return;

    if (selectedPlatforms.includes('instagram') && !imageS3Key && !publicImageUrl.trim()) {
      Alert.alert(
        t('common.error', 'Error'),
        t('compose.instagramNeedsImage', 'Instagram requires an image. Attach a photo, use Cover Studio, or paste a public HTTPS URL.')
      );
      return;
    }

    const prunedByPlatform: Partial<Record<SocialPlatform, string>> = {};
    for (const p of selectedPlatforms) {
      const txt = (contentByPlatform[p] ?? content).trim();
      if (txt) prunedByPlatform[p] = txt;
    }
    const firstPlatform = selectedPlatforms[0];
    const primaryContent = (firstPlatform ? prunedByPlatform[firstPlatform] : undefined) || activeText.trim();

    if (!primaryContent || isOverLimit) {
      Alert.alert(
        t('common.error', 'Error'),
        isOverLimit
          ? t('compose.overLimitError', 'One or more channels exceed their character limit.')
          : t('compose.emptyContentError', 'Enter post content before submitting.')
      );
      return;
    }

    try {
      setIsSubmitting(true);
      const result = await ApiService.createPost({
        platforms: selectedPlatforms,
        content: primaryContent,
        contentByPlatform: prunedByPlatform,
        headline: headline.trim() || undefined,
        local_image_uri: imageS3Key || undefined,
        public_image_url: publicImageUrl.trim() || undefined,
        substack_article: selectedPlatforms.includes('substack') ? substackArticle || undefined : undefined,
        publish_now: publishNow,
      });

      queryClient.invalidateQueries({ queryKey: ['queue'] });
      queryClient.invalidateQueries({ queryKey: ['history'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      queryClient.invalidateQueries({ queryKey: ['notifications'] });

      triggerLocalNotification(
        publishNow ? 'Post Dispatched' : 'Draft Created',
        publishNow
          ? 'Your post is publishing to the selected channels.'
          : 'Your draft is ready for review in the Approval Queue.',
        {
          id: `${result.postId}_${publishNow ? 'APPROVED' : 'DRAFTED'}`,
          event_type: publishNow ? 'APPROVED' : 'DRAFTED',
          post_id: result.postId,
        }
      );

      Alert.alert(
        t('common.success', 'Success'),
        publishNow
          ? t('compose.publishNowSuccess', 'Post dispatched immediately to selected networks.')
          : t('compose.draftSavedSuccess', 'Draft queued for review in the approval queue.'),
        [
          {
            text: t('tabs.queue', 'Queue'),
            onPress: () => router.push('/(tabs)/queue'),
          },
          {
            text: 'OK',
            onPress: () => {
              setContent('');
              setHeadline('');
              setTopicPrompt('');
              setContentByPlatform({});
              setSubstackArticle(null);
              setImageS3Key(null);
              setImagePreviewUrl(null);
              setPublicImageUrl('');
              setHookVariants([]);
              setScorecard(null);
            },
          },
        ]
      );
    } catch (err: unknown) {
      Alert.alert(t('common.error', 'Error'), err instanceof Error ? err.message : 'Failed to submit post.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <KeyboardAwareScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        bottomOffset={60}
      >
          <View style={styles.header}>
            <Text style={styles.title}>{t('compose.title')}</Text>
            <Text style={styles.subtitle}>{t('compose.subtitle')}</Text>
          </View>

          <Text style={styles.sectionLabel}>{t('compose.targetChannels')}</Text>
          <View style={styles.platformSelector}>
            {PLATFORMS.map((p) => {
              const isSelected = selectedPlatforms.includes(p.id);
              return (
                <TouchableOpacity
                  key={p.id}
                  style={[styles.platformChip, isSelected && styles.platformChipActive]}
                  onPress={() => togglePlatform(p.id)}
                  activeOpacity={0.7}
                >
                  <PlatformBadge platform={p.id} size="sm" />
                </TouchableOpacity>
              );
            })}
          </View>

          <View style={styles.aiCard}>
            <View style={styles.aiCardHeader}>
              <View style={styles.aiHeaderTitleRow}>
                <Sparkles size={18} color="#60A5FA" />
                <Text style={styles.aiCardTitle}>{t('compose.aiPromptLabel')}</Text>
              </View>
              <Text style={styles.aiCardBadge}>{t('compose.aiBadge', 'AI Studio')}</Text>
            </View>

            <TextInput
              style={styles.promptInput}
              placeholder={t('compose.aiPromptPlaceholder')}
              placeholderTextColor="#6B7280"
              value={topicPrompt}
              onChangeText={setTopicPrompt}
              multiline
              numberOfLines={2}
            />

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tonesRow}>
              {TONES.map((tone) => {
                const isActive = selectedTone === tone;
                return (
                  <TouchableOpacity
                    key={tone}
                    style={[styles.toneChip, isActive && styles.toneChipActive]}
                    onPress={() => setSelectedTone(tone)}
                  >
                    <Text style={[styles.toneChipText, isActive && styles.toneChipTextActive]}>
                      {t(`compose.tones.${tone.toLowerCase()}`, tone)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            <TouchableOpacity
              style={[
                styles.aiGenerateButton,
                isGenerating && styles.buttonDisabled,
              ]}
              onPress={() => void handleAIGenerate()}
              disabled={isGenerating}
              activeOpacity={0.8}
            >
              {isGenerating ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Sparkles size={16} color="#FFFFFF" />
                  <Text style={styles.aiGenerateButtonText}>{t('compose.generateWithAi')}</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Editorial Critic Scorecard & A/B Hook Variants */}
          {(scorecard || hookVariants.length > 0) && (
            <View style={styles.aiCard}>
              {scorecard && (
                <View style={styles.aiCardHeader}>
                  <Text style={styles.aiCardTitle}>
                    {t('compose.editorialScoreLabel', 'Editorial Critic Score')}
                  </Text>
                  <Text style={styles.aiCardBadge}>{scorecard.overall_score} / 100</Text>
                </View>
              )}
              {hookVariants.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tonesRow}>
                  {hookVariants.map((hv) => (
                    <TouchableOpacity
                      key={hv.style}
                      style={styles.toneChip}
                      onPress={() => handleApplyHook(hv.hook)}
                    >
                      <Text style={styles.toneChipText} numberOfLines={1}>
                        {hv.style.toUpperCase()}: {hv.hook.slice(0, 46)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
            </View>
          )}

          {/* Optional Headline (for Substack / long-form) */}
          {selectedPlatforms.includes('substack') && (
            <TextInput
              style={styles.headlineInput}
              placeholder={t('compose.headlinePlaceholder', 'Optional Substack headline...')}
              placeholderTextColor="#6B7280"
              value={headline}
              onChangeText={setHeadline}
            />
          )}

          {/* Per-Platform Tabs */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tonesRow}>
            {selectedPlatforms.map((p) => {
              const active = activeEditPlatform === p;
              return (
                <TouchableOpacity
                  key={p}
                  style={[styles.toneChip, active && styles.toneChipActive]}
                  onPress={() => setActiveEditPlatform(p)}
                >
                  <Text style={[styles.toneChipText, active && styles.toneChipTextActive]}>{p.toUpperCase()}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Content Input */}
          <View style={styles.contentCard}>
            <TextInput
              style={styles.contentInput}
              placeholder={t('compose.contentPlaceholder')}
              placeholderTextColor="#6B7280"
              value={activeText}
              onChangeText={handleActiveTextChange}
              multiline
              textAlignVertical="top"
            />

            <View style={styles.toolbar}>
              <View style={styles.mediaButtonsRow}>
                <TouchableOpacity
                  style={styles.mediaBtn}
                  onPress={() => void handlePickImage()}
                  disabled={uploadingImage || generatingImage}
                >
                  {uploadingImage ? (
                    <ActivityIndicator size="small" color="#93C5FD" />
                  ) : (
                    <>
                      <ImageIcon size={14} color="#93C5FD" />
                      <Text style={styles.mediaBtnText}>{t('compose.attachImage', 'Photo')}</Text>
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.mediaBtn}
                  onPress={handleGenerateCoverImage}
                  disabled={generatingImage || uploadingImage}
                >
                  <Wand2 size={14} color="#C4B5FD" />
                  <Text style={styles.mediaBtnText}>{t('compose.coverStudio', 'Cover Studio')}</Text>
                </TouchableOpacity>

                {imagePreviewUrl && (
                  <TouchableOpacity
                    style={styles.mediaBtn}
                    onPress={() => void handleAnalyzeVisionOffline()}
                    disabled={analyzingVision}
                  >
                    {analyzingVision ? (
                      <ActivityIndicator size="small" color="#34D399" />
                    ) : (
                      <>
                        <Sparkles size={14} color="#34D399" />
                        <Text style={styles.mediaBtnText}>{t('compose.visionBtn', 'Vision')}</Text>
                      </>
                    )}
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  style={styles.mediaBtn}
                  onPress={() =>
                    void copyCaptionAndShare({
                      text: activeText,
                      localImageUri: imagePreviewUrl || undefined,
                    })
                  }
                >
                  <Share2 size={14} color="#34D399" />
                  <Text style={styles.mediaBtnText}>{t('compose.shareFallback', 'Share')}</Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.charCounter, activeIsOverLimit && styles.charCounterOver]}>
                {activeText.length} / {activeLimit}
              </Text>
            </View>

            {selectedPlatforms.includes('instagram') && (
              <TextInput
                style={[styles.headlineInput, { marginTop: 10, marginBottom: 0 }]}
                placeholder={t('compose.publicImageUrlPlaceholder', 'Optional public HTTPS image URL for Instagram...')}
                placeholderTextColor="#6B7280"
                value={publicImageUrl}
                onChangeText={setPublicImageUrl}
                autoCapitalize="none"
              />
            )}

            {imagePreviewUrl && (
              <View style={styles.previewWrap}>
                <Image source={{ uri: imagePreviewUrl }} style={styles.previewImg} resizeMode="cover" />
                <TouchableOpacity
                  style={styles.removeImgBtn}
                  onPress={() => {
                    setImageS3Key(null);
                    setImagePreviewUrl(null);
                  }}
                >
                  <X size={14} color="#FFFFFF" />
                </TouchableOpacity>
              </View>
            )}
          </View>

          <View style={styles.actionRow}>
            <TouchableOpacity
              style={[
                styles.queueButton,
                (isSubmitting || isOverLimit || !hasAnyContent) && styles.buttonDisabled,
              ]}
              onPress={() => void handleSubmit(false)}
              disabled={isSubmitting || isOverLimit || !hasAnyContent}
              activeOpacity={0.8}
            >
              <Send size={16} color="#93C5FD" />
              <Text style={styles.queueButtonText} numberOfLines={1} adjustsFontSizeToFit>
                {t('compose.queueForReview', 'Queue for Review')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.publishNowButton,
                (isSubmitting || isOverLimit || !hasAnyContent) && styles.buttonDisabled,
              ]}
              onPress={() => void handleSubmit(true)}
              disabled={isSubmitting || isOverLimit || !hasAnyContent}
              activeOpacity={0.8}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  <Zap size={16} color="#FCD34D" />
                  <Text style={styles.publishNowButtonText} numberOfLines={1} adjustsFontSizeToFit>
                    {t('compose.publishNow', 'Publish Now')}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </KeyboardAwareScrollView>
        <AppKeyboardToolbar />
        {coverStudioVisible && (
          <CoverStudioModal
            visible={coverStudioVisible}
            initialHeadline={headline || topicPrompt}
            onClose={() => setCoverStudioVisible(false)}
            onSave={({ localUri }) => {
              setImageS3Key(localUri);
              setImagePreviewUrl(localUri);
            }}
          />
        )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0F19', overflow: 'hidden' },
  scrollContent: { paddingHorizontal: 20, paddingBottom: 40 },
  header: { paddingTop: 16, paddingBottom: 16 },
  title: { fontSize: 24, fontWeight: '800', color: '#F9FAFB', letterSpacing: -0.5 },
  subtitle: { fontSize: 13, color: '#9CA3AF', marginTop: 4 },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#9CA3AF',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 12,
  },
  platformSelector: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  platformChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 14,
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 8,
  },
  platformChipActive: { backgroundColor: 'rgba(59, 130, 246, 0.15)', borderColor: '#3B82F6' },
  aiCard: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.3)',
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
  },
  aiCardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 },
  aiHeaderTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, flexShrink: 1 },
  aiCardTitle: { color: '#F9FAFB', fontSize: 14, fontWeight: '700' },
  aiCardBadge: {
    color: '#60A5FA',
    fontSize: 11,
    fontWeight: '600',
    backgroundColor: 'rgba(59, 130, 246, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  promptInput: {
    backgroundColor: '#0B0F19',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 12,
    padding: 12,
    color: '#F9FAFB',
    fontSize: 14,
    minHeight: 58,
  },
  headlineInput: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 12,
    padding: 12,
    color: '#F9FAFB',
    fontSize: 14,
    marginBottom: 10,
  },
  tonesRow: { gap: 8, paddingVertical: 10 },
  toneChip: {
    backgroundColor: '#1F2937',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  toneChipActive: { backgroundColor: '#2563EB' },
  toneChipText: { color: '#9CA3AF', fontSize: 12, fontWeight: '600' },
  toneChipTextActive: { color: '#FFFFFF' },
  aiGenerateButton: {
    backgroundColor: '#2563EB',
    borderRadius: 12,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  aiGenerateButtonLocked: { backgroundColor: '#1F2937', borderWidth: 1, borderColor: '#374151' },
  aiGenerateButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  aiGenerateButtonLockedText: { color: '#9CA3AF', fontSize: 14, fontWeight: '600' },
  contentCard: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 16,
    padding: 14,
    marginBottom: 16,
  },
  contentInput: {
    color: '#F9FAFB',
    fontSize: 15,
    lineHeight: 22,
    minHeight: 150,
  },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: '#1F2937',
    paddingTop: 10,
    marginTop: 8,
  },
  mediaButtonsRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, flex: 1 },
  mediaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#1F2937',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  mediaBtnText: { color: '#E5E7EB', fontSize: 12, fontWeight: '600' },
  charCounter: { color: '#9CA3AF', fontSize: 12, fontWeight: '600' },
  charCounterOver: { color: '#EF4444' },
  previewWrap: { marginTop: 12, position: 'relative' },
  previewImg: { width: '100%', height: 180, borderRadius: 12 },
  removeImgBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionRow: { flexDirection: 'row', gap: 10 },
  queueButton: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: '#1E3A8A',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  queueButtonText: { color: '#93C5FD', fontSize: 14, fontWeight: '700' },
  publishNowButton: {
    flex: 1,
    minHeight: 48,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: '#059669',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  publishNowButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  buttonDisabled: { opacity: 0.5 },
});
