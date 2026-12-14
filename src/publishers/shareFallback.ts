import * as Clipboard from 'expo-clipboard';
import * as Sharing from 'expo-sharing';
import { Share } from 'react-native';

export async function copyCaptionAndShare(params: {
  text: string;
  localImageUri?: string;
}): Promise<void> {
  await Clipboard.setStringAsync(params.text);
  if (params.localImageUri && (await Sharing.isAvailableAsync())) {
    await Sharing.shareAsync(params.localImageUri, {
      dialogTitle: 'Share Cover Image (Caption Copied)',
    });
    return;
  }
  await Share.share({ message: params.text });
}
