import { createClient } from '@supabase/supabase-js';

export default function createSupabaseStorageAdapter({ url, serviceRoleKey, bucketName }) {
  const isConfigured = Boolean(url && serviceRoleKey && bucketName);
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
  };
}