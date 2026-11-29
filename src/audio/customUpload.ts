export const CUSTOM_MAX_BYTES = 5 * 1024 * 1024;
export const CUSTOM_MAX_SECONDS = 5;

/** Inspect the local file before decoding or replacing the active sound. */
export function checkCustomFile(file: File): Promise<void> {
  if (file.size === 0) return Promise.reject(new Error('This file is empty. Choose a short audio clip.'));
  if (file.size > CUSTOM_MAX_BYTES) return Promise.reject(new Error('File is too large. Choose a clip no larger than 5 MB.'));
  if (!file.type.startsWith('audio/') && !/\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(file.name)) {
    return Promise.reject(new Error('Choose an audio file your browser supports, such as MP3, WAV, OGG or M4A.'));
  }
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const audio = document.createElement('audio');
    let settled = false;
    const timer = window.setTimeout(() => finish('Could not read this audio file. Try a different format.'), 10000);
    function finish(error?: string) {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      audio.onloadedmetadata = null; audio.onloadeddata = null; audio.onerror = null;
      audio.removeAttribute('src'); audio.load(); URL.revokeObjectURL(url);
      if (error) reject(new Error(error)); else resolve();
    }
    audio.preload = 'auto';
    audio.onloadedmetadata = () => {
      if (!Number.isFinite(audio.duration) || audio.duration <= 0) finish('Could not determine the clip duration. Try a different file.');
      else if (audio.duration > CUSTOM_MAX_SECONDS + .0001) finish('Clip is too long. Choose audio that is 5 seconds or shorter.');
    };
    audio.onloadeddata = () => {
      if (!Number.isFinite(audio.duration) || audio.duration <= 0) finish('Could not determine the clip duration. Try a different file.');
      else if (audio.duration > CUSTOM_MAX_SECONDS + .0001) finish('Clip is too long. Choose audio that is 5 seconds or shorter.');
      else finish();
    };
    audio.onerror = () => finish('This file could not be played. Try a supported audio format.');
    audio.src = url;
    audio.load();
  });
}
