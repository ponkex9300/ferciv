import { useEffect } from "react";
import { NavLink, Outlet, Route, Routes } from "react-router-dom";
import { useProjectStore } from "./store/useProjectStore";
import Capture from "./pages/Capture";
import Gallery from "./pages/Gallery";
import Home from "./pages/Home";
import Measure from "./pages/Measure";
import Plan from "./pages/Plan";

const navigation = [
  { to: "/", label: "Inicio", icon: "M3 10.5 12 3l9 7.5V21h-6v-7H9v7H3z" },
  {
    to: "/capture",
    label: "Capturar",
    icon: "M3 7h4l2-3h6l2 3h4v13H3z M16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0z",
  },
  { to: "/gallery", label: "Fotos", icon: "M3 5h18v14H3z M3 15l5-5 4 4 3-3 6 6" },
  { to: "/measure", label: "Medir", icon: "m4 16 12-12 4 4L8 20z M13 7l4 4m-7-1 2 2m-5 1 2 2" },
  { to: "/plan", label: "Plano", icon: "M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2z M9 3v16m6-14v16" },
];

function AppShell() {
  const isLoading = useProjectStore((state) => state.isLoading);
  const error = useProjectStore((state) => state.error);
  const initialize = useProjectStore((state) => state.initialize);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  return (
    <div className="app-shell">
      <header className="app-header">
        <NavLink className="brand" to="/" aria-label="Ferciv, inicio">
          <span className="brand-mark" aria-hidden="true">
            F
          </span>
          <span>Ferciv</span>
        </NavLink>
        <span className="header-caption">Medición de espacios</span>
      </header>

      <main className="app-content">
        {isLoading ? (
          <p className="loading-state" role="status">
            Abriendo proyecto local…
          </p>
        ) : error ? (
          <section className="page-section">
            <h1>No se pudo abrir el proyecto</h1>
            <p className="inline-error" role="alert">
              {error}
            </p>
            <button className="secondary-button" type="button" onClick={() => void initialize()}>
              Reintentar
            </button>
          </section>
        ) : (
          <Outlet />
        )}
      </main>

      <nav className="bottom-nav" aria-label="Navegación principal">
        {navigation.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === "/"}
            className={({ isActive }) => `nav-item${isActive ? " is-active" : ""}`}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={item.icon} />
            </svg>
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Home />} />
        <Route path="capture" element={<Capture />} />
        <Route path="gallery" element={<Gallery />} />
        <Route path="measure" element={<Measure />} />
        <Route path="plan" element={<Plan />} />
        <Route path="*" element={<Home />} />
      </Route>
    </Routes>
  );
}

export default App;
