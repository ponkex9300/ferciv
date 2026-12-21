import PhotoCard from "../components/PhotoCard";
import { GEOCODING_ATTRIBUTION_TEXT, GEOCODING_ATTRIBUTION_URL } from "../services/geocoding";
import { useProjectStore } from "../store/useProjectStore";

function Gallery() {
  const project = useProjectStore((state) => state.project);
  const deletePhoto = useProjectStore((state) => state.deletePhoto);
  const reorderPhotos = useProjectStore((state) => state.reorderPhotos);
  const updatePhotoAddress = useProjectStore((state) => state.updatePhotoAddress);

  return (
    <section className="page-section">
      <p className="eyebrow">PROYECTO ACTUAL</p>
      <h1>Fotografías</h1>
      <p className="lead">
        {project?.photos.length ?? 0} fotografías guardadas en este dispositivo.
      </p>
      {project?.photos.length ? (
        <div className="photo-gallery">
          {project.photos.map((photo, index) => (
            <PhotoCard
              key={photo.id}
              photo={photo}
              first={index === 0}
              last={index === project.photos.length - 1}
              onAddressUpdate={updatePhotoAddress}
              onDelete={async (photoId) => {
                if (window.confirm("¿Eliminar esta fotografía del proyecto?")) {
                  await deletePhoto(photoId);
                }
              }}
              onReorder={reorderPhotos}
            />
          ))}
        </div>
      ) : (
        <div className="empty-state" role="status">
          <span className="empty-state-icon" aria-hidden="true">
            FOTO
          </span>
          <p>Aún no hay fotografías en este proyecto.</p>
        </div>
      )}
      <p className="map-attribution">
        Las direcciones se obtienen con Nominatim.{" "}
        <a href={GEOCODING_ATTRIBUTION_URL} target="_blank" rel="noreferrer">
          {GEOCODING_ATTRIBUTION_TEXT}
        </a>
      </p>
    </section>
  );
}

export default Gallery;
