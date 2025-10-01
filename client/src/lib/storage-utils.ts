import { supabase } from './supabase';

export interface UploadResult {
  path: string;
  url: string | null;
  error: Error | null;
}

/**
 * Upload a file to Supabase Storage
 * @param bucket - Storage bucket name
 * @param path - File path within the bucket
 * @param file - File to upload
 * @param options - Upload options (upsert, etc.)
 */
export async function uploadFile(
  bucket: string,
  path: string,
  file: File | Blob,
  options: { upsert?: boolean } = {}
): Promise<UploadResult> {
  try {
    const { data, error } = await supabase.storage
      .from(bucket)
      .upload(path, file, {
        cacheControl: '3600',
        upsert: options.upsert ?? true,
      });

    if (error) {
      return { path: '', url: null, error };
    }

    // Get public URL or signed URL
    const { data: urlData } = supabase.storage
      .from(bucket)
      .getPublicUrl(data.path);

    return {
      path: data.path,
      url: urlData.publicUrl,
      error: null,
    };
  } catch (error) {
    return {
      path: '',
      url: null,
      error: error as Error,
    };
  }
}

/**
 * Create a signed URL for uploading a file
 * Useful for direct client-side uploads
 */
export async function createSignedUploadUrl(
  bucket: string,
  path: string,
  expiresIn: number = 3600 // 1 hour default
): Promise<{ signedUrl: string | null; error: Error | null }> {
  try {
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUploadUrl(path);

    if (error) {
      return { signedUrl: null, error };
    }

    return { signedUrl: data.signedUrl, error: null };
  } catch (error) {
    return { signedUrl: null, error: error as Error };
  }
}

/**
 * Upload file to a signed upload URL
 */
export async function uploadToSignedUrl(
  signedUrl: string,
  file: File | Blob
): Promise<{ success: boolean; error: Error | null }> {
  try {
    const response = await fetch(signedUrl, {
      method: 'PUT',
      body: file,
      headers: {
        'Content-Type': file.type,
      },
    });

    if (!response.ok) {
      throw new Error(`Upload failed: ${response.statusText}`);
    }

    return { success: true, error: null };
  } catch (error) {
    return { success: false, error: error as Error };
  }
}

/**
 * Get a signed URL for reading/downloading a file
 * @param bucket - Storage bucket name
 * @param path - File path within the bucket
 * @param expiresIn - URL expiration time in seconds (default 1 hour)
 */
export async function getSignedUrl(
  bucket: string,
  path: string,
  expiresIn: number = 3600
): Promise<{ url: string | null; error: Error | null }> {
  try {
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(path, expiresIn);

    if (error) {
      return { url: null, error };
    }

    return { url: data.signedUrl, error: null };
  } catch (error) {
    return { url: null, error: error as Error };
  }
}

/**
 * Get public URL for a file (works only for public buckets)
 */
export function getPublicUrl(bucket: string, path: string): string {
  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

/**
 * Delete a file from storage
 */
export async function deleteFile(
  bucket: string,
  path: string
): Promise<{ success: boolean; error: Error | null }> {
  try {
    const { error } = await supabase.storage.from(bucket).remove([path]);

    if (error) {
      return { success: false, error };
    }

    return { success: true, error: null };
  } catch (error) {
    return { success: false, error: error as Error };
  }
}

/**
 * List files in a bucket directory
 */
export async function listFiles(
  bucket: string,
  path: string = ''
): Promise<{ files: any[]; error: Error | null }> {
  try {
    const { data, error } = await supabase.storage.from(bucket).list(path);

    if (error) {
      return { files: [], error };
    }

    return { files: data || [], error: null };
  } catch (error) {
    return { files: [], error: error as Error };
  }
}

// Avatar-specific helpers
export const avatarStorage = {
  /**
   * Upload user avatar
   * @param userId - User ID
   * @param file - Image file
   */
  async upload(userId: string, file: File): Promise<UploadResult> {
    const extension = file.name.split('.').pop();
    const path = `avatars/${userId}.${extension}`;
    return uploadFile('avatars', path, file, { upsert: true });
  },

  /**
   * Get signed URL for user avatar
   */
  async getSignedUrl(userId: string, extension: string = 'jpg'): Promise<{ url: string | null; error: Error | null }> {
    const path = `avatars/${userId}.${extension}`;
    return getSignedUrl('avatars', path, 86400); // 24 hours
  },

  /**
   * Delete user avatar
   */
  async delete(userId: string, extension: string = 'jpg'): Promise<{ success: boolean; error: Error | null }> {
    const path = `avatars/${userId}.${extension}`;
    return deleteFile('avatars', path);
  },
};

// Video-specific helpers
export const videoStorage = {
  /**
   * Upload training video
   * @param videoId - Unique video ID
   * @param file - Video file
   */
  async upload(videoId: string, file: File): Promise<UploadResult> {
    const extension = file.name.split('.').pop();
    const path = `training-videos/${videoId}.${extension}`;
    return uploadFile('training-videos', path, file, { upsert: false });
  },

  /**
   * Get signed URL for video playback
   */
  async getSignedUrl(videoPath: string, expiresIn: number = 3600): Promise<{ url: string | null; error: Error | null }> {
    return getSignedUrl('training-videos', videoPath, expiresIn);
  },

  /**
   * Create signed upload URL for admin video upload
   */
  async createUploadUrl(videoId: string, extension: string): Promise<{ signedUrl: string | null; error: Error | null }> {
    const path = `training-videos/${videoId}.${extension}`;
    return createSignedUploadUrl('training-videos', path, 3600);
  },

  /**
   * Delete training video
   */
  async delete(videoPath: string): Promise<{ success: boolean; error: Error | null }> {
    return deleteFile('training-videos', videoPath);
  },
};

// Helper to validate file types
export function validateImageFile(file: File): { valid: boolean; error: string | null } {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
  const maxSize = 2 * 1024 * 1024; // 2MB

  if (!allowedTypes.includes(file.type)) {
    return {
      valid: false,
      error: 'Invalid file type. Please upload a JPG, PNG, or WebP image.',
    };
  }

  if (file.size > maxSize) {
    return {
      valid: false,
      error: 'File too large. Maximum size is 2MB.',
    };
  }

  return { valid: true, error: null };
}

export function validateVideoFile(file: File): { valid: boolean; error: string | null } {
  const allowedTypes = ['video/mp4', 'video/webm'];
  const maxSize = 500 * 1024 * 1024; // 500MB

  if (!allowedTypes.includes(file.type)) {
    return {
      valid: false,
      error: 'Invalid file type. Please upload an MP4 or WebM video.',
    };
  }

  if (file.size > maxSize) {
    return {
      valid: false,
      error: 'File too large. Maximum size is 500MB.',
    };
  }

  return { valid: true, error: null };
}
