import { AppKeyboardToolbar } from '@/components/keyboard';
import { PlatformBadge } from '@/components/PlatformBadge';
import { getMobileManualChannel, type MobileManualChannelId } from '@/constants/credentialsManual';
import { getPlatformLabel } from '@/constants/platforms';
import { ApiService } from '@/services/api.service';
import { isMaskedSecret } from '@/storage/credentialStore';
import type { MetaPageOption, SocialPlatform, UserSettings } from '@/types';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Save,
  ShieldCheck,
  Trash2,
  Wand2,
  X,
  Zap,
} from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type ChannelTarget = SocialPlatform | 'meta';

export interface ChannelConfigModalProps {
  visible: boolean;
  platform: ChannelTarget | null;
  settings: UserSettings | null;
  onClose: () => void;
  onSaved: (updated: UserSettings) => void;
}

export interface ChannelConfigContentProps {
  platform: ChannelTarget | null;
  settings: UserSettings | null;
  onClose?: () => void;
  onSaved: (updated: UserSettings) => void;
  hideCloseButton?: boolean;
}

type ChannelSettings = UserSettings & { substack_session_cookie?: string };

export interface ChannelFormValues {
  linkedinUrn?: string;
  linkedinToken?: string;
  xApiKey?: string;
  xApiSecret?: string;
  xAccessToken?: string;
  xAccessSecret?: string;
  substackCookie?: string;
  substackPubId?: string;
  facebookPageId?: string;
  facebookToken?: string;
  instagramAccountId?: string;
  instagramToken?: string;
}

export function isChannelConfigured(platform: ChannelTarget, settings?: ChannelSettings | null): boolean {
  if (!settings) return false;
  if (platform === 'meta') {
    return isChannelConfigured('facebook', settings) || isChannelConfigured('instagram', settings);
  }
  switch (platform) {
    case 'linkedin':
      return Boolean(settings.linkedin_author_urn && settings.linkedin_access_token);
    case 'twitter':
      if (settings.x_oauth2_access_token) return true;
      return Boolean(
        settings.x_consumer_key &&
          settings.x_consumer_key_secret &&
          settings.x_access_token &&
          settings.x_access_token_secret
      );
    case 'substack':
      return Boolean(
        settings.substack_publication_id && (settings.substack_session_cookie || settings.substack_api_key)
      );
    case 'facebook':
      return Boolean(settings.facebook_page_id && settings.facebook_access_token);
    case 'instagram':
      return Boolean(settings.instagram_account_id && (settings.instagram_access_token || settings.facebook_access_token));
  }
}

export function checkChannelChangesAndCompleteness(
  platform: ChannelTarget | null,
  values: ChannelFormValues,
  settings?: ChannelSettings | null
): { hasChanges: boolean; isComplete: boolean } {
  if (!platform) return { hasChanges: false, isComplete: false };

  if (platform === 'linkedin') {
    const origUrn = settings?.linkedin_author_urn || '';
    const origTok = settings?.linkedin_access_token || '';
    const urn = values.linkedinUrn || '';
    const tok = values.linkedinToken || '';
    return {
      hasChanges: urn.trim() !== origUrn.trim() || tok.trim() !== origTok.trim(),
      isComplete: Boolean(urn.trim() && tok.trim()),
    };
  }
  if (platform === 'twitter') {
    const changed =
      (values.xApiKey || '').trim() !== (settings?.x_consumer_key || '').trim() ||
      (values.xApiSecret || '').trim() !== (settings?.x_consumer_key_secret || '').trim() ||
      (values.xAccessToken || '').trim() !== (settings?.x_access_token || '').trim() ||
      (values.xAccessSecret || '').trim() !== (settings?.x_access_token_secret || '').trim();
    const complete = Boolean(
      (values.xApiKey || '').trim() &&
        (values.xApiSecret || '').trim() &&
        (values.xAccessToken || '').trim() &&
        (values.xAccessSecret || '').trim()
    );
    return { hasChanges: changed, isComplete: complete };
  }
  if (platform === 'substack') {
    const origSubAuth = settings?.substack_session_cookie || settings?.substack_api_key || '';
    const origPubId = settings?.substack_publication_id || '';
    const pubId = values.substackPubId || '';
    const cookie = values.substackCookie || '';
    const changed = pubId.trim() !== origPubId.trim() || cookie.trim() !== origSubAuth.trim();
    const complete = Boolean(
      pubId.trim() && cookie.trim() && /^[a-zA-Z0-9][a-zA-Z0-9-]*$/.test(pubId.trim())
    );
    return { hasChanges: changed, isComplete: complete };
  }
  if (platform === 'meta' || platform === 'facebook' || platform === 'instagram') {
    const fbChanged =
      (values.facebookPageId || '').trim() !== (settings?.facebook_page_id || '').trim() ||
      (values.facebookToken || '').trim() !== (settings?.facebook_access_token || '').trim();
    const igChanged =
      (values.instagramAccountId || '').trim() !== (settings?.instagram_account_id || '').trim() ||
      (values.instagramToken || '').trim() !== (settings?.instagram_access_token || '').trim();
    const fbComplete = Boolean((values.facebookPageId || '').trim() && (values.facebookToken || '').trim());
    const igComplete = Boolean((values.instagramAccountId || '').trim() && (values.instagramToken || '').trim());
    if (platform === 'facebook') return { hasChanges: fbChanged, isComplete: fbComplete };
    if (platform === 'instagram') return { hasChanges: igChanged, isComplete: igComplete };
    return { hasChanges: fbChanged || igChanged, isComplete: fbComplete || igComplete };
  }
  return { hasChanges: false, isComplete: false };
}

