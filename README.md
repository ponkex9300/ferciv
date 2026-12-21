# Ferciv

Ferciv es una aplicación web progresiva (PWA) mobile-first para documentar espacios, estimar medidas a partir de fotografías y construir planos 2D sencillos. Los proyectos, las fotografías y sus datos se guardan en el dispositivo; no se necesita una cuenta ni un servidor propio.

## Qué permite hacer

1. **Capturar fotografías:** utiliza la cámara trasera del dispositivo o permite elegir una imagen. Al capturar, intenta obtener la ubicación GPS de alta precisión.
2. **Guardar datos de la captura:** conserva fecha, coordenadas y precisión; cuando hay coordenadas, intenta escribirlas también en los metadatos EXIF de la imagen. Si no se puede obtener una dirección, las coordenadas se conservan y la dirección puede completarse después.
3. **Organizar la galería:** muestra las fotos, la ubicación, la precisión GPS y la fecha; permite reordenar y eliminar fotografías.
4. **Calibrar y medir:** el usuario marca dos puntos de una referencia de longitud conocida y luego dos puntos del elemento que quiere medir. La aplicación calcula la longitud estimada y muestra su incertidumbre.
5. **Construir un plano:** añade las medidas como segmentos conectados, permite orientarlos con arrastre y ajuste a ángulos de 90°, cambiar las unidades entre metros y centímetros y deshacer el último segmento.
6. **Exportar:** genera el plano en SVG, PDF o DXF, con cotas y la incertidumbre estimada.

### Alcance de las medidas

La calibración disponible actualmente es **manual**; la detección automática de marcadores ArUco no está implementada. Una medida solo es válida para elementos que estén en el mismo plano que la referencia (por ejemplo, una pared vista de frente). La perspectiva y la calidad de la fotografía afectan el resultado: las cifras son estimaciones, no una garantía de precisión.

## Tecnologías

- **React 19 y TypeScript:** interfaz basada en componentes y tipado estricto.
- **Vite:** servidor de desarrollo y compilación de producción.
- **React Router:** navegación entre las páginas de la aplicación.
- **Zustand:** estado del proyecto activo.
- **IndexedDB con `idb`:** persistencia local del proyecto y de las imágenes, sin guardar fotos en `localStorage`.
- **APIs del navegador:** cámara (`getUserMedia`), selección de archivos, geolocalización, Canvas y almacenamiento local.
- **`piexifjs`:** escritura de coordenadas GPS y fecha en EXIF cuando es posible.
- **Nominatim / OpenStreetMap:** geocodificación inversa para mostrar direcciones; el servicio usa caché y se atribuye a OpenStreetMap.
- **SVG:** representación interactiva del plano y formato de exportación vectorial.
- **`jspdf` y `dxf-writer`:** generación de archivos PDF y DXF.
- **`vite-plugin-pwa`:** manifiesto instalable y service worker con actualización automática.
- **Vitest:** pruebas de la geometría, el cálculo de escala y la construcción del plano.
- **CSS y Tailwind CSS:** estilos adaptables a móvil; los estilos principales de la interfaz están en `src/index.css`.

## Estructura del proyecto

```text
public/
  images/                 Iconos e imágenes de la aplicación
src/
  components/             Cámara, tarjetas de foto, ubicación, lienzo de medición,
                          visor del plano y menú de exportación
  pages/                  Pantallas Inicio, Capturar, Galería, Medir y Plano
  services/               Cámara, GPS, geocodificación, EXIF, almacenamiento,
                          escala, construcción del plano y exportadores
  store/                  Estado del proyecto y coordinación de persistencia
  types/                  Modelos TypeScript de proyectos, fotos, medidas y planos
  utils/                  Funciones geométricas reutilizables
  App.tsx                 Rutas y shell de la aplicación con navegación inferior
  main.tsx                Punto de entrada de React y React Router
  index.css               Estilos globales y de la interfaz
```

### Responsabilidad de las partes principales

- **`src/pages/`** organiza el flujo de usuario: inicio del proyecto, captura, galería, medición y plano.
- **`src/components/`** contiene controles y piezas reutilizables de la interfaz. `MeasureCanvas` recoge puntos sobre una foto y `PlanViewer` permite orientar segmentos en el SVG.
- **`src/services/`** separa las operaciones del navegador y la lógica de dominio. `storage.ts` administra IndexedDB; `scale.ts` calcula escalas e incertidumbre; `planBuilder.ts` crea y dispone segmentos; `exporters.ts` genera los formatos de salida.
- **`src/store/useProjectStore.ts`** mantiene sincronizados el proyecto en pantalla y los datos persistidos.
- **`src/types/index.ts`** define las formas de los datos compartidos por páginas y servicios.
- **`src/utils/geometry.ts`** contiene operaciones geométricas puras utilizadas por mediciones y planos.
- **`vite.config.ts`** configura React, Tailwind CSS, el servidor de Vite y la PWA.

## Requisitos

- Node.js y npm compatibles con las dependencias del proyecto.
- Un navegador moderno con soporte para cámara, geolocalización e IndexedDB.
- Para usar la cámara y el GPS, abre la aplicación en `localhost` durante el desarrollo o en un sitio servido mediante HTTPS y concede los permisos solicitados.
- Para resolver direcciones se necesita conexión a Internet. Sin conexión, las coordenadas pueden conservarse y la dirección completarse posteriormente.

## Desarrollo

Instala las dependencias:

```bash
npm install
```

Inicia el servidor de desarrollo:

```bash
npm run dev
```

Ejecuta las pruebas:

```bash
npm test
```

Comprueba los tipos y genera la compilación de producción:

```bash
npx tsc --noEmit
npm run build
```

Para servir localmente la compilación generada en `dist/`:

```bash
npm run preview
```
