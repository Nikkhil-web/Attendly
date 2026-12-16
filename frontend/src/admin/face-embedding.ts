export const faceEmbeddingModel = {
  algorithmId: "intel-face-reidentification-retail-0095",
  modelVersion: "2023.0",
  dimension: 256,
  sidecarUrl: import.meta.env.VITE_FACE_SIDECAR_URL ?? "http://127.0.0.1:8765",
  sidecarToken: import.meta.env.VITE_FACE_SIDECAR_TOKEN ?? "",
} as const;

const targetPoints = [
  [0.31556875, 0.4615741071],
  [0.6826229167, 0.4615741071],
  [0.5002625, 0.6405053571],
  [0.349471875, 0.8246919643],
  [0.6534364583, 0.8246919643],
] as const;

type Point = { x: number; y: number };

function solve3(matrix: number[][], values: number[]) {
  const rows = matrix.map((row, index) => [...row, values[index]!]);
  for (let column = 0; column < 3; column++) {
    let pivot = column;
    for (let row = column + 1; row < 3; row++) if (Math.abs(rows[row]![column]!) > Math.abs(rows[pivot]![column]!)) pivot = row;
    [rows[column], rows[pivot]] = [rows[pivot]!, rows[column]!];
    const divisor = rows[column]![column]!;
    if (Math.abs(divisor) < 1e-9) throw new Error("Could not align the face landmarks.");
    for (let item = column; item < 4; item++) rows[column]![item] /= divisor;
    for (let row = 0; row < 3; row++) {
      if (row === column) continue;
      const factor = rows[row]![column]!;
      for (let item = column; item < 4; item++) rows[row]![item] -= factor * rows[column]![item]!;
    }
  }
  return rows.map((row) => row[3]!);
}

export function createAlignedFacePng(video: HTMLVideoElement, landmarks: Point[]) {
  if (landmarks.length < 478 || !video.videoWidth || !video.videoHeight) throw new Error("A complete face is required for alignment.");
  const source = [
    { x: (landmarks[33]!.x + landmarks[133]!.x) / 2, y: (landmarks[33]!.y + landmarks[133]!.y) / 2 },
    { x: (landmarks[362]!.x + landmarks[263]!.x) / 2, y: (landmarks[362]!.y + landmarks[263]!.y) / 2 },
    landmarks[1]!, landmarks[61]!, landmarks[291]!,
  ].map((point) => ({ x: point.x * video.videoWidth, y: point.y * video.videoHeight }));
  const destination = targetPoints.map(([x, y]) => ({ x: x * 128, y: y * 128 }));
  const normal = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const xValues = [0, 0, 0], yValues = [0, 0, 0];
  for (let index = 0; index < source.length; index++) {
    const { x, y } = source[index]!;
    const basis = [x, y, 1];
    for (let row = 0; row < 3; row++) {
      for (let column = 0; column < 3; column++) normal[row]![column] += basis[row]! * basis[column]!;
      xValues[row] += basis[row]! * destination[index]!.x;
      yValues[row] += basis[row]! * destination[index]!.y;
    }
  }
  const [a, c, e] = solve3(normal, xValues);
  const [b, d, f] = solve3(normal, yValues);
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Could not prepare the local face crop.");
  context.setTransform(a!, b!, c!, d!, e!, f!);
  context.drawImage(video, 0, 0);
  return canvas.toDataURL("image/png");
}

export async function generateFaceEmbedding(cropPngBase64: string) {
  if (faceEmbeddingModel.sidecarToken.length < 32) throw new Error("Local recognition is not configured. Follow the face model setup guide.");
  const sidecarUrl = new URL(faceEmbeddingModel.sidecarUrl);
  if (sidecarUrl.protocol !== "http:" || !["127.0.0.1", "localhost", "[::1]"].includes(sidecarUrl.hostname)) {
    throw new Error("For privacy, face crops can only be sent to a sidecar running on this computer.");
  }
  const response = await fetch(`${sidecarUrl.origin}/embed`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${faceEmbeddingModel.sidecarToken}` },
    body: JSON.stringify({ cropPngBase64 }),
  });
  if (!response.ok) throw new Error(response.status === 401 ? "The local recognition service token does not match. Check its setup." : "The local recognition model could not create an embedding. Check that the sidecar is running.");
  const result = await response.json() as { algorithmId: string; modelVersion: string; dimension: number; normalization: string; embedding: number[] };
  if (result.algorithmId !== faceEmbeddingModel.algorithmId || result.modelVersion !== faceEmbeddingModel.modelVersion || result.dimension !== faceEmbeddingModel.dimension || result.normalization !== "l2" || result.embedding.length !== faceEmbeddingModel.dimension || result.embedding.some((value) => !Number.isFinite(value))) {
    throw new Error("The local recognition service returned an incompatible embedding.");
  }
  const norm = Math.hypot(...result.embedding);
  if (!Number.isFinite(norm) || Math.abs(norm - 1) > 0.001) throw new Error("The local recognition service returned an invalid normalized embedding.");
  return result.embedding;
}

export function encodeEmbedding(embedding: number[]) {
  const bytes = new Uint8Array(embedding.length * 4);
  const view = new DataView(bytes.buffer);
  embedding.forEach((value, index) => view.setFloat32(index * 4, value, true));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
