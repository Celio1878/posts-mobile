import type { LocalAppSettings } from '@/storage/localDatabase';
import type { LocalCredentials } from '@/storage/credentialStore';

export async function resolvePublicImageUrlForInstagram(params: {
  publicImageUrl?: string;
  localImageUri?: string;
  appSettings: LocalAppSettings;
  creds: LocalCredentials;
}): Promise<string> {
  if (params.publicImageUrl && params.publicImageUrl.startsWith('https://')) {
    return params.publicImageUrl.trim();
  }
  if (!params.localImageUri) {
    throw new Error('Instagram requires a public HTTPS image URL or a configured free image host (Cloudinary/ImgBB).');
  }

  if (
    params.appSettings.image_host_provider === 'cloudinary' &&
    params.appSettings.cloudinary_cloud_name &&
    params.appSettings.cloudinary_upload_preset
  ) {
    const form = new FormData();
    form.append('file', {
      uri: params.localImageUri,
      name: 'cover.png',
      type: 'image/png',
    } as unknown as Blob);
    form.append('upload_preset', params.appSettings.cloudinary_upload_preset);
    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(params.appSettings.cloudinary_cloud_name)}/image/upload`,
      { method: 'POST', body: form as never }
    );
    if (!res.ok) {
      throw new Error(`Cloudinary upload failed (${res.status})`);
    }
    const data = (await res.json()) as { secure_url?: string };
    if (!data.secure_url) throw new Error('Cloudinary did not return secure_url');
    return data.secure_url;
  }

  if (params.appSettings.image_host_provider === 'imgbb' && params.creds.imgbb_api_key) {
    const form = new FormData();
    form.append('image', {
      uri: params.localImageUri,
      name: 'cover.png',
      type: 'image/png',
    } as unknown as Blob);
    const res = await fetch(
      `https://api.imgbb.com/1/upload?key=${encodeURIComponent(params.creds.imgbb_api_key)}`,
      { method: 'POST', body: form as never }
    );
    if (!res.ok) {
      throw new Error(`ImgBB upload failed (${res.status})`);
    }
    const data = (await res.json()) as { data?: { url?: string } };
    if (!data.data?.url) throw new Error('ImgBB did not return image URL');
    return data.data.url;
  }

  throw new Error(
    'Instagram Graph API requires a public HTTPS image URL or Cloudinary/ImgBB configured in Settings. Use "Save & Share to Instagram" instead.'
  );
}
