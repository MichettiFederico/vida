# VIDA — Valdavia (WebGL vertical slice)

VIDA es un prototipo de simulación de vida con exploración 3D en primera persona, construido con Three.js y Vite. **Es una vertical slice técnica, no un videojuego comercial terminado.**

## Iniciar

Requiere Node.js 22 o superior.

```bash
npm install
npm run dev
```

Abrí la dirección local informada por Vite. Para generar un paquete estático: `npm run build`, y para visualizarlo: `npm run preview`.

Para ejecutar la versión sin compilación también podés levantar un servidor HTTP local desde el directorio raíz (`python -m http.server 8000`). En ese modo, la dependencia Three.js se descarga del CDN definido en el import map; necesitás conexión.

## Controles

- **WASD**: caminar. **Shift**: correr. **Mouse**: mirar alrededor después de hacer clic en la escena.
- **E**: interactuar con el edificio o vecino cercano.
- **Tab** o botón **Mi vida**: abrir actividades de salud, finanzas, entrenamiento, comercio y patrimonio.
- **Esc**: liberar el mouse. **Minimapa**: orientarse.
- El juego conserva estado económico y relaciones en el almacenamiento del navegador (`vida-web-v1`).

## Arquitectura

- `index.html`: interfaz, accesibilidad y carga del módulo.
- `src/game/main.js`: escena Three.js, edificios, iluminación, cámara, NPC, navegación, minimapa y HUD.
- `src/game/world-data.js`: coordenadas, límites, colisiones y proximidad (lógica testeable).
- `src/core/`: reglas económicas y sociales existentes (se conservaron para no perder las partidas guardadas).
- `tests/`: pruebas unitarias y prueba de navegador.
- `.github/workflows/quality.yml`: instalación, pruebas, compilación, inicio en navegador Chromium y captura de pantalla.

## Validación

```bash
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

Las pruebas de navegador requieren Chromium y una conexión que permita obtener las dependencias. Los artefactos de CI incluyen una captura del inicio cuando la prueba llega a ese punto. **La existencia de estas pruebas no implica que hayan aprobado.** Comprobá GitHub Actions antes de distribuir una versión.

## Próximos hitos de producción

1. Validación visual en hardware real (mínimo, recomendado y ultrabook) y captura de FPS/uso de memoria.
2. Animaciones, personajes y edificios con modelos 3D originales optimizados; materiales PBR y audio espacial.
3. Streaming de sectores, edificios interiores, tráfico y rutinas autónomas para residentes.
4. Inventario y economía equilibrados, múltiples trayectorias de vida y objetivos emergentes.
5. Pruebas de accesibilidad, UX, estabilidad, persistencia y optimización.
6. Distribución de una demo pública con consentimiento de prueba, telemetría opcional y control de versiones.

No utilizar assets ajenos ni marcas protegidas sin licencias. La compra/venta de activos financieros en el juego es ficticia y no representa cotizaciones reales.
