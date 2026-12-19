# VIDA 0.10 · Valdavia

[Entrar al pueblo](https://michettifederico.github.io/vida/) · Simulador de vida 3D en primera persona para navegador de PC. Esta versión es una demo en desarrollo.

## Primer paseo

Aparecés frente al cruce. A la izquierda están la casa y el auto azul. A la derecha está la panadería La Espiga. Caminá al centro de una puerta para que se abra. Probá entrar y comprar pan. En la plaza podés pasear. El depósito paga por trabajar y el centro de formación permite aumentar el ingreso. El taller reduce el desgaste del vehículo.

| Teclas | Acción |
| --- | --- |
| WASD y Shift | Caminar y correr |
| Flechas o clic en el mundo y mouse | Mirar alrededor |
| E | Hablar o usar el lugar cercano |
| M | Elegir un destino con flecha y distancia en línea recta |
| F | Alquilar el auto por $25 por día de juego, subir o bajar |
| W/S y A/D al volante | Acelerar, retroceder y doblar |
| Tab | Abrir o cerrar Mi vida, ajustar gráficos y sonido, guardar |
| Esc | Cerrar el panel o liberar el mouse |
| H | Ocultar o mostrar indicadores |

Hay una partida por origen del navegador en `vida-web-v1`. Se guarda al realizar acciones, cada cinco segundos de simulación y al salir de la página. Las partidas anteriores conservan los datos de vida y comienzan en el cruce si no tenían coordenadas. La partida local y la de Pages son independientes. Reiniciar pide confirmación.

## Desarrollo y publicación

Usá Node 22 o superior. Para probar exactamente los archivos estáticos que usa Pages, ejecutá `python -m http.server 8000` y abrí http://127.0.0.1:8000/. Three.js 0.160.1 está incluido en vendor con su licencia MIT. El resto de los modelos, materiales y sonidos se genera por código. No hace falta un CDN ni se usa la referencia como fondo.

Para desarrollar con Vite y ejecutar el conjunto de pruebas usá lo siguiente.

```sh
npm ci
npm test
npm run build
npx playwright install chromium
npm run test:browser
npm run dev
```

El flujo de GitHub Actions comprueba el código y genera un artefacto con captura. La publicación estática usa la raíz de main. Si se publica manualmente la carpeta dist bajo una subruta, compilá con `npm run build -- --base=./`.

## Arquitectura

- `src/core` implementa economía, relaciones y lugares.
- `src/game/main.js` integra controles, cámara, HUD, guardado, reloj y render.
- `world-data.js` y `motion.js` definen posiciones, colisiones, movimiento y conducción.
- `architecture.js` genera las fachadas, interiores y puertas. `landscape.js` dibuja cielo, vegetación por sectores y partículas.
- `actors.js` construye el sedán y anima vecinos. `sound.js` sintetiza pasos, pájaros y motor.
- `tests` cubre reglas y recorridos en Chromium. Los recorridos que requieren proximidad arrancan con posiciones guardadas de prueba. Con `?qa` el canvas expone coordenadas y contadores de render en data-frame.

## Alcance y siguiente iteración

Los vecinos usan paseos cortos y un registro de amistad. Las puertas se deslizan automáticamente. Las viviendas secundarias comparten mobiliario y solo los seis destinos señalados ofrecen actividades. El auto usa una cámara frontal y colisiones aproximadas. La distancia del mapa no calcula rutas. Quedan pendientes rutinas completas, variedad de ambientes, personajes de mayor detalle, tráfico, combustible, clima, más partidas y una simulación económica más profunda.

Antes de distribuir, medir en Chrome y Edge con GPU integrada, evaluar estabilidad prolongada y optimizar vegetación, sombras y geometría distante. Comparar la vista del cruce con la referencia en cada iteración. La fidelidad fotográfica y los objetivos de 30 y 60 FPS siguen abiertos.

## Control local de la versión 0.10

Pasaron 13 pruebas de Node y 6 de Playwright en Chromium, además de la compilación. En el servidor HTTP local con Chromium Headless y SwiftShader, ventana de 960 × 540, calidad Media y cámara quieta en el cruce, se midieron 10,85 FPS durante 90 cuadros de requestAnimationFrame. El botón de inicio estuvo habilitado a los 0,45 s en esa ejecución. Son muestras breves en software y no predicen el rendimiento en una PC con aceleración gráfica. La escena inicial registró 206 llamadas de dibujo y 48.356 triángulos.
