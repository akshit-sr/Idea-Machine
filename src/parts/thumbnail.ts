const W = 640;
const H = 360;

/** The largest 16:9 area in the middle of a picture, which is what YouTube shows. */
export function middleCrop(width: number, height: number) {
  const w = Math.min(width, (height * W) / H);
  const h = (w * H) / W;
  return { x: (width - w) / 2, y: (height - h) / 2, w, h };
}

/** Shrinks a picture for the preview. It stays in this browser; nothing is uploaded. */
export async function readThumbnail(file: File): Promise<string> {
  const picture = await createImageBitmap(file);
  const { x, y, w, h } = middleCrop(picture.width, picture.height);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext("2d")!;
  g.fillStyle = "#fff"; // see-through pictures would otherwise turn black
  g.fillRect(0, 0, W, H);
  g.imageSmoothingQuality = "high";
  g.drawImage(picture, x, y, w, h, 0, 0, W, H);
  picture.close();
  return canvas.toDataURL("image/jpeg", 0.82);
}
