import { createClient } from '@supabase/supabase-js';
import { Readable } from 'node:stream';

export default function createSupabaseStorageAdapter({ url, serviceRoleKey, bucketName }) {
  let validUrl = false;
  try {
    const parsed = new URL(url);
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(parsed.hostname);
    validUrl = parsed.protocol === 'https:' || (parsed.protocol === 'http:' && loopback);
  } catch {
    validUrl = false;
  }
  const isConfigured = Boolean(validUrl && serviceRoleKey && bucketName);
  const client = isConfigured
    ? createClient(url, serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      })
    : null;

  async function runStorageOperation(operation) {
    if (!client) throw new Error('Document storage is not configured.');
    const { error } = await operation();
    if (error) throw new Error('Document storage operation failed.');
  }

  return {
    isConfigured,
    upload({ objectKey, buffer, contentType }) {
      return runStorageOperation(() =>
        client.storage.from(bucketName).upload(objectKey, buffer, {
          contentType,
          upsert: false,
          cacheControl: '0',
        }),
      );
    },
    delete({ objectKey }) {
      return runStorageOperation(() => client.storage.from(bucketName).remove([objectKey]));
    },
    async download({ objectKey }) {
      if (!client) throw new Error('Document storage is not configured.');
      const { data, error } = await client.storage.from(bucketName).download(objectKey);
      if (error || !data) throw new Error('Document storage operation failed.');
      return {
        stream: Readable.fromWeb(data.stream()),
        contentType: data.type,
        sizeBytes: data.size,
      };
    },
  };
}
