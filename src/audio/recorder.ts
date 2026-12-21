export interface Recording {
  blob: Blob;
  mimeType: string;
  durationSec: number;
}

export interface Recorder {
  stop(): Promise<Recording>;
}

function pickMimeType(): string {
  const types = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus', 'audio/mp4'];
  return types.find((t) => MediaRecorder.isTypeSupported(t)) ?? '';
}

/** Records a media stream until `stop()` is called. */
export function startRecording(stream: MediaStream): Recorder {
  const mimeType = pickMimeType();
  const rec = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  const chunks: Blob[] = [];
  const startedAt = performance.now();
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  rec.start(1000);
  return {
    stop: () =>
      new Promise((resolve) => {
        rec.onstop = () =>
          resolve({
            blob: new Blob(chunks, { type: rec.mimeType }),
            mimeType: rec.mimeType,
            durationSec: (performance.now() - startedAt) / 1000,
          });
        rec.stop();
      }),
  };
}
