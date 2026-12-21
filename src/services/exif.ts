import piexif from "piexifjs";
import type { Coordinates } from "../types";

function formatExifDate(date: Date): string {
  const twoDigits = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}:${twoDigits(date.getMonth() + 1)}:${twoDigits(date.getDate())} ${twoDigits(date.getHours())}:${twoDigits(date.getMinutes())}:${twoDigits(date.getSeconds())}`;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, encodedData] = dataUrl.split(",");
  if (!header || !encodedData) {
    throw new Error("No se pudo preparar la fotografía para añadir sus coordenadas.");
  }
  const mimeType = header.match(/^data:(.*?);base64$/)?.[1] ?? "image/jpeg";
  const binary = atob(encodedData);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: mimeType });
}

export async function writeGpsExif(
  image: Blob,
  coords: Coordinates,
  takenAt: number,
): Promise<Blob> {
  const bitmap = await createImageBitmap(image);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close();
    throw new Error("El dispositivo no pudo preparar los metadatos de la fotografía.");
  }

  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  const jpegDataUrl = canvas.toDataURL("image/jpeg", 0.92);
  const exif = piexif.load(jpegDataUrl);
  const gps = exif.GPS ?? {};
  const timestamp = new Date(takenAt);

  gps[piexif.GPSIFD.GPSLatitudeRef] = coords.lat < 0 ? "S" : "N";
  gps[piexif.GPSIFD.GPSLatitude] = piexif.GPSHelper.degToDmsRational(Math.abs(coords.lat));
  gps[piexif.GPSIFD.GPSLongitudeRef] = coords.lng < 0 ? "W" : "E";
  gps[piexif.GPSIFD.GPSLongitude] = piexif.GPSHelper.degToDmsRational(Math.abs(coords.lng));
  gps[piexif.GPSIFD.GPSDateStamp] = timestamp.toISOString().slice(0, 10).replace(/-/g, ":");
  gps[piexif.GPSIFD.GPSTimeStamp] = [
    [timestamp.getUTCHours(), 1],
    [timestamp.getUTCMinutes(), 1],
    [timestamp.getUTCSeconds(), 1],
  ];
  gps[piexif.GPSIFD.GPSHPositioningError] = [Math.round(coords.accuracy * 100), 100];

  const zeroth = exif["0th"] ?? {};
  const exifIfd = exif.Exif ?? {};
  zeroth[piexif.ImageIFD.DateTime] = formatExifDate(timestamp);
  exifIfd[piexif.ExifIFD.DateTimeOriginal] = formatExifDate(timestamp);
  exif["0th"] = zeroth;
  exif.Exif = exifIfd;
  exif.GPS = gps;

  return dataUrlToBlob(piexif.insert(piexif.dump(exif), jpegDataUrl));
}
