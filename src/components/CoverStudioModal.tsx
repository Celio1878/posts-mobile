import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
  useWindowDimensions,
} from 'react-native';
import {
  Canvas,
  ImageFormat,
  LinearGradient,
  RoundedRect,
  Text as SkiaText,
  matchFont,
  useCanvasRef,
  vec,
  type SkFont,
} from '@shopify/react-native-skia';
import { Buffer } from 'buffer';
import { Directory, File, Paths } from 'expo-file-system';
import * as Crypto from 'expo-crypto';
import { Palette, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import {
  COVER_ASPECT_RATIOS,
  COVER_THEMES,
  type CoverAspectRatio,
  wrapCoverLines,
} from '@/engine/coverPresets';

interface CoverStudioModalProps {
  visible: boolean;
  initialHeadline?: string;
  initialTopic?: string;
  onClose: () => void;
  onSave: (result: { localUri: string; width: number; height: number }) => void;
}

function safeMatchFont(
  fontSize: number,
  fontWeight: 'bold' | 'normal'
): SkFont | null {
  const families =
    Platform.OS === 'ios'
      ? ['Helvetica Neue', 'Arial', 'System']
      : ['sans-serif', 'Roboto', 'serif'];
  for (const fontFamily of families) {
    try {
      const font = matchFont({ fontFamily, fontSize, fontWeight });
      if (font) return font;
    } catch {
      // Try next fallback family
    }
  }
  return null;
}

export function CoverStudioModal({
  visible,
  initialHeadline = '',
  initialTopic = 'PostsHub',
  onClose,
  onSave,
}: CoverStudioModalProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const canvasRef = useCanvasRef();

  const [headline, setHeadline] = useState(
    initialHeadline || 'Engineering Local-First Software'
  );
  const [badge, setBadge] = useState(initialTopic || 'PostsHub');
  const [subtitle, setSubtitle] = useState('@postshub · Local Studio');
  const [themeId, setThemeId] = useState(COVER_THEMES[0]!.id);
  const [ratio, setRatio] = useState<CoverAspectRatio>('16:9');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!visible) return;
    if (initialHeadline.trim()) {
      setHeadline(initialHeadline.trim());
    }
    if (initialTopic.trim()) {
      setBadge(initialTopic.trim());
    }
  }, [visible, initialHeadline, initialTopic]);

  const theme = useMemo(
    () => COVER_THEMES.find((item) => item.id === themeId) ?? COVER_THEMES[0]!,
    [themeId]
  );
  const dims = COVER_ASPECT_RATIOS[ratio];
  const previewWidth = Math.min(320, Math.max(240, windowWidth - 40));
  const previewHeight = Math.round((previewWidth * dims.height) / dims.width);

  const isWide = ratio === '16:9';
  const lineHeight = isWide ? 23 : 28;
  const titleStartY = isWide ? 70 : Math.round(previewHeight * 0.38);
  const maxTitleLines = isWide ? 3 : 4;
  const lines = useMemo(
    () => wrapCoverLines(headline, isWide ? 26 : 24, maxTitleLines),
    [headline, isWide, maxTitleLines]
  );

  const titleFont = useMemo(() => {
    if (!visible) return null;
    return safeMatchFont(isWide ? 18 : 24, 'bold');
  }, [visible, isWide]);

  const badgeFont = useMemo(() => {
    if (!visible) return null;
    return safeMatchFont(12, 'bold');
  }, [visible]);

  const subFont = useMemo(() => {
    if (!visible) return null;
    return safeMatchFont(13, 'normal');
  }, [visible]);

  if (!visible) return null;

  const handleSave = async () => {
    if (!canvasRef.current) return;
    setSaving(true);
    try {
      const snapshot = canvasRef.current.makeImageSnapshot();
      if (!snapshot) {
        throw new Error('Failed to render cover snapshot.');
      }
      const base64 = snapshot.encodeToBase64(ImageFormat.PNG);
      const mediaDir = new Directory(Paths.document, 'posthub-media');
      if (!mediaDir.exists) {
        mediaDir.create({ intermediates: true, idempotent: true });
      }
      const filename = `cover-${Crypto.randomUUID()}.png`;
      const outFile = new File(mediaDir, filename);
      const binary = new Uint8Array(Buffer.from(base64, 'base64'));
      outFile.write(binary);
      onSave({ localUri: outFile.uri, width: dims.width, height: dims.height });
      onClose();
    } catch (err) {
      Alert.alert(
        t('common.error', 'Error'),
        err instanceof Error ? err.message : 'Unable to generate cover image'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={[styles.container, { paddingTop: Math.max(insets.top, 16) }]}
      >
        <View style={styles.header}>
          <View style={styles.headerTitleRow}>
            <Palette size={20} color="#3B82F6" />
            <Text style={styles.headerTitle} numberOfLines={1}>
              {t('coverStudio.title', 'Local Cover Studio')}
            </Text>
          </View>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <X size={22} color="#9CA3AF" />
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: Math.max(insets.bottom + 24, 36) }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <View style={styles.previewWrap}>
            <Canvas
              ref={canvasRef}
              style={{
                width: previewWidth,
                height: previewHeight,
                borderRadius: 16,
                overflow: 'hidden',
              }}
            >
              <RoundedRect x={0} y={0} width={previewWidth} height={previewHeight} r={16}>
                <LinearGradient
                  start={vec(0, 0)}
                  end={vec(previewWidth, previewHeight)}
                  colors={[theme.bgStart, theme.bgEnd]}
                />
              </RoundedRect>

              <RoundedRect
                x={20}
                y={18}
                width={Math.min(previewWidth - 40, Math.max(88, badge.length * 9 + 24))}
                height={24}
                r={12}
                color={`${theme.accent}33`}
              />
              {badgeFont && (
                <SkiaText
                  x={32}
                  y={34}
                  text={badge.toUpperCase().slice(0, 24)}
                  font={badgeFont}
                  color={theme.accent}
                />
              )}

              {titleFont &&
                lines.map((line, idx) => (
                  <SkiaText
                    key={`${idx}-${line}`}
                    x={22}
                    y={titleStartY + idx * lineHeight}
                    text={line}
                    font={titleFont}
                    color={theme.textColor}
                  />
                ))}

              {subFont && (
                <SkiaText
                  x={22}
                  y={previewHeight - 16}
                  text={subtitle.slice(0, 40)}
                  font={subFont}
                  color={theme.mutedColor}
                />
              )}
            </Canvas>
          </View>

          <Text style={styles.label}>{t('coverStudio.aspectRatio', 'Aspect Ratio')}</Text>
          <View style={styles.chipRow}>
            {(['16:9', '1:1', '4:5'] as CoverAspectRatio[]).map((r) => (
              <TouchableOpacity
                key={r}
                onPress={() => setRatio(r)}
                style={[styles.chip, ratio === r && styles.chipActive]}
              >
                <Text style={[styles.chipText, ratio === r && styles.chipTextActive]}>{r}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>{t('coverStudio.theme', 'Theme Palette')}</Text>
          <View style={styles.chipRow}>
            {COVER_THEMES.map((item) => (
              <TouchableOpacity
                key={item.id}
                onPress={() => setThemeId(item.id)}
                style={[styles.chip, themeId === item.id && styles.chipActive]}
              >
                <View style={[styles.swatch, { backgroundColor: item.accent }]} />
                <Text style={[styles.chipText, themeId === item.id && styles.chipTextActive]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>{t('coverStudio.headline', 'Headline')}</Text>
          <TextInput
            style={styles.input}
            value={headline}
            onChangeText={setHeadline}
            placeholder="Your post headline..."
            placeholderTextColor="#6B7280"
            multiline
          />

          <Text style={styles.label}>{t('coverStudio.badge', 'Topic Badge')}</Text>
          <TextInput
            style={styles.input}
            value={badge}
            onChangeText={setBadge}
            placeholder="AI Engineering"
            placeholderTextColor="#6B7280"
          />

          <Text style={styles.label}>{t('coverStudio.subtitle', 'Footer / Handle')}</Text>
          <TextInput
            style={styles.input}
            value={subtitle}
            onChangeText={setSubtitle}
            placeholder="@yourhandle"
            placeholderTextColor="#6B7280"
          />

          <TouchableOpacity
            onPress={() => void handleSave()}
            disabled={saving}
            style={[styles.saveBtn, saving && styles.disabledBtn]}
          >
            {saving ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.saveBtnText}>{t('coverStudio.attach', 'Render & Attach Cover')}</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0F19' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1F2937',
  },
  headerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  headerTitle: { color: '#F9FAFB', fontSize: 18, fontWeight: '700', flex: 1 },
  closeBtn: { padding: 6 },
  scrollContent: { padding: 20, gap: 12 },
  previewWrap: { alignItems: 'center', marginBottom: 8 },
  label: { color: '#9CA3AF', fontSize: 12, fontWeight: '600', marginTop: 4 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  chipActive: { borderColor: '#3B82F6', backgroundColor: '#1D4ED822' },
  chipText: { color: '#D1D5DB', fontSize: 12, fontWeight: '600' },
  chipTextActive: { color: '#93C5FD' },
  swatch: { width: 10, height: 10, borderRadius: 5 },
  input: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#F9FAFB',
    fontSize: 15,
  },
  saveBtn: {
    marginTop: 12,
    backgroundColor: '#2563EB',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  disabledBtn: { opacity: 0.6 },
  saveBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
