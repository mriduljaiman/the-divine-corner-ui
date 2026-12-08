// Finds tables in the camera picture for "View on your table" (Stand on table template).
// MediaPipe object detector (EfficientDet-Lite0 int8, 4.6MB, COCO "dining table") on the CPU (wasm).
// Tested: the int8 model finds nothing with the GPU delegate, and the CPU gives the same result on
// every phone, so the CPU it is; it runs a few times a second, never per video frame.
// Loaded from the CDN only when a customer opens the table view, then kept for the visit
// (and by the service worker for later visits).
const VERSION = '1.2.3';
const BASE = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VERSION}`;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/int8/1/efficientdet_lite0.tflite';

let pending = null;
let mode = 'VIDEO';

const options = (delegate) => ({
  baseOptions: { modelAssetPath: MODEL, delegate },
  runningMode: 'VIDEO',
  // tables score low in COCO models: a real table in a test frame scored 0.21, the best wrong box 0.11
  scoreThreshold: 0.18,
  maxResults: 3,
  categoryAllowlist: ['dining table'],
});

export function loadTableDetector() {
  if (pending) return pending;
  pending = (async () => {
    const vision = await import(/* webpackIgnore: true */ `${BASE}/vision_bundle.mjs`);
    const files = await vision.FilesetResolver.forVisionTasks(`${BASE}/wasm`);
    mode = 'VIDEO';
    return vision.ObjectDetector.createFromOptions(files, options('CPU'));
  })();
  pending.catch(() => { pending = null; });
  return pending;
}

async function useMode(detector, want) {
  if (mode === want) return;
  await detector.setOptions({ runningMode: want });
  mode = want;
}

/** Biggest, surest table in a result, as { x, y, w, h } in source pixels, or null. */
function best(result, srcW) {
  let pick = null;
  let bestScore = 0;
  for (const d of result?.detections || []) {
    const b = d.boundingBox;
    if (!b || b.width < srcW * 0.12) continue; // tiny boxes are noise
    const score = (d.categories?.[0]?.score || 0) * Math.sqrt(b.width * b.height);
    if (score > bestScore) { bestScore = score; pick = { x: b.originX, y: b.originY, w: b.width, h: b.height }; }
  }
  return pick;
}

export async function findTableInVideo(detector, video, now) {
  await useMode(detector, 'VIDEO');
  return best(detector.detectForVideo(video, now), video.videoWidth);
}

export async function findTableInImage(detector, img) {
  await useMode(detector, 'IMAGE');
  return best(detector.detect(img), img.naturalWidth);
}
