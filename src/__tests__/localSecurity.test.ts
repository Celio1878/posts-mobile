import { describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';

const SRC_ROOT = path.resolve(import.meta.dir, '..');

function walkFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__') continue;
      out.push(...walkFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

describe('Local-First Security & Zero Cloud Dependency Guard', () => {
  test('src/ contains zero Firebase, RevenueCat, OAuth SDK, or AWS API Gateway references', () => {
    const forbidden = [
      'firebase',
      'react-native-purchases',
      '@react-native-google-signin',
      'expo-apple-authentication',
      'execute-api',
      'amazonaws.com',
    ];
    const files = walkFiles(SRC_ROOT);
    const violations: string[] = [];

    for (const file of files) {
      const content = fs.readFileSync(file, 'utf8');
      for (const term of forbidden) {
        if (content.includes(term)) {
          violations.push(`${path.relative(SRC_ROOT, file)}: matched "${term}"`);
        }
      }
    }

    expect(violations).toEqual([]);
  });

  test('maskCredentialsForUi strips meta_pages[].access_token and Substack parser handles cURL & marks', async () => {
    const { maskCredentialsForUi } = await import('@/storage/credentialStore');
    const { parseSubstackSessionInput, htmlToProseMirrorJson } = await import('@/publishers/substack');

    const masked = maskCredentialsForUi({
      facebook_access_token: 'fb-raw-secret',
      meta_pages: [
        {
          id: 'pg_1',
          name: 'Aldeon',
          access_token: 'RAW_PAGE_TOKEN_SECRET',
          has_instagram: true,
          instagram_id: 'ig_1',
          instagram_username: 'aldeon',
        },
      ],
    });
    expect(JSON.stringify(masked)).not.toContain('RAW_PAGE_TOKEN_SECRET');
    expect(JSON.stringify(masked)).not.toContain('fb-raw-secret');

    const parsed = parseSubstackSessionInput(
      "curl 'https://aldeon.substack.com' -H 'user-agent: Mozilla/5.0 MobileTest' -b 'connect.sid=s%3Ac1; substack.sid=s%3As2'"
    );
    expect(parsed.cookie).toBe('s%3As2');
    expect(parsed.connectSid).toBe('s%3Ac1');
    expect(parsed.userAgent).toBe('Mozilla/5.0 MobileTest');

    const doc = htmlToProseMirrorJson('<h2>Heading</h2><p>Hi <strong>bold</strong></p><ul><li>Item</li></ul>');
    const content = doc.content as Array<{ type: string }>;
    expect(content.map((n) => n.type)).toEqual(['heading', 'paragraph', 'bullet_list']);
  });

  test('assertValidAsciiSecret rejects masked and non-ASCII values while cleaning cURL invisibles', async () => {
    const { assertValidAsciiSecret, parseSubstackSessionInput } = await import('@/publishers/substack');

    const cleanedCurl = parseSubstackSessionInput(
      "curl 'https://aldeon.substack.com' -H 'user-agent: Mozilla/5.0 Café\u200b' -b 'substack.sid=“s%3Aok”'"
    );
    expect(cleanedCurl.cookie).toBe('s%3Aok');
    expect(cleanedCurl.userAgent).toBe('Mozilla/5.0 Caf');
    expect(assertValidAsciiSecret('\u200btok_ok\ufeff', 'Token')).toBe('tok_ok');
    expect(() => assertValidAsciiSecret('●●●●●●●●', 'Substack cookie')).toThrow(/masked/i);
    expect(() => assertValidAsciiSecret('bad_é_tok', 'Substack cookie')).toThrow(/non-ASCII/i);
  });
});
