import { VideoAnalysisResult } from '../types';

/**
 * Client-side media validator & optimizer for ESP32-S3 hologram display compatibility
 * Analyzes resolution, aspect ratio, duration, and container
 */
export async function analyzeVideoFile(file: File): Promise<VideoAnalysisResult> {
  return new Promise((resolve) => {
    // Image validation
    if (file.type.startsWith('image/')) {
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(objectUrl);
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        const recommendations: string[] = [];

        if (w === 320 && h === 240) {
          recommendations.push('Resolusi 320×240 px sudah sesuai standar layar perangkat.');
        } else {
          recommendations.push(
            `Resolusi gambar ${w}×${h} px. Anda dapat mengoptimalkan ke ukuran 320×240 px secara otomatis atau menampilkannya langsung.`
          );
        }

        resolve({
          valid: true,
          width: w,
          height: h,
          duration: 25,
          fileSize: file.size,
          codec: file.type.includes('png') ? 'PNG' : file.type.includes('webp') ? 'WebP' : 'JPEG',
          fps: 0,
          recommendations,
          isDirectPlayable: w <= 1280 && h <= 1280,
        });
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve({
          valid: false,
          width: 0,
          height: 0,
          duration: 0,
          fileSize: file.size,
          codec: 'Tidak Dikenali',
          fps: 0,
          recommendations: ['File gambar tidak dapat dibaca oleh browser.'],
          isDirectPlayable: false,
        });
      };
      img.src = objectUrl;
      return;
    }

    // Video validation
    const video = document.createElement('video');
    video.preload = 'metadata';
    const objectUrl = URL.createObjectURL(file);

    video.onloadedmetadata = () => {
      URL.revokeObjectURL(objectUrl);
      const w = video.videoWidth;
      const h = video.videoHeight;
      const dur = Math.max(1, Math.round(video.duration || 0));
      const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
      const isMp4 = file.type === 'video/mp4' || file.name.toLowerCase().endsWith('.mp4');

      const recommendations: string[] = [];
      let isDirectPlayable = true;

      if (!isMp4) {
        recommendations.push('Disarankan menggunakan format video MP4 (H.264) agar kompatibel dengan perangkat.');
        isDirectPlayable = false;
      }

      if (w > 320 || h > 240) {
        recommendations.push(
          `Resolusi video ${w}×${h} px. Layar perangkat menggunakan target dasar 320×240 px (4:3).`
        );
        if (w > 1920 || h > 1080) {
          isDirectPlayable = false;
        }
      } else {
        recommendations.push('Resolusi video 320×240 px optimal untuk perangkat.');
      }

      if (dur > 120) {
        recommendations.push(`Durasi ${dur} detik cukup panjang; durasi singkat (15–60 detik) lebih disarankan.`);
      } else {
        recommendations.push(`Durasi video ${dur} detik siap ditayangkan.`);
      }

      if (file.size > 15 * 1024 * 1024) {
        recommendations.push(`Ukuran file (${sizeMb} MB) cukup besar untuk memori perangkat.`);
      }

      resolve({
        valid: true,
        width: w,
        height: h,
        duration: dur,
        fileSize: file.size,
        codec: isMp4 ? 'MP4 H.264' : file.type || 'Video',
        fps: 18,
        recommendations,
        isDirectPlayable,
      });
    };

    video.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve({
        valid: false,
        width: 0,
        height: 0,
        duration: 0,
        fileSize: file.size,
        codec: 'Tidak Valid',
        fps: 0,
        recommendations: ['File video tidak dapat diputar. Pastikan menggunakan format MP4 H.264 standar.'],
        isDirectPlayable: false,
      });
    };

    video.src = objectUrl;
  });
}

/**
 * Automatically optimize/resize an image file in-browser to 320x240 (4:3) on a deep black hologram canvas
 * so teachers never have to manually resize images externally.
 */
export async function optimizeImageForHologram(file: File, targetW = 320, targetH = 240): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }

      // Pure black background for hologram projection
      ctx.fillStyle = '#030810';
      ctx.fillRect(0, 0, targetW, targetH);

      // Fit image proportionally inside 320x240
      const scale = Math.min(targetW / img.naturalWidth, targetH / img.naturalHeight);
      const drawW = Math.round(img.naturalWidth * scale);
      const drawH = Math.round(img.naturalHeight * scale);
      const offsetX = Math.round((targetW - drawW) / 2);
      const offsetY = Math.round((targetH - drawH) / 2);

      ctx.drawImage(img, offsetX, offsetY, drawW, drawH);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          const cleanName = file.name.replace(/\.[^/.]+$/, '') + '_320x240.jpg';
          const optimizedFile = new File([blob], cleanName, { type: 'image/jpeg' });
          resolve(optimizedFile);
        },
        'image/jpeg',
        0.92
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Gagal memproses gambar'));
    };
    img.src = objectUrl;
  });
}

/**
 * Generate a thumbnail preview image (data URL) from an uploaded video or image file
 */
export async function generateMediaThumbnail(file: File): Promise<string> {
  return new Promise((resolve) => {
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
      return;
    }

    if (!file.type.startsWith('video/') && !file.name.toLowerCase().endsWith('.mp4')) {
      resolve('');
      return;
    }

    const video = document.createElement('video');
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;
    const objectUrl = URL.createObjectURL(file);
    video.src = objectUrl;

    let resolved = false;
    const cleanUpAndResolve = (url: string) => {
      if (resolved) return;
      resolved = true;
      try {
        URL.revokeObjectURL(objectUrl);
      } catch {}
      resolve(url);
    };

    const timeoutId = setTimeout(() => {
      cleanUpAndResolve('');
    }, 4000);

    video.onloadeddata = () => {
      const seekTarget = Math.min(1.0, (video.duration || 1) * 0.25);
      video.currentTime = seekTarget;
    };

    video.onseeked = () => {
      clearTimeout(timeoutId);
      try {
        const vw = video.videoWidth || 320;
        const vh = video.videoHeight || 240;
        const targetW = 320;
        const targetH = Math.round((vh / vw) * targetW) || 240;

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, targetW, targetH);
          const thumbUrl = canvas.toDataURL('image/jpeg', 0.85);
          cleanUpAndResolve(thumbUrl);
          return;
        }
      } catch (e) {
        console.warn('Canvas thumbnail capture error', e);
      }
      cleanUpAndResolve('');
    };

    video.onerror = () => {
      clearTimeout(timeoutId);
      cleanUpAndResolve('');
    };
  });
}
