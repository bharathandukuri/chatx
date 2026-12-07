/**
 * Computes a lowercase hex SHA-256 digest of a browser File via WebCrypto.
 * Returns null cleanly when WebCrypto SubtleCrypto is unavailable.
 */
export async function computeFileSha256(file: File): Promise<string | null> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return null;

  try {
    const buffer = await file.arrayBuffer();
    const digest = await subtle.digest("SHA-256", buffer);
    const bytes = new Uint8Array(digest);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  } catch {
    return null;
  }
}
