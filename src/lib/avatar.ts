import { supabase } from "./supabase";

const SIZE = 256; // small square JPEG: loads fast on the map and in cards

// Crop the picked photo to a centred square, shrink it, upload it as <user id>.jpg, save its link.
export async function uploadAvatar(userId: string, file: File) {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  canvas
    .getContext("2d")!
    .drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't read that picture"))), "image/jpeg", 0.85),
  );

  const path = `${userId}.jpg`;
  const up = await supabase.storage.from("avatars").upload(path, blob, { upsert: true, contentType: "image/jpeg" });
  if (up.error) throw up.error;
  // ?v= makes phones show the new picture instead of a cached old one.
  const url = `${supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
  const saved = await supabase.from("profiles").update({ avatar_url: url }).eq("id", userId);
  if (saved.error) throw saved.error;
}