export function getPlatformBrandColor(platform: ChannelTarget): string {
  switch (platform) {
    case 'linkedin':
      return '#0077B5';
    case 'twitter':
      return '#334155';
    case 'meta':
    case 'facebook':
      return '#1877F2';
    case 'instagram':
      return '#E1306C';
    case 'substack':
      return '#FF6719';
  }
}

interface ConfigFieldProps {
  label: string;
  placeholder?: string;
  value: string;
  onChangeText: (text: string) => void;
  hint?: string;
  secureTextEntry?: boolean;
  marginTop?: number;
}

function ConfigField({
  label,
  placeholder,
  value,
  onChangeText,
  hint,
  secureTextEntry = false,
  marginTop = 0,
}: ConfigFieldProps) {
  const [showValue, setShowValue] = useState(false);

  return (
    <View style={marginTop ? { marginTop } : undefined}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.inputWrapper}>
        <TextInput
          style={[styles.input, secureTextEntry && styles.inputWithEye]}
          placeholder={placeholder}
          placeholderTextColor="#6B7280"
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secureTextEntry && !showValue}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {secureTextEntry && (
          <TouchableOpacity
            style={styles.eyeButton}
            onPress={() => setShowValue((v) => !v)}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            activeOpacity={0.7}
          >
            {showValue ? <EyeOff size={18} color="#9CA3AF" /> : <Eye size={18} color="#9CA3AF" />}
          </TouchableOpacity>
        )}
      </View>
      {hint ? <Text style={styles.fieldHint}>{hint}</Text> : null}
    </View>
  );
}

const REDIRECT_URI = 'https://aldeon.app/postshub/oauth/callback';

