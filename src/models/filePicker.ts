import { File } from 'expo-file-system';

export async function pickSingleFileSafely(): Promise<File | null> {
  try {
    const picked = await File.pickFileAsync({ multipleFiles: false });
    if (picked.canceled || !picked.result) {
      return null;
    }
    return picked.result;
  } catch (err) {
    const msg = err instanceof Error ? err.message.toLowerCase() : '';
    if (msg.includes('cancel') || msg.includes('abort')) {
      return null;
    }
    throw err;
  }
}
