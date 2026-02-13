import { createClient } from './client'

const BUCKET_NAME = 'product-photos'

// ============================================
// UPLOAD FUNCTIONS
// ============================================

export async function uploadProductPhoto(
  file: File,
  productId: string,
  orgId: string
): Promise<{ url: string | null; error: string | null }> {
  const supabase = createClient()

  // Generate unique filename
  const fileExt = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  const fileName = `${orgId}/${productId}-${Date.now()}.${fileExt}`

  // Upload to Supabase Storage
  const { data, error } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(fileName, file, {
      cacheControl: '3600',
      upsert: true,
    })

  if (error) {
    console.error('Upload error:', error)
    return { url: null, error: error.message }
  }

  // Get public URL
  const { data: urlData } = supabase.storage
    .from(BUCKET_NAME)
    .getPublicUrl(data.path)

  return { url: urlData.publicUrl, error: null }
}

export async function deleteProductPhoto(
  photoUrl: string,
  orgId: string
): Promise<{ success: boolean; error: string | null }> {
  const supabase = createClient()

  // Extract file path from URL
  const urlParts = photoUrl.split(`${BUCKET_NAME}/`)
  if (urlParts.length < 2) {
    return { success: false, error: 'Invalid photo URL' }
  }

  const filePath = urlParts[1]

  // Verify the file belongs to this org
  if (!filePath.startsWith(orgId)) {
    return { success: false, error: 'Unauthorized' }
  }

  const { error } = await supabase.storage
    .from(BUCKET_NAME)
    .remove([filePath])

  if (error) {
    return { success: false, error: error.message }
  }

  return { success: true, error: null }
}

// ============================================
// VALIDATION
// ============================================

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
const MAX_SIZE = 5 * 1024 * 1024 // 5MB

export function validateImageFile(file: File): { valid: boolean; error: string | null } {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return { 
      valid: false, 
      error: 'Please upload a JPG, PNG, WebP, or GIF image' 
    }
  }

  if (file.size > MAX_SIZE) {
    return { 
      valid: false, 
      error: 'Image must be less than 5MB' 
    }
  }

  return { valid: true, error: null }
}

