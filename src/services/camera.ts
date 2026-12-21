export class CameraError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CameraError";
  }
}

export async function startCamera(video: HTMLVideoElement): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new CameraError("La cámara no está disponible. Puedes elegir una foto del dispositivo.");
  }

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: "environment" },
      audio: false,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "NotAllowedError") {
      throw new CameraError("Permite el acceso a la cámara o elige una foto del dispositivo.");
    }
    if (error instanceof DOMException && error.name === "NotFoundError") {
      throw new CameraError("No se encontró una cámara disponible. Puedes elegir una foto.");
    }
    if (error instanceof DOMException && error.name === "NotReadableError") {
      throw new CameraError("La cámara está ocupada por otra aplicación. Puedes elegir una foto.");
    }
    throw new CameraError("No se pudo abrir la cámara. Puedes elegir una foto del dispositivo.");
  }

  video.srcObject = stream;
  try {
    await video.play();
  } catch (error) {
    stopCamera(stream);
    video.srcObject = null;
    throw new CameraError(
      error instanceof Error
        ? `No se pudo iniciar la vista de cámara: ${error.message}`
        : "No se pudo iniciar la vista de cámara.",
    );
  }
  return stream;
}

export function stopCamera(stream: MediaStream): void {
  stream.getTracks().forEach((track) => track.stop());
}

export function capturePhoto(video: HTMLVideoElement): Promise<Blob> {
  if (!video.videoWidth || !video.videoHeight) {
    return Promise.reject(new CameraError("La cámara aún no está lista. Inténtalo de nuevo."));
  }

  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const context = canvas.getContext("2d");
  if (!context) {
    return Promise.reject(
      new CameraError("No se pudo preparar la fotografía en este dispositivo."),
    );
  }

  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new CameraError("No se pudo crear la fotografía. Inténtalo de nuevo."));
      },
      "image/jpeg",
      0.92,
    );
  });
}