export function ChannelConfigContent({
  platform,
  settings,
  onClose,
  onSaved,
  hideCloseButton = false,
}: ChannelConfigContentProps) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [isSaving, setIsSaving] = useState(false);
  const [isStartingOAuth, setIsStartingOAuth] = useState(false);
  const [isDiscovering, setIsDiscovering] = useState(false);
  const [autoTokenInput, setAutoTokenInput] = useState('');
  const [showManual, setShowManual] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [copiedValue, setCopiedValue] = useState<string | null>(null);
  const [metaPages, setMetaPages] = useState<MetaPageOption[] | null>(null);
  const [byoClientId, setByoClientId] = useState('');
  const [byoClientSecret, setByoClientSecret] = useState('');

  // Manual form fields
  const [linkedinUrn, setLinkedinUrn] = useState('');
  const [linkedinToken, setLinkedinToken] = useState('');
  const [xApiKey, setXApiKey] = useState('');
  const [xApiSecret, setXApiSecret] = useState('');
  const [xAccessToken, setXAccessToken] = useState('');
  const [xAccessSecret, setXAccessSecret] = useState('');
  const [substackCookie, setSubstackCookie] = useState('');
  const [substackPubId, setSubstackPubId] = useState('');
  const [substackReauthStep, setSubstackReauthStep] = useState<'idle' | 'code_sent' | 'elevated'>('idle');
  const [substackReauthEmail, setSubstackReauthEmail] = useState('');
  const [substackReauthCode, setSubstackReauthCode] = useState('');
  const [isSubstackReauthing, setIsSubstackReauthing] = useState(false);
  const [facebookPageId, setFacebookPageId] = useState('');
  const [facebookToken, setFacebookToken] = useState('');
  const [instagramAccountId, setInstagramAccountId] = useState('');
  const [instagramToken, setInstagramToken] = useState('');

  // X OOB fallback state
  const [xOobState, setXOobState] = useState<{ auth_url: string; oauth_token: string; state: string } | null>(null);
  const [xOobPin, setXOobPin] = useState('');
  const [isVerifyingXPin, setIsVerifyingXPin] = useState(false);

  const initializedPlatformRef = useRef<ChannelTarget | null>(null);
  const hydratedSettingsRef = useRef(false);

  useEffect(() => {
    if (!platform) return;
    if (initializedPlatformRef.current !== platform) {
      setAutoTokenInput('');
      setShowManual(false);
      setShowGuide(false);
      setMetaPages(null);
      setXOobState(null);
      setXOobPin('');
      setSubstackReauthStep('idle');
      setSubstackReauthCode('');
      initializedPlatformRef.current = platform;
      hydratedSettingsRef.current = false;
    }

    if (hydratedSettingsRef.current) return;
    if (!settings) return;
    hydratedSettingsRef.current = true;

    setLinkedinUrn(settings.linkedin_author_urn || '');
    setLinkedinToken(settings.linkedin_access_token || '');
    setXApiKey(settings.x_consumer_key || '');
    setXApiSecret(settings.x_consumer_key_secret || '');
    setXAccessToken(settings.x_access_token || '');
    setXAccessSecret(settings.x_access_token_secret || '');
    setSubstackCookie(settings.substack_session_cookie || settings.substack_api_key || '');
    setSubstackPubId(settings.substack_publication_id || '');
    setFacebookPageId(settings.facebook_page_id || '');
    setFacebookToken(settings.facebook_access_token || '');
    setInstagramAccountId(settings.instagram_account_id || '');
    setInstagramToken(settings.instagram_access_token || '');
  }, [platform, settings]);

  if (!platform) return null;

  const isMeta = platform === 'meta' || platform === 'facebook' || platform === 'instagram';
  const backendPlatform = isMeta ? 'facebook' : platform;
  const manualChannelId: MobileManualChannelId = isMeta ? 'meta' : platform;
  const manualGuide = getMobileManualChannel(i18n.language, manualChannelId);
  const supportsOAuth = platform !== 'substack';
  const configured = isChannelConfigured(platform, settings);
  const brandColor = getPlatformBrandColor(platform);
  const badgePlatform: SocialPlatform = isMeta ? 'facebook' : platform;
  const platformTitle = isMeta ? 'Meta (FB & IG)' : getPlatformLabel(platform);

  const health = isMeta
    ? settings?.credential_health?.facebook === 'expired' || settings?.credential_health?.instagram === 'expired'
      ? 'expired'
      : configured
      ? 'valid'
      : 'missing'
    : settings?.credential_health?.[platform] || (configured ? 'valid' : 'missing');

  const { hasChanges, isComplete } = checkChannelChangesAndCompleteness(
    platform,
    {
      linkedinUrn,
      linkedinToken,
      xApiKey,
      xApiSecret,
      xAccessToken,
      xAccessSecret,
      substackCookie,
      substackPubId,
      facebookPageId,
      facebookToken,
      instagramAccountId,
      instagramToken,
    },
    settings
  );

  const handleCopyGuideValue = async (val: string) => {
    try {
      await Clipboard.setStringAsync(val);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      setCopiedValue(val);
      setTimeout(() => setCopiedValue((prev) => (prev === val ? null : prev)), 2000);
    } catch {
      Alert.alert(t('common.error', 'Error'), t('manual.copyFailed', 'Could not copy to clipboard.'));
    }
  };

  const handleToggleSubstackEmail = async () => {
    try {
      const nextVal = !(settings?.substack_send_email ?? true);
      const updated = await ApiService.updateSettings({ substack_send_email: nextVal });
      onSaved(updated);
    } catch (err) {
      Alert.alert(t('common.error', 'Error'), err instanceof Error ? err.message : 'Failed to update Substack preference.');
    }
  };

  const handleStartOAuth = async (useByo = false) => {
    setIsStartingOAuth(true);
    try {
      const creds =
        useByo && byoClientId.trim() && byoClientSecret.trim()
          ? platform === 'twitter'
            ? { consumer_key: byoClientId.trim(), consumer_secret: byoClientSecret.trim() }
            : { client_id: byoClientId.trim(), client_secret: byoClientSecret.trim() }
          : undefined;

      const res = await ApiService.startOAuth(backendPlatform, REDIRECT_URI, creds);
      if (res.available && res.auth_url) {
        await Linking.openURL(res.auth_url);
        if (res.mode === 'oob') {
          setXOobState({
            auth_url: res.auth_url,
            oauth_token: res.oauth_token || '',
            state: res.state || '',
          });
        }
      } else {
        setShowManual(true);
        Alert.alert(
          t('settings.oauthUnavailableTitle', 'Custom App Required'),
          res.message ||
            res.reason ||
            t('settings.oauthUnavailableDesc', 'Paste an access token or configure your developer app keys below.')
        );
      }
    } catch (err) {
      Alert.alert(
        t('common.error', 'Error'),
        err instanceof Error ? err.message : t('settings.oauthStartFailed', 'Failed to start OAuth flow.')
      );
    } finally {
      setIsStartingOAuth(false);
    }
  };

  const handleVerifyXPin = async () => {
    if (!xOobPin.trim() || !xOobState) return;
    setIsVerifyingXPin(true);
    try {
      const res = await ApiService.exchangeOAuth({
        platform: 'twitter',
        state: xOobState.state,
        oauth_token: xOobState.oauth_token,
        oauth_verifier: xOobPin.trim(),
        pin: xOobPin.trim(),
        redirect_uri: REDIRECT_URI,
      });
      setXOobState(null);
      setXOobPin('');
      onSaved(res.settings);
      Alert.alert(t('common.success', 'Success'), t('settings.savedSuccess', 'Channel connected!'));
      onClose?.();
    } catch (err) {
      Alert.alert(t('common.error', 'Error'), err instanceof Error ? err.message : 'Failed to verify X PIN.');
    } finally {
      setIsVerifyingXPin(false);
    }
  };

  const handleDiscover = async () => {
    const val = autoTokenInput.trim();
    if (!val) return;
    setIsDiscovering(true);
    try {
      const res = await ApiService.discoverCredentials({
        platform: backendPlatform,
        ...(platform === 'substack' ? { cookie: val } : { token: val }),
      });
      if (res.pages && res.pages.length > 1) {
        setMetaPages(res.pages);
        onSaved(res.settings);
      } else {
        setAutoTokenInput('');
        onSaved(res.settings);
        Alert.alert(t('common.success', 'Success'), t('settings.autoDetectSuccess', 'Connected successfully!'));
        onClose?.();
      }
    } catch (err) {
      Alert.alert(t('common.error', 'Error'), err instanceof Error ? err.message : 'Auto-detection failed.');
    } finally {
      setIsDiscovering(false);
    }
  };

  const handleSelectMetaPage = async (pageId: string) => {
    setIsDiscovering(true);
    try {
      const res = await ApiService.selectMetaPage(pageId);
      setMetaPages(null);
      onSaved(res.settings);
      Alert.alert(t('common.success', 'Success'), t('settings.savedSuccess', 'Meta Page connected!'));
      onClose?.();
    } catch (err) {
      Alert.alert(t('common.error', 'Error'), err instanceof Error ? err.message : 'Failed to select page.');
    } finally {
      setIsDiscovering(false);
    }
  };

  const handleStartSubstackReauth = async () => {
    setIsSubstackReauthing(true);
    try {
      const candidate = autoTokenInput.trim() || substackCookie.trim();
      const cookieOverride = candidate && !isMaskedSecret(candidate) ? candidate : undefined;
      const res = await ApiService.startSubstackReauth({
        cookie: cookieOverride,
        publication_id: substackPubId.trim() || undefined,
      });
      if (res.elevated) {
        setSubstackReauthStep('elevated');
        Alert.alert(t('common.success', 'Success'), res.message || 'Substack session is verified!');
      } else {
        setSubstackReauthStep('code_sent');
        setSubstackReauthEmail(res.email || 'your email');
      }
    } catch (err) {
      Alert.alert(t('common.error', 'Error'), err instanceof Error ? err.message : 'Could not send verification code.');
    } finally {
      setIsSubstackReauthing(false);
    }
  };

  const handleCompleteSubstackReauth = async () => {
    if (!substackReauthCode.trim()) return;
    setIsSubstackReauthing(true);
    try {
      const candidate = autoTokenInput.trim() || substackCookie.trim();
      const cookieOverride = candidate && !isMaskedSecret(candidate) ? candidate : undefined;
      const res = await ApiService.completeSubstackReauth({
        code: substackReauthCode.trim(),
        cookie: cookieOverride,
        publication_id: substackPubId.trim() || undefined,
      });
      setSubstackReauthStep('elevated');
      setSubstackReauthCode('');
      if (res.settings) onSaved(res.settings);
      Alert.alert(t('common.success', 'Success'), res.message || 'Straight publishing unlocked!');
    } catch (err) {
      Alert.alert(t('common.error', 'Error'), err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setIsSubstackReauthing(false);
    }
  };

  const handleSaveManual = async () => {
    let payload: Partial<UserSettings> = {};
    if (platform === 'linkedin') {
      payload = { linkedin_author_urn: linkedinUrn.trim(), linkedin_access_token: linkedinToken.trim() };
    } else if (platform === 'twitter') {
      payload = {
        x_consumer_key: xApiKey.trim(),
        x_consumer_key_secret: xApiSecret.trim(),
        x_access_token: xAccessToken.trim(),
        x_access_token_secret: xAccessSecret.trim(),
      };
    } else if (platform === 'substack') {
      payload = {
        substack_session_cookie: substackCookie.trim(),
        substack_api_key: substackCookie.trim(),
        substack_publication_id: substackPubId.trim(),
      };
    } else if (isMeta) {
      if (facebookPageId.trim() && facebookToken.trim()) {
        payload.facebook_page_id = facebookPageId.trim();
        payload.facebook_access_token = facebookToken.trim();
      }
      if (instagramAccountId.trim() && instagramToken.trim()) {
        payload.instagram_account_id = instagramAccountId.trim();
        payload.instagram_access_token = instagramToken.trim();
      }
    }

    setIsSaving(true);
    try {
      const updated = await ApiService.updateSettings(payload);
      onSaved(updated);
      Alert.alert(t('common.success', 'Success'), t('settings.savedSuccess', 'Credentials saved!'));
      onClose?.();
    } catch (err) {
      Alert.alert(t('common.error', 'Error'), err instanceof Error ? err.message : 'Failed to save credentials.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDisconnect = () => {
    Alert.alert(
      t('settings.disconnect', 'Disconnect'),
      t('settings.disconnectConfirmMsg', 'Remove stored credentials for this channel?'),
      [
        { text: t('common.cancel', 'Cancel'), style: 'cancel' },
        {
          text: t('settings.disconnect', 'Disconnect'),
          style: 'destructive',
          onPress: async () => {
            setIsSaving(true);
            try {
              let clearPayload: Partial<UserSettings> = {};
              if (platform === 'linkedin') {
                clearPayload = { linkedin_access_token: '', linkedin_refresh_token: '', linkedin_author_urn: '' };
              } else if (platform === 'twitter') {
                clearPayload = {
                  x_oauth2_access_token: '',
                  x_oauth2_refresh_token: '',
                  x_username: '',
                  x_consumer_key: '',
                  x_consumer_key_secret: '',
                  x_access_token: '',
                  x_access_token_secret: '',
                  x_bearer_token: '',
                };
              } else if (platform === 'substack') {
                clearPayload = { substack_session_cookie: '', substack_api_key: '', substack_publication_id: '' };
              } else if (isMeta) {
                clearPayload = {
                  meta_user_access_token: '',
                  facebook_access_token: '',
                  facebook_page_id: '',
                  instagram_access_token: '',
                  instagram_account_id: '',
                };
              }
              const updated = await ApiService.updateSettings(clearPayload);
              onSaved(updated);
              onClose?.();
            } catch (err) {
              Alert.alert(t('common.error', 'Error'), err instanceof Error ? err.message : 'Failed to disconnect.');
            } finally {
              setIsSaving(false);
            }
          },
        },
      ]
    );
  };

  return (
    <>
      <View style={styles.rootContainer}>
        <View style={[styles.header, hideCloseButton && styles.headerCentered]}>
          <View style={styles.headerTitleRow}>
            <PlatformBadge platform={badgePlatform} size="md" />
            <Text style={styles.headerTitle}>{platformTitle}</Text>
          </View>
          {!hideCloseButton && onClose && (
            <TouchableOpacity onPress={onClose} style={styles.closeButton} activeOpacity={0.7}>
              <X size={20} color="#9CA3AF" />
            </TouchableOpacity>
          )}
        </View>

        <KeyboardAwareScrollView
          bottomOffset={24}
          style={styles.body}
          contentContainerStyle={[
            styles.bodyContent,
            { paddingBottom: hasChanges && isComplete ? 24 : Math.max(insets.bottom, 20) + 24 },
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Health Banner */}
          <View
            style={[
              styles.statusCard,
              health === 'expired'
                ? styles.statusCardExpired
                : configured
                ? styles.statusCardConnected
                : styles.statusCardMissing,
            ]}
          >
            {health === 'expired' ? (
              <AlertCircle size={18} color="#F43F5E" />
            ) : configured ? (
              <CheckCircle2 size={18} color="#10B981" />
            ) : (
              <ShieldCheck size={18} color="#9CA3AF" />
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.statusTitle}>
                {health === 'expired'
                  ? t('settings.healthExpired', 'Token Expired — Reconnect Needed')
                  : configured
                  ? t('settings.healthValid', 'Connected & Ready')
                  : t('settings.notConfigured', 'Not Connected')}
              </Text>
              {platform === 'twitter' && settings?.x_username ? (
                <Text style={styles.statusSub}>@{settings.x_username.replace(/^@/, '')}</Text>
              ) : isMeta && settings?.facebook_page_id ? (
                <Text style={styles.statusSub}>
                  FB Page: {settings.facebook_page_id}
                  {settings.instagram_account_id ? ` · IG: ${settings.instagram_account_id}` : ' · No IG linked'}
                </Text>
              ) : platform === 'substack' && settings?.substack_publication_id ? (
                <Text style={styles.statusSub}>{settings.substack_publication_id}.substack.com</Text>
              ) : platform === 'linkedin' && settings?.linkedin_author_urn ? (
                <Text style={styles.statusSub}>{settings.linkedin_author_urn}</Text>
              ) : null}
            </View>
          </View>

          {/* Primary 1-Click OAuth Connect */}
          {supportsOAuth && (
            <View style={styles.card}>
              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: brandColor }]}
                onPress={() => void handleStartOAuth(false)}
                disabled={isStartingOAuth}
                activeOpacity={0.85}
              >
                {isStartingOAuth ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Zap size={18} color="#FFFFFF" />
                    <Text style={styles.primaryButtonText}>
                      {configured
                        ? t('settings.reconnectAccount', 'Reconnect {{platform}}', { platform: platformTitle })
                        : t('settings.connectWith', 'Connect {{platform}}', { platform: platformTitle })}
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              {configured && (
                <TouchableOpacity
                  style={styles.disconnectButton}
                  onPress={handleDisconnect}
                  disabled={isSaving}
                  activeOpacity={0.75}
                >
                  <Trash2 size={15} color="#F43F5E" />
                  <Text style={styles.disconnectText}>{t('settings.disconnect', 'Disconnect')}</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* X OOB PIN Panel (when OAuth 1.0a fallback returns mode: 'oob') */}
          {platform === 'twitter' && xOobState && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{t('settings.fastConnect.xPinTitle', 'Enter 7-Digit X PIN')}</Text>
              <TextInput
                style={styles.input}
                placeholder="1234567"
                placeholderTextColor="#6B7280"
                value={xOobPin}
                onChangeText={setXOobPin}
                keyboardType="number-pad"
              />
              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: '#0EA5E9', marginTop: 10 }]}
                onPress={() => void handleVerifyXPin()}
                disabled={isVerifyingXPin || !xOobPin.trim()}
              >
                {isVerifyingXPin ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryButtonText}>{t('settings.fastConnect.verifyAndConnect', 'Verify & Connect')}</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {/* Meta Page Picker */}
          {isMeta && metaPages && metaPages.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>{t('settings.selectPagePrompt', 'Select Facebook Page')}</Text>
              {metaPages.map((page) => (
                <TouchableOpacity
                  key={page.id}
                  style={styles.pageOption}
                  onPress={() => void handleSelectMetaPage(page.id)}
                  activeOpacity={0.75}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pageName}>{page.name}</Text>
                    <Text style={styles.pageMeta}>
                      ID: {page.id}
                      {page.has_instagram ? ` · IG @${page.instagram_username || page.instagram_id}` : ' · No IG linked'}
                    </Text>
                  </View>
                  <ChevronRight size={16} color="#9CA3AF" />
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Substack 2-step Cookie Discovery + 6-Digit Email Code */}
          {platform === 'substack' && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>
                {t('settings.substack.step1Title', '1. Paste Substack Session Cookie (substack.sid)')}
              </Text>
              <ConfigField
                label={t('settings.substack.labelKey', 'Session Cookie')}
                placeholder="s%3A..."
                value={autoTokenInput}
                onChangeText={setAutoTokenInput}
                secureTextEntry
              />
              <TouchableOpacity
                style={[styles.primaryButton, { backgroundColor: brandColor, marginTop: 12 }]}
                onPress={() => void handleDiscover()}
                disabled={isDiscovering || !autoTokenInput.trim()}
              >
                {isDiscovering ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Wand2 size={16} color="#FFFFFF" />
                    <Text style={styles.primaryButtonText}>{t('settings.btnAutoDetect', 'Auto-Detect & Connect')}</Text>
                  </>
                )}
              </TouchableOpacity>

              {(configured || Boolean(substackCookie.trim())) && (
                <View style={styles.reauthBox}>
                  <Text style={styles.sectionTitle}>
                    {t('settings.substack.verifyTitle', '2. Unlock Straight Publishing (6-Digit Code)')}
                  </Text>
                  {substackReauthStep !== 'code_sent' ? (
                    <TouchableOpacity
                      style={[styles.secondaryButton]}
                      onPress={() => void handleStartSubstackReauth()}
                      disabled={isSubstackReauthing}
                    >
                      <Text style={styles.secondaryButtonText}>
                        {substackReauthStep === 'elevated'
                          ? t('settings.substack.btnReverified', 'Verified ✓ (Re-check)')
                          : t('settings.substack.btnSendCode', 'Send 6-Digit Verification Code')}
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <>
                      <Text style={styles.fieldHint}>
                        {t('settings.substack.promptEnterCode', 'Code sent to {{email}}', { email: substackReauthEmail })}
                      </Text>
                      <TextInput
                        style={[styles.input, { marginTop: 8 }]}
                        placeholder="123456"
                        placeholderTextColor="#6B7280"
                        value={substackReauthCode}
                        onChangeText={setSubstackReauthCode}
                        keyboardType="number-pad"
                      />
                      <TouchableOpacity
                        style={[styles.primaryButton, { backgroundColor: brandColor, marginTop: 10 }]}
                        onPress={() => void handleCompleteSubstackReauth()}
                        disabled={isSubstackReauthing || !substackReauthCode.trim()}
                      >
                        <Text style={styles.primaryButtonText}>
                          {t('settings.substack.btnVerifyUnlock', 'Verify & Unlock')}
                        </Text>
                      </TouchableOpacity>
                    </>
                  )}
                </View>
              )}

            {platform === 'substack' && (
              <View style={styles.reauthBox}>
                <View style={styles.switchRow}>
                  <View style={{ flex: 1, paddingRight: 12 }}>
                    <Text style={styles.fieldLabel}>
                      {t('settings.substack.sendEmailLabel', 'Email subscribers on publish')}
                    </Text>
                    <Text style={styles.fieldHint}>
                      {t(
                        'settings.substack.sendEmailHint',
                        'Disable to publish web-only (reduces 6-digit step-up prompts).'
                      )}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => void handleToggleSubstackEmail()}
                    style={[
                      styles.togglePill,
                      (settings?.substack_send_email ?? true) && styles.togglePillActive,
                    ]}
                  >
                    <Text style={styles.togglePillText}>
                      {(settings?.substack_send_email ?? true) ? 'ON' : 'OFF'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {configured && (
                <TouchableOpacity style={styles.disconnectButton} onPress={handleDisconnect} disabled={isSaving}>
                  <Trash2 size={15} color="#F43F5E" />
                  <Text style={styles.disconnectText}>{t('settings.disconnect', 'Disconnect')}</Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Expandable Inline Credentials Setup Guide */}
          <TouchableOpacity
            style={styles.accordionHeader}
            onPress={() => setShowGuide((v) => !v)}
            activeOpacity={0.7}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
              <BookOpen size={16} color="#60A5FA" />
              <Text style={styles.accordionTitle} numberOfLines={1}>
                {t('settings.howToGetCredentials', 'How to get credentials')}
              </Text>
            </View>
            {showGuide ? <ChevronUp size={18} color="#9CA3AF" /> : <ChevronDown size={18} color="#9CA3AF" />}
          </TouchableOpacity>

          {showGuide && (
            <View style={styles.card}>
              <View style={styles.guideHeaderRow}>
                <TouchableOpacity
                  style={styles.guidePortalBtn}
                  onPress={() => {
                    Linking.openURL(manualGuide.portalUrl).catch(() => {
                      Alert.alert(t('common.error', 'Error'), t('manual.openPortalError', 'Unable to open developer portal URL.'));
                    });
                  }}
                  activeOpacity={0.8}
                >
                  <ExternalLink size={13} color="#93C5FD" />
                  <Text style={styles.guidePortalBtnText} numberOfLines={1}>
                    {manualGuide.portalLabel}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.guideManualBtn}
                  onPress={() => {
                    router.push({
                      pathname: '/credentials-manual',
                      params: { channel: manualChannelId },
                    } as never);
                  }}
                  activeOpacity={0.8}
                >
                  <BookOpen size={13} color="#FFFFFF" />
                  <Text style={styles.guideManualBtnText} numberOfLines={1}>
                    {t('manual.openFullManual', 'Full Manual')}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.guideStepsList}>
                {manualGuide.inlineSteps.map((stepText, idx) => (
                  <View key={idx} style={styles.guideStepRow}>
                    <View style={styles.guideStepBadge}>
                      <Text style={styles.guideStepBadgeText}>{idx + 1}</Text>
                    </View>
                    <Text style={styles.guideStepText}>{stepText}</Text>
                  </View>
                ))}
              </View>

              {manualGuide.copyables.length > 0 && (
                <View style={styles.guideCopyables}>
                  {manualGuide.copyables.map((item) => {
                    const isCopied = copiedValue === item.value;
                    return (
                      <View key={item.label} style={styles.guideCopyRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.guideCopyLabel}>{item.label}</Text>
                          <Text style={styles.guideCopyValue} numberOfLines={2}>
                            {item.value}
                          </Text>
                        </View>
                        <TouchableOpacity
                          style={styles.guideCopyBtn}
                          onPress={() => void handleCopyGuideValue(item.value)}
                          activeOpacity={0.75}
                        >
                          {isCopied ? (
                            <Check size={13} color="#34D399" />
                          ) : (
                            <Copy size={13} color="#93C5FD" />
                          )}
                          <Text style={[styles.guideCopyBtnText, isCopied && { color: '#34D399' }]}>
                            {isCopied ? t('manual.copied', 'Copied') : t('manual.copy', 'Copy')}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          )}

          {/* Collapsed Advanced / Manual Credentials Drawer */}
          <TouchableOpacity
            style={styles.accordionHeader}
            onPress={() => setShowManual((v) => !v)}
            activeOpacity={0.7}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
              <KeyRound size={16} color="#9CA3AF" />
              <Text style={styles.accordionTitle} numberOfLines={1}>
                {t('settings.advancedManualDrawer', 'Advanced / Manual Credentials')}
              </Text>
            </View>
            {showManual ? <ChevronUp size={18} color="#9CA3AF" /> : <ChevronDown size={18} color="#9CA3AF" />}
          </TouchableOpacity>

          {showManual && (
            <View style={styles.card}>
              {supportsOAuth && (
                <View style={{ marginBottom: 16 }}>
                  <ConfigField
                    label={t('settings.pasteTokenAutoDetect', 'Paste Access Token (Auto-Detect)')}
                    placeholder="Paste token..."
                    value={autoTokenInput}
                    onChangeText={setAutoTokenInput}
                    secureTextEntry
                  />
                  <TouchableOpacity
                    style={[styles.secondaryButton, { marginTop: 10 }]}
                    onPress={() => void handleDiscover()}
                    disabled={isDiscovering || !autoTokenInput.trim()}
                  >
                    <Text style={styles.secondaryButtonText}>
                      {isDiscovering ? t('settings.autoDetecting', 'Detecting...') : t('settings.btnAutoDetect', 'Auto-Detect Token')}
                    </Text>
                  </TouchableOpacity>

                  <View style={styles.divider} />
                  <Text style={styles.fieldHint}>{t('settings.customDeveloperAppOptional', 'Optional: Custom Developer App Keys')}</Text>
                  <ConfigField label="Client ID / Consumer Key" value={byoClientId} onChangeText={setByoClientId} marginTop={8} />
                  <ConfigField
                    label="Client Secret / Consumer Secret"
                    value={byoClientSecret}
                    onChangeText={setByoClientSecret}
                    secureTextEntry
                    marginTop={8}
                  />
                  <TouchableOpacity
                    style={[styles.secondaryButton, { marginTop: 10 }]}
                    onPress={() => void handleStartOAuth(true)}
                    disabled={!byoClientId.trim() || !byoClientSecret.trim() || isStartingOAuth}
                  >
                    <Text style={styles.secondaryButtonText}>{t('settings.fastConnect.btnSaveLaunchOAuth', 'Launch Custom OAuth')}</Text>
                  </TouchableOpacity>
                  <View style={styles.divider} />
                </View>
              )}

              {platform === 'linkedin' && (
                <>
                  <ConfigField label="LinkedIn Author URN" placeholder="urn:li:person:..." value={linkedinUrn} onChangeText={setLinkedinUrn} />
                  <ConfigField label="LinkedIn Access Token" value={linkedinToken} onChangeText={setLinkedinToken} secureTextEntry marginTop={12} />
                </>
              )}

              {platform === 'twitter' && (
                <>
                  <ConfigField label="Consumer Key" value={xApiKey} onChangeText={setXApiKey} />
                  <ConfigField label="Consumer Secret" value={xApiSecret} onChangeText={setXApiSecret} secureTextEntry marginTop={10} />
                  <ConfigField label="Access Token" value={xAccessToken} onChangeText={setXAccessToken} secureTextEntry marginTop={10} />
                  <ConfigField label="Access Token Secret" value={xAccessSecret} onChangeText={setXAccessSecret} secureTextEntry marginTop={10} />
                </>
              )}

              {isMeta && (
                <>
                  <ConfigField label="Facebook Page ID" value={facebookPageId} onChangeText={setFacebookPageId} />
                  <ConfigField label="Facebook Page Token" value={facebookToken} onChangeText={setFacebookToken} secureTextEntry marginTop={10} />
                  <ConfigField label="Instagram Business Account ID" value={instagramAccountId} onChangeText={setInstagramAccountId} marginTop={12} />
                  <ConfigField label="Instagram Access Token" value={instagramToken} onChangeText={setInstagramToken} secureTextEntry marginTop={10} />
                </>
              )}

              {platform === 'substack' && (
                <>
                  <ConfigField label="Publication Subdomain" value={substackPubId} onChangeText={setSubstackPubId} />
                  <ConfigField label="Session Cookie" value={substackCookie} onChangeText={setSubstackCookie} secureTextEntry marginTop={10} />
                </>
              )}
            </View>
          )}
        </KeyboardAwareScrollView>

        {hasChanges && isComplete && (
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <TouchableOpacity
              style={[styles.primaryButton, { backgroundColor: '#10B981' }]}
              onPress={() => void handleSaveManual()}
              disabled={isSaving}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Save size={16} color="#FFFFFF" />
                  <Text style={styles.primaryButtonText}>{t('settings.btnSaveCredentials', 'Save Credentials')}</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>
      <AppKeyboardToolbar />
    </>
  );
}

export function ChannelConfigModal({ visible, platform, settings, onClose, onSaved }: ChannelConfigModalProps) {
  if (!visible || !platform) return null;
  return <ChannelConfigContent platform={platform} settings={settings} onClose={onClose} onSaved={onSaved} />;
}

const styles = StyleSheet.create({
  rootContainer: {
    flex: 1,
    backgroundColor: '#111827',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1F2937',
  },
  headerCentered: {
    justifyContent: 'center',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#F9FAFB',
  },
  closeButton: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: '#1F2937',
  },
  body: {
    flex: 1,
  },
  bodyContent: {
    padding: 20,
    gap: 16,
  },
  statusCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  statusCardConnected: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderColor: 'rgba(16, 185, 129, 0.3)',
  },
  statusCardExpired: {
    backgroundColor: 'rgba(244, 63, 94, 0.1)',
    borderColor: 'rgba(244, 63, 94, 0.3)',
  },
  statusCardMissing: {
    backgroundColor: '#1F2937',
    borderColor: '#374151',
  },
  statusTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F9FAFB',
  },
  statusSub: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 2,
  },
  card: {
    backgroundColor: '#0B0F19',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#1F2937',
    padding: 16,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F9FAFB',
    marginBottom: 8,
  },
  primaryButton: {
    height: 48,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryButton: {
    height: 42,
    borderRadius: 10,
    backgroundColor: '#1F2937',
    borderWidth: 1,
    borderColor: '#374151',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    color: '#E5E7EB',
    fontSize: 13,
    fontWeight: '600',
  },
  disconnectButton: {
    marginTop: 12,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(244, 63, 94, 0.3)',
    backgroundColor: 'rgba(244, 63, 94, 0.08)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  disconnectText: {
    color: '#F43F5E',
    fontSize: 13,
    fontWeight: '600',
  },
  pageOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    marginTop: 8,
  },
  pageName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F9FAFB',
  },
  pageMeta: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 2,
  },
  reauthBox: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#1F2937',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  togglePill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#1F2937',
    borderWidth: 1,
    borderColor: '#374151',
  },
  togglePillActive: {
    backgroundColor: '#FF6719',
    borderColor: '#FF6719',
  },
  togglePillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#0B0F19',
    borderWidth: 1,
    borderColor: '#1F2937',
  },
  accordionTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#D1D5DB',
  },
  divider: {
    height: 1,
    backgroundColor: '#1F2937',
    marginVertical: 14,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#D1D5DB',
    marginBottom: 6,
  },
  fieldHint: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 4,
  },
  inputWrapper: {
    position: 'relative',
    justifyContent: 'center',
  },
  input: {
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#374151',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: '#F9FAFB',
    fontSize: 15,
  },
  inputWithEye: {
    paddingRight: 44,
  },
  eyeButton: {
    position: 'absolute',
    right: 12,
    padding: 4,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#1F2937',
    backgroundColor: '#111827',
  },
  guideHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  guidePortalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  guidePortalBtnText: {
    color: '#93C5FD',
    fontSize: 12,
    fontWeight: '700',
  },
  guideManualBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#2563EB',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  guideManualBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  guideStepsList: {
    gap: 8,
  },
  guideStepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  guideStepBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(59, 130, 246, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  guideStepBadgeText: {
    color: '#93C5FD',
    fontSize: 10,
    fontWeight: '800',
  },
  guideStepText: {
    flex: 1,
    color: '#D1D5DB',
    fontSize: 12,
    lineHeight: 17,
  },
  guideCopyables: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#1F2937',
    gap: 8,
  },
  guideCopyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#111827',
    borderWidth: 1,
    borderColor: '#1F2937',
    borderRadius: 10,
    padding: 9,
  },
  guideCopyLabel: {
    color: '#9CA3AF',
    fontSize: 10,
    fontWeight: '600',
  },
  guideCopyValue: {
    color: '#E5E7EB',
    fontSize: 11,
    fontFamily: 'monospace',
    marginTop: 2,
  },
  guideCopyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1F2937',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  guideCopyBtnText: {
    color: '#93C5FD',
    fontSize: 11,
    fontWeight: '700',
  },
});
