import CameraCapture from "../components/CameraCapture";
import { getStorageErrorMessage } from "../services/storage";
import { reverseGeocode } from "../services/geocoding";
import { writeGpsExif } from "../services/exif";
import { useProjectStore } from "../store/useProjectStore";
import type { Photo } from "../types";

function Capture() {
  const project = useProjectStore((state) => state.project);
  const addPhoto = useProjectStore((state) => state.addPhoto);
  const updatePhotoAddress = useProjectStore((state) => state.updatePhotoAddress);

  async function saveCapturedPhoto(capture: {
    blob: Blob;
    takenAt: number;
    coords: Photo["coords"];
    locationMessage: string;
  }): Promise<string> {
    const id = crypto.randomUUID();
    let blob = capture.blob;
    let exifMessage = "";
    if (capture.coords) {
      try {
        blob = await writeGpsExif(blob, capture.coords, capture.takenAt);
      } catch {
        exifMessage =
          "No se pudieron escribir los datos EXIF; las coordenadas sí se guardaron en el proyecto.";
      }
    }

    const photo: Photo = {
      id,
      blobKey: `photo-${id}`,
      takenAt: capture.takenAt,
      coords: capture.coords,
      address: null,
    };
    try {
      await addPhoto(photo, blob);
    } catch (error) {
      throw new Error(getStorageErrorMessage(error));
    }

    let addressMessage = "";
    if (capture.coords) {
      try {
        const address = await reverseGeocode(capture.coords);
        if (address) await updatePhotoAddress(id, address);
        else addressMessage = "No se encontró dirección; puedes volver a intentarlo en la galería.";
      } catch (error) {
        addressMessage =
          error instanceof Error
            ? error.message
            : "La dirección queda pendiente; puedes completarla desde la galería.";
      }
    }

    return [
      "Fotografía guardada en este dispositivo.",
      capture.locationMessage,
      exifMessage,
      addressMessage,
    ]
      .filter(Boolean)
      .join(" ");
  }

  return (
    <section className="page-section">
      <p className="eyebrow">PROYECTO · {project?.name}</p>
      <h1>Capturar fotografía</h1>
      <p className="lead">
        Al capturar, la foto y la ubicación se obtienen en paralelo. Las fotos y coordenadas se
        guardan localmente.
      </p>
      <CameraCapture onCapture={saveCapturedPhoto} />
    </section>
  );
}

export default Capture;
