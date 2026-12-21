/**
 * ============================================================================
 * MOUNTAIN THRIFTS 2.0 — SUPABASE STORAGE SERVICE (product-images)
 * ============================================================================
 */

window.SupabaseStorage = (function () {
  const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
  const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

  function sanitizeSegment(str) {
    return String(str || "item")
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "") || "item";
  }

  function validateImageFile(file) {
    if (!file) throw new Error("No image file selected.");
    if (!ALLOWED_TYPES.includes(file.type)) {
      throw new Error("Only JPEG, PNG, WebP, or AVIF images are allowed.");
    }
    if (file.size > MAX_BYTES) {
      throw new Error("Image must be 5 MB or smaller.");
    }
  }

  function extractStoragePath(url) {
    if (!url || typeof url !== "string") return null;
    const bucket = window.SupabaseClient?.getBucketName() || "product-images";
    const marker = `/storage/v1/object/public/${bucket}/`;
    const idx = url.indexOf(marker);
    if (idx === -1) return null;
    return decodeURIComponent(url.slice(idx + marker.length).split("?")[0]);
  }

  async function uploadProductImage(file, category, productId, viewTag = "front") {
    validateImageFile(file);
    const client = window.SupabaseClient?.getClient();
    if (!client) throw new Error("Supabase is not configured.");

    const bucket = window.SupabaseClient.getBucketName();
    const ext =
      file.type === "image/png"
        ? "png"
        : file.type === "image/webp"
        ? "webp"
        : file.type === "image/avif"
        ? "avif"
        : "jpg";

    const safeCat = sanitizeSegment(category || "misc");
    const safeId = sanitizeSegment(productId || "product");
    const safeTag = sanitizeSegment(viewTag || "front");
    const path = `${safeCat}/${safeId}-${safeTag}-${Date.now()}.${ext}`;

    const { error } = await client.storage.from(bucket).upload(path, file, {
      cacheControl: "3600",
      upsert: false,
      contentType: file.type
    });

    if (error) {
      throw new Error(error.message || "Failed to upload product image.");
    }

    const { data } = client.storage.from(bucket).getPublicUrl(path);
    return {
      storagePath: path,
      publicUrl: data.publicUrl
    };
  }

  async function deleteProductImageByUrl(url) {
    const storagePath = extractStoragePath(url);
    if (!storagePath) return { deleted: false, reason: "Not a Supabase Storage bucket URL." };

    const client = window.SupabaseClient?.getClient();
    if (!client) throw new Error("Supabase is not configured.");
    const bucket = window.SupabaseClient.getBucketName();

    const { error } = await client.storage.from(bucket).remove([storagePath]);
    if (error) {
      throw new Error(error.message || "Failed to delete product image.");
    }
    return { deleted: true, storagePath };
  }

  return {
    validateImageFile,
    extractStoragePath,
    uploadProductImage,
    deleteProductImageByUrl
  };
})();
