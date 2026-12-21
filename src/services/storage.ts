import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { Photo, Project } from "../types";

interface StoredPhoto {
  blobKey: string;
  blob: Blob;
}

interface FercivDatabase extends DBSchema {
  projects: {
    key: string;
    value: Project;
  };
  photos: {
    key: string;
    value: StoredPhoto;
  };
}

const DATABASE_NAME = "ferciv-local";
const DATABASE_VERSION = 1;
const DEFAULT_PROJECT_ID = "active-project";
let databasePromise: Promise<IDBPDatabase<FercivDatabase>> | null = null;

function getDatabase(): Promise<IDBPDatabase<FercivDatabase>> {
  if (typeof indexedDB === "undefined") {
    throw new Error("Este navegador no permite guardar proyectos localmente.");
  }

  if (!databasePromise) {
    databasePromise = openDB<FercivDatabase>(DATABASE_NAME, DATABASE_VERSION, {
      upgrade(database) {
        database.createObjectStore("projects", { keyPath: "id" });
        database.createObjectStore("photos", { keyPath: "blobKey" });
      },
    });
  }

  return databasePromise;
}

export function getDefaultProjectId(): string {
  return DEFAULT_PROJECT_ID;
}

export async function loadProject(projectId: string): Promise<Project | undefined> {
  const database = await getDatabase();
  return database.get("projects", projectId);
}

export async function saveProject(project: Project): Promise<void> {
  const database = await getDatabase();
  await database.put("projects", project);
}

export async function loadPhotoBlob(blobKey: string): Promise<Blob | undefined> {
  const database = await getDatabase();
  const record = await database.get("photos", blobKey);
  return record?.blob;
}

export async function savePhoto(project: Project, photo: Photo, blob: Blob): Promise<void> {
  const database = await getDatabase();
  const transaction = database.transaction(["projects", "photos"], "readwrite");
  transaction.objectStore("photos").put({ blobKey: photo.blobKey, blob });
  transaction.objectStore("projects").put(project);
  await transaction.done;
}

export async function removePhoto(project: Project, blobKey: string): Promise<void> {
  const database = await getDatabase();
  const transaction = database.transaction(["projects", "photos"], "readwrite");
  transaction.objectStore("photos").delete(blobKey);
  transaction.objectStore("projects").put(project);
  await transaction.done;
}

export function getStorageErrorMessage(error: unknown): string {
  if (error instanceof DOMException && error.name === "QuotaExceededError") {
    return "No hay espacio suficiente en el dispositivo. Libera espacio e inténtalo de nuevo.";
  }
  if (error instanceof Error) {
    return `No se pudo guardar en este dispositivo: ${error.message}`;
  }
  return "No se pudo guardar en este dispositivo. Inténtalo de nuevo.";
}
