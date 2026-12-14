import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PLATFORM_CONFIG, getPostPlatforms } from '@/constants/platforms';
import { AiService } from '@/services/ai.service';
import type { QueueItem, SocialPlatform } from '@/types';
import { Check, Sparkles, X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';

interface EditPostModalProps {
  visible: boolean;
  item: QueueItem;
  onClose: () => void;
  onSave: (
    updates: {
      headline?: string;
      post_text: string;
      x_post_text?: string;
      facebook_post?: string;
      instagram_caption?: string;
      substack_article?: string;
    },
    scheduledFor: string
  ) => Promise<void>;
}

export function EditPostModal({ visible, item, onClose, onSave }: EditPostModalProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const platforms = getPostPlatforms(item);
  const [activeTab, setActiveTab] = useState<SocialPlatform>(platforms[0] || 'linkedin');
  const [headline, setHeadline] = useState(item.headline || '');
  const [fields, setFields] = useState<Partial<Record<SocialPlatform, string>>>({});
  const [refinePrompt, setRefinePrompt] = useState('');
  const [isRefining, setIsRefining] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const pList = getPostPlatforms(item);
    setActiveTab(pList[0] || 'linkedin');
    setHeadline(item.headline || '');
    const subRaw =
      typeof item.substack_article === 'string'
        ? item.substack_article
        : item.substack_article?.body_html || '';
    setFields({
      linkedin: item.post_text || item.content || '',
      twitter: item.x_post_text || item.post_text || '',
      facebook: item.facebook_post || item.facebook_post_text || item.post_text || '',
      instagram: item.instagram_caption || item.post_text || '',
      substack: subRaw || item.post_text || '',
    });
  }, [item]);

  const activeContent = fields[activeTab] ?? item.post_text ?? '';
  const maxLimit = PLATFORM_CONFIG[activeTab]?.maxChars ?? 5000;

  const handleRefine = async () => {
    if (!refinePrompt.trim()) return;
    try {
      setIsRefining(true);
      const refined = await AiService.refinePost(activeContent, refinePrompt.trim(), activeTab);
      setFields((prev) => ({ ...prev, [activeTab]: refined.content }));
      setRefinePrompt('');
    } catch (err: unknown) {
      Alert.alert(t('common.error', 'Error'), err instanceof Error ? err.message : 'Failed to refine with AI.');
    } finally {
      setIsRefining(false);
    }
  };

  const handleSave = async () => {
    const mainText = fields.linkedin?.trim() || activeContent.trim();
    if (!mainText) return;
    try {
      setIsSaving(true);
      await onSave(
        {
          headline: headline.trim() || undefined,
          post_text: mainText,
          x_post_text: fields.twitter,
          facebook_post: fields.facebook,
          instagram_caption: fields.instagram,
          substack_article: fields.substack,
        },
        item.scheduledFor || item.created_at
      );
      onClose();
    } catch (err: unknown) {
      Alert.alert(t('common.error', 'Error'), err instanceof Error ? err.message : 'Failed to save edits.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.overlay}>
        <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]}>
          <View style={styles.header}>
            <Text style={styles.title} numberOfLines={1}>
              {t('modals.editDraft.title')}
            </Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <X size={20} color="#9CA3AF" />
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            <TextInput
              style={styles.headlineInput}
              value={headline}
              onChangeText={setHeadline}
              placeholder={t('compose.headlinePlaceholder', 'Optional headline...')}
              placeholderTextColor="#6B7280"
            />

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsRow}>
              {platforms.map((p) => (
                <TouchableOpacity
                  key={p}
                  style={[styles.tabBtn, activeTab === p && styles.tabBtnActive]}
                  onPress={() => setActiveTab(p)}
                >
                  <Text style={[styles.tabText, activeTab === p && styles.tabTextActive]}>{p.toUpperCase()}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={[styles.charCount, activeContent.length > maxLimit && styles.charCountOver]}>
              {activeContent.length} / {maxLimit}
            </Text>

            <TextInput
              style={styles.textArea}
              value={activeContent}
              onChangeText={(val) => setFields((prev) => ({ ...prev, [activeTab]: val }))}
              multiline
              textAlignVertical="top"
              placeholder={t('modals.editDraft.placeholder')}
              placeholderTextColor="#6B7280"
            />

            <View style={styles.aiBox}>
              <View style={styles.aiBoxHeader}>
                <Sparkles size={16} color="#60A5FA" />
                <Text style={styles.aiBoxTitle}>{t('modals.editDraft.refineTitle')}</Text>
              </View>
              <TextInput
                style={styles.aiInput}
                placeholder={t('modals.editDraft.refinePlaceholder')}
                placeholderTextColor="#6B7280"
                value={refinePrompt}
                onChangeText={setRefinePrompt}
              />
              <TouchableOpacity
                style={[styles.refineBtn, (!refinePrompt.trim() || isRefining) && styles.btnDisabled]}
                onPress={() => void handleRefine()}
                disabled={!refinePrompt.trim() || isRefining}
              >
                <Text style={styles.refineBtnText}>
                  {isRefining ? t('modals.editDraft.refining') : t('modals.editDraft.applyAiEdit')}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnText} numberOfLines={1} adjustsFontSizeToFit>
                {t('common.cancel')}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.saveBtn, (!activeContent.trim() || isSaving) && styles.btnDisabled]}
              onPress={() => void handleSave()}
              disabled={!activeContent.trim() || isSaving}
            >
              <Check size={16} color="#FFFFFF" />
              <Text style={styles.saveBtnText} numberOfLines={1} adjustsFontSizeToFit>
                {isSaving ? t('common.saving') : t('modals.editDraft.saveDraft')}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
  container: {
    backgroundColor: '#111827',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '90%',
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  title: { color: '#F9FAFB', fontSize: 18, fontWeight: '700' },
  headlineInput: {
    backgroundColor: '#0B0F19',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 12,
    padding: 12,
    color: '#F9FAFB',
    fontSize: 14,
    marginBottom: 10,
  },
  tabsRow: { gap: 8, marginBottom: 8 },
  tabBtn: { backgroundColor: '#1F2937', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  tabBtnActive: { backgroundColor: '#2563EB' },
  tabText: { color: '#9CA3AF', fontSize: 11, fontWeight: '700' },
  tabTextActive: { color: '#FFFFFF' },
  charCount: { color: '#9CA3AF', fontSize: 11, fontWeight: '600', textAlign: 'right', marginBottom: 6 },
  charCountOver: { color: '#EF4444' },
  textArea: {
    backgroundColor: '#0B0F19',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 12,
    padding: 14,
    color: '#F9FAFB',
    fontSize: 15,
    minHeight: 160,
  },
  aiBox: {
    backgroundColor: '#0B0F19',
    borderWidth: 1,
    borderColor: 'rgba(59,130,246,0.3)',
    borderRadius: 14,
    padding: 12,
    marginTop: 14,
  },
  aiBoxHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
  aiBoxTitle: { color: '#F9FAFB', fontSize: 13, fontWeight: '700' },
  aiInput: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 10,
    padding: 10,
    color: '#F9FAFB',
    fontSize: 13,
  },
  refineBtn: {
    backgroundColor: '#2563EB',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  refineBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  footer: { flexDirection: 'row', gap: 10, marginTop: 16 },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#1F2937',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: { color: '#D1D5DB', fontSize: 14, fontWeight: '600' },
  saveBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#059669',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  btnDisabled: { opacity: 0.5 },
});
