import { ChannelConfigContent, type ChannelTarget } from '@/components/ChannelConfigModal';
import { ApiService } from '@/services/api.service';
import type { UserSettings } from '@/types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

export default function ChannelConfigScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const params = useLocalSearchParams<{ platform: ChannelTarget }>();
  const rawPlatform = params.platform;
  const platform: ChannelTarget | undefined =
    rawPlatform === 'facebook' || rawPlatform === 'instagram' ? 'meta' : rawPlatform;

  const { data: settings = null } = useQuery<UserSettings | null>({
    queryKey: ['settings'],
    queryFn: () => ApiService.getSettings({ verify: true }),
  });

  if (!platform) {
    return <View style={styles.container} />;
  }

  return (
    <View style={styles.container}>
      <ChannelConfigContent
        platform={platform}
        settings={settings}
        hideCloseButton={false}
        onSaved={(updated) => {
          queryClient.setQueryData(['settings'], updated);
          queryClient.invalidateQueries({ queryKey: ['settings'] });
        }}
        onClose={() => router.back()}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111827',
    overflow: 'hidden',
  },
});
