// Key landmarks for the left eye (iris and eyelids)
const LEFT_EYE_IRIS = [474, 475, 476, 477];
const LEFT_EYE_TOP = 386;
const LEFT_EYE_BOTTOM = 374;
const LEFT_EYE_LEFT = 263;
const LEFT_EYE_RIGHT = 362;

// Interface for MediaPipe FaceMesh results
interface FaceMeshResults {
  multiFaceLandmarks: { x: number; y: number; z: number }[][];
  image: any;
}

/**
 * Extracts a simplified pupil metric.
 * Since webcams cannot see the actual pupil hole clearly, we use a hybrid approach:
 * 1. Use MediaPipe to find the eye region.
 * 2. Crop the video frame to the eye region.
 * 3. Apply a binary threshold to find the darkest pixels (the pupil + dark iris).
 * 
 * @param video Video HTML element
 * @param results MediaPipe results
 * @param threshold Grayscale threshold (0-255)
 * @returns number (count of dark pixels)
 */
export const calculatePupilMetric = (
  video: HTMLVideoElement,
  results: FaceMeshResults,
  threshold: number
): { area: number; processedImage: string | null } => {
  if (!results.multiFaceLandmarks || results.multiFaceLandmarks.length === 0) {
    return { area: 0, processedImage: null };
  }

  const landmarks = results.multiFaceLandmarks[0];
  const width = video.videoWidth;
  const height = video.videoHeight;

  // Get bounding box of the eye
  let minX = width, minY = height, maxX = 0, maxY = 0;
  
  // Include iris and surrounding eye points for the crop
  const eyePoints = [...LEFT_EYE_IRIS, LEFT_EYE_TOP, LEFT_EYE_BOTTOM, LEFT_EYE_LEFT, LEFT_EYE_RIGHT];
  
  eyePoints.forEach(index => {
    const pt = landmarks[index];
    const x = pt.x * width;
    const y = pt.y * height;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  });

  // Add padding
  const padding = 5;
  minX = Math.max(0, minX - padding);
  minY = Math.max(0, minY - padding);
  maxX = Math.min(width, maxX + padding);
  maxY = Math.min(height, maxY + padding);
  
  const cropWidth = maxX - minX;
  const cropHeight = maxY - minY;

  if (cropWidth <= 0 || cropHeight <= 0) return { area: 0, processedImage: null };

  // Create an offscreen canvas to process the eye
  const canvas = document.createElement('canvas');
  canvas.width = cropWidth;
  canvas.height = cropHeight;
  const ctx = canvas.getContext('2d');
  
  if (!ctx) return { area: 0, processedImage: null };

  // Draw the cropped eye region
  ctx.drawImage(video, minX, minY, cropWidth, cropHeight, 0, 0, cropWidth, cropHeight);
  
  // Get pixel data
  const frameData = ctx.getImageData(0, 0, cropWidth, cropHeight);
  const data = frameData.data;
  let darkPixelCount = 0;

  // Simple thresholding
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    
    // Convert to grayscale using luminance formula
    const gray = 0.299 * r + 0.587 * g + 0.114 * b;
    
    if (gray < threshold) {
      darkPixelCount++;
      // Visualization: turn detected pupil pixels red
      data[i] = 255;
      data[i+1] = 0;
      data[i+2] = 0;
    }
  }

  // Put modified data back for visualization
  ctx.putImageData(frameData, 0, 0);

  return { 
    area: darkPixelCount, 
    processedImage: canvas.toDataURL() 
  };
};