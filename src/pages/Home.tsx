import { Link } from "react-router-dom";
import { useProjectStore } from "../store/useProjectStore";

function Home() {
  const project = useProjectStore((state) => state.project);
  const photoCount = project?.photos.length ?? 0;

  return (
    <section className="home-page">
      <p className="eyebrow">LEVANTAMIENTO DE ESPACIOS</p>
      <h1>Mide y documenta desde el terreno.</h1>
      <p className="lead">
        Captura fotografías con sus coordenadas y conserva tus registros en este dispositivo.
      </p>
      <Link className="primary-button" to="/capture">
        Iniciar captura
      </Link>

      <div className="project-card">
        <div className="project-card-heading">
          <div>
            <p className="eyebrow">PROYECTO ACTUAL</p>
            <h2>{project?.name ?? "Mi proyecto"}</h2>
          </div>
          <span className="project-status">En este dispositivo</span>
        </div>
        <p>
          {photoCount === 0
            ? "Aún no hay fotografías en el proyecto."
            : `${photoCount} ${photoCount === 1 ? "fotografía guardada" : "fotografías guardadas"}.`}
        </p>
        <Link className="text-link" to="/gallery">
          Ver fotografías
        </Link>
      </div>
    </section>
  );
}

export default Home;
