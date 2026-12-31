// Give the user a file: a download on the web, the share sheet (Save to Files, WhatsApp…) in the Android app.
import { Capacitor } from '@capacitor/core';

const toBase64 = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1]);
  r.onerror = () => reject(new Error('Could not save the file. Try again.'));
  r.readAsDataURL(blob);
});

export async function saveFile(name, blob) {
  if (Capacitor.isNativePlatform()) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
    const { uri } = await Filesystem.writeFile({ path: name, data: await toBase64(blob), directory: Directory.Cache });
    try { await Share.share({ title: name, files: [uri] }); } catch (error) { if (!/cancel/i.test(error?.message || '')) throw error; }
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// Same, but a phone browser that can share files gets its share sheet instead of a download.
export async function shareFile(name, blob) {
  const file = new File([blob], name, { type: blob.type });
  if (!Capacitor.isNativePlatform() && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (error) { if (error?.name === 'AbortError') return; }
  }
  await saveFile(name, blob);
}
