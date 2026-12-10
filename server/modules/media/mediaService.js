const { env } = require('../../config/env');
const { requireSupabase } = require('../../config/supabase');
const { assertPropertyOwnership } = require('../properties/sellerPropertyService');

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB per photo
const MAX_IMAGES_PER_PROPERTY = 10;

function mediaError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.name = statusCode === 404 ? 'NotFoundError' : statusCode === 403 ? 'ForbiddenError' : 'ValidationError';
  return err;
}

function validateImageFiles(files, existingCount = 0) {
  if (!Array.isArray(files) || files.length === 0) {
    throw mediaError('Please select at least one image file to upload.');
  }

  if (existingCount + files.length > MAX_IMAGES_PER_PROPERTY) {
    throw mediaError(
      `A property can have at most ${MAX_IMAGES_PER_PROPERTY} images (currently ${existingCount}).`
    );
  }

  for (const file of files) {
    if (!ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
      throw mediaError(
        `Unsupported image format (${file.originalname || file.mimetype}). Use JPEG, PNG, or WebP.`
      );
    }
    if (file.size > MAX_IMAGE_BYTES) {
      throw mediaError(
        `Image "${file.originalname || 'file'}" exceeds the 5 MB per-image size limit.`
      );
    }
  }
}

function getExtensionFromMime(mime) {
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  return 'jpg';
}

/**
 * Uploads 1..N images to Supabase Storage and records them in `property_images`.
 */
async function uploadPropertyImages({ sellerId, propertyId, files }) {
  const db = requireSupabase({ admin: true });
  const property = await assertPropertyOwnership(db, propertyId, sellerId);
  const existingImages = Array.isArray(property.property_images) ? property.property_images : [];

  validateImageFiles(files, existingImages.length);

  const hasPrimaryAlready = existingImages.some((img) => img.is_primary);
  let nextOrder = existingImages.reduce((max, img) => Math.max(max, img.display_order || 0), -1) + 1;

  const insertedRows = [];

  for (let i = 0; i < files.length; i += 1) {
    const file = files[i];
    const ext = getExtensionFromMime(file.mimetype);
    const storagePath = `${sellerId}/${propertyId}/${Date.now()}-${i}.${ext}`;

    const { error: uploadError } = await db.storage
      .from(env.propertyBucket)
      .upload(storagePath, file.buffer, {
        contentType: file.mimetype,
        upsert: false,
      });

    if (uploadError) {
      const err = new Error(
        `Image upload failed: ${uploadError.message}. Ensure the "${env.propertyBucket}" bucket exists in Supabase Storage.`
      );
      err.statusCode = 502;
      throw err;
    }

    const { data: urlData } = db.storage.from(env.propertyBucket).getPublicUrl(storagePath);
    const imageUrl = urlData?.publicUrl || '';

    const { data: row, error: dbError } = await db
      .from('property_images')
      .insert({
        property_id: propertyId,
        storage_path: storagePath,
        image_url: imageUrl,
        display_order: nextOrder,
        is_primary: !hasPrimaryAlready && i === 0,
      })
      .select('*')
      .single();

    if (dbError) throw dbError;
    insertedRows.push(row);
    nextOrder += 1;
  }

  return insertedRows;
}

/**
 * Sets one image as the primary cover photo for a seller's property.
 */
async function setPrimaryImage({ sellerId, propertyId, imageId }) {
  const db = requireSupabase({ admin: true });
  const property = await assertPropertyOwnership(db, propertyId, sellerId);
  const target = (property.property_images || []).find((img) => img.id === imageId);

  if (!target) {
    throw mediaError('Image not found on this property.', 404);
  }

  const { error: resetError } = await db
    .from('property_images')
    .update({ is_primary: false })
    .eq('property_id', propertyId);
  if (resetError) throw resetError;

  const { data, error: setError } = await db
    .from('property_images')
    .update({ is_primary: true })
    .eq('id', imageId)
    .eq('property_id', propertyId)
    .select('*')
    .single();
  if (setError) throw setError;

  return data;
}

/**
 * Deletes an image from both Supabase Storage and `property_images`.
 */
async function deletePropertyImage({ sellerId, propertyId, imageId }) {
  const db = requireSupabase({ admin: true });
  const property = await assertPropertyOwnership(db, propertyId, sellerId);
  const images = property.property_images || [];
  const target = images.find((img) => img.id === imageId);

  if (!target) {
    throw mediaError('Image not found on this property.', 404);
  }

  if (target.storage_path) {
    await db.storage.from(env.propertyBucket).remove([target.storage_path]);
  }

  const { error: deleteErr } = await db
    .from('property_images')
    .delete()
    .eq('id', imageId)
    .eq('property_id', propertyId);

  if (deleteErr) throw deleteErr;

  // Promote next remaining image if the deleted one was primary
  if (target.is_primary) {
    const remaining = images.filter((img) => img.id !== imageId);
    if (remaining.length > 0) {
      await db
        .from('property_images')
        .update({ is_primary: true })
        .eq('id', remaining[0].id);
    }
  }

  return { deleted: true, id: imageId };
}

module.exports = {
  ALLOWED_IMAGE_TYPES,
  MAX_IMAGE_BYTES,
  MAX_IMAGES_PER_PROPERTY,
  validateImageFiles,
  uploadPropertyImages,
  setPrimaryImage,
  deletePropertyImage,
};
