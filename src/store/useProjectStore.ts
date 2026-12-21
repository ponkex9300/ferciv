import { create } from "zustand";
import {
  getDefaultProjectId,
  getStorageErrorMessage,
  loadProject,
  removePhoto,
  savePhoto,
  saveProject,
} from "../services/storage";
import type { Photo, Project } from "../types";

interface ProjectStore {
  project: Project | null;
  isLoading: boolean;
  error: string | null;
  initialize: () => Promise<void>;
  addPhoto: (photo: Photo, blob: Blob) => Promise<void>;
  updatePhotoAddress: (photoId: string, address: string) => Promise<void>;
  deletePhoto: (photoId: string) => Promise<void>;
  reorderPhotos: (photoId: string, direction: "up" | "down") => Promise<void>;
}

let initializationPromise: Promise<void> | null = null;

export const useProjectStore = create<ProjectStore>((set, get) => ({
  project: null,
  isLoading: true,
  error: null,

  initialize: () => {
    if (get().project) return Promise.resolve();
    if (initializationPromise) return initializationPromise;

    set({ isLoading: true, error: null });
    initializationPromise = (async () => {
      try {
        const projectId = getDefaultProjectId();
        let project = await loadProject(projectId);
        if (!project) {
          project = {
            id: projectId,
            name: "Mi proyecto",
            createdAt: Date.now(),
            photos: [],
            measurements: [],
          };
          await saveProject(project);
        }
        set({ project, isLoading: false, error: null });
      } catch (error) {
        set({ isLoading: false, error: getStorageErrorMessage(error) });
      } finally {
        initializationPromise = null;
      }
    })();
    return initializationPromise;
  },

  addPhoto: async (photo, blob) => {
    const project = get().project;
    if (!project) throw new Error("El proyecto todavía no está disponible.");
    const updatedProject = { ...project, photos: [photo, ...project.photos] };
    await savePhoto(updatedProject, photo, blob);
    set({ project: updatedProject });
  },

  updatePhotoAddress: async (photoId, address) => {
    const project = get().project;
    if (!project) throw new Error("El proyecto todavía no está disponible.");
    const photo = project.photos.find((item) => item.id === photoId);
    if (!photo) throw new Error("No se encontró la fotografía en el proyecto.");
    const updatedProject = {
      ...project,
      photos: project.photos.map((item) => (item.id === photoId ? { ...item, address } : item)),
    };
    await saveProject(updatedProject);
    set({ project: updatedProject });
  },

  deletePhoto: async (photoId) => {
    const project = get().project;
    if (!project) throw new Error("El proyecto todavía no está disponible.");
    const photo = project.photos.find((item) => item.id === photoId);
    if (!photo) throw new Error("No se encontró la fotografía en el proyecto.");
    const updatedProject = {
      ...project,
      photos: project.photos.filter((item) => item.id !== photoId),
      measurements: project.measurements.filter((item) => item.photoId !== photoId),
    };
    await removePhoto(updatedProject, photo.blobKey);
    set({ project: updatedProject });
  },

  reorderPhotos: async (photoId, direction) => {
    const project = get().project;
    if (!project) throw new Error("El proyecto todavía no está disponible.");
    const currentIndex = project.photos.findIndex((item) => item.id === photoId);
    if (currentIndex < 0) throw new Error("No se encontró la fotografía en el proyecto.");
    const nextIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
    if (nextIndex < 0 || nextIndex >= project.photos.length) return;

    const photos = [...project.photos];
    [photos[currentIndex], photos[nextIndex]] = [photos[nextIndex], photos[currentIndex]];
    const updatedProject = { ...project, photos };
    await saveProject(updatedProject);
    set({ project: updatedProject });
  },
}));
