# SIMTELE-RISK — Simulador de Métodos Numéricos en Transporte por Cable

**SIMTELE-RISK** es una aplicación web interactiva desarrollada como proyecto integrador para la asignatura de **Métodos Numéricos**. El sistema modela, simula y evalúa el comportamiento numérico de cuatro escenarios críticos inspirados en un sistema de transporte urbano por cable (como *Mi Teleférico* en La Paz, Bolivia), contrastando precisión, estabilidad, convergencia y tiempo de cómputo bajo tres regímenes operativos: **Normal**, **Estrés** y **Mal condicionado**.

> **Aviso de alcance académico:** Todos los parámetros físicos, señales y matrices empleados en esta aplicación son sintéticos y con fines estrictamente educativos. El simulador no describe fallas reales ni tiene conexión con equipos operativos de control.

---

## Información Institucional

* **Universidad:** Universidad Mayor de San Andrés (UMSA)
* **Facultad:** Facultad de Ciencias Puras y Naturales
* **Carrera:** Informática
* **Asignatura:** Métodos Numéricos
* **Docente:** Lic. Brigida Alexandra Carvajal Blanco

### Equipo de Desarrollo

* **Choque Yujra Joel**

---

## Arquitectura y Módulos de Simulación

Cada módulo permite seleccionar entre tres escenarios preconfigurados o personalizar libremente sus parámetros físicos y numéricos, generando tarjetas de resumen (**KPIs**), tablas comparativas con tiempos reales de ejecución (`ms`), gráficos vectoriales (**SVG**) con ejes graduados y conclusiones separadas en el ámbito numérico y físico.

| Módulo | Fenómeno Modelado | Formulación Matemática | Métodos Numéricos | Referencia Exacta |
| :--- | :--- | :--- | :--- | :--- |
| **01. Detención de emergencia** | Tiempo y distancia de frenado considerando reacción humana y desaceleración constante. | $v(t) = v_0 - at$<br>$x(t) = x_0 + v_0 t - \frac{1}{2}at^2$ | • **EDO:** RK2 (Heun), RK4<br>• **Integración:** Trapecio compuesto, Simpson 1/3, Romberg | $t_{\text{det}} = \frac{v_0}{a}$<br>$d_{\text{frenado}} = \frac{v_0^2}{2a}$ |
| **02. Deterioro mecánico** | Calibración de coeficientes SPD y estimación del tiempo hasta alcanzar un umbral de inspección. | $A\mathbf{x} = \mathbf{b}$<br>$D(t) = D_0 + \alpha t + \beta t^2 = D_{\text{umbral}}$ | • **Lineales:** Jacobi, Gauss-Seidel, LU (pivoteo), Gradiente Conjugado, Cholesky<br>• **Raíces:** Bisección, Newton-Raphson, Secante | Solución exacta $\mathbf{x}^* = (1,\dots,n)^T$ y raíz cuadrática analítica |
| **03. Oscilaciones por viento** | Respuesta dinámica forzada de una cabina (1 GDL) y energía mecánica acumulada. | $m\ddot{x} + c\dot{x} + kx = F_0\cos(\omega_0 t)$<br>$E = \int_0^{t_{\text{fin}}} x(t)^2\,dt$ | • **EDO:** RK2 (Heun), RK4<br>• **Integración continua:** Trapecio, Simpson 1/3 y Romberg sobre spline cúbico | Solución analítica subamortiguada / resonante exacta |
| **04. Reconstrucción de sensores** | Recuperación de lecturas faltantes de telemetría bajo ruido sintético y alta densidad de nodos. | $y(t) = \sin(t)$ o $y(t) = e^{-t}$<br>$\text{RMSE} = \sqrt{\frac{1}{n}\sum (y_i - \hat{y}_i)^2}$ | • **Interpolación:** Lagrange, Newton (diferencias divididas), Spline cúbico natural | Valores reales en nodos internos ocultados |

---

## Características Principales

* **Motor Matemático Modular en JavaScript Puro:** Implementación propia de algoritmos de álgebra lineal, cálculo de número de condición $\kappa_\infty(A)$, búsqueda de raíces, integración numérica, EDOs y splines cúbicos sin dependencias matemáticas externas.
* **Gráficos Vectoriales Interactivos (SVG):** Visualización dinámica de trayectorias, curvas de convergencia logarítmica ($\log_{10}$), barras de error con tooltips nativos y demostración visual del **fenómeno de Runge** al comparar splines cúbicos frente a polinomios globales.
* **Medición de Rendimiento en Tiempo Real:** Instrumentación con `performance.now()` para registrar el tiempo de cómputo (`ms`) de cada método numérico.
* **Base de Datos Relacional en el Navegador (`SQLite` + `sql.js`):** Almacenamiento persistente en `localStorage` con integridad referencial (`PRAGMA foreign_keys = ON`, `ON DELETE CASCADE`) e índices optimizados.
* **Auditoría de Reproducibilidad:** Desde la sección **Historial**, cualquier experimento guardado puede relanzarse; la aplicación recarga sus parámetros, recalcula los algoritmos y verifica automáticamente que los resultados coincidan dentro de una tolerancia de $10^{-9}$.
* **Interfaz Adaptativa y Modo Oscuro/Claro:** Diseño responsivo con soporte para escritorio y dispositivos móviles, selector manual de tema con persistencia y exportación directa del archivo binario `simtele-risk.db`.

---

## Estructura del Proyecto

```text
simtele-risk/
├── index.html                    # Estructura SPA, vistas de módulos y carga ordenada de scripts
├── css/
│   └── styles.css                # Sistema de diseño, paleta vibrante, KPIs y modo claro/oscuro
├── js/
│   ├── nav.js                    # Enrutamiento, tema claro/oscuro, medición de tiempos y gráficos SVG
│   ├── schema.js                 # Esquema SQL embebido para inicializar SQLite en el navegador
│   ├── db.js                     # Capa de acceso a datos SQLite (sql.js): CRUD y exportación .db
│   ├── algebra.js                # Jacobi, Gauss-Seidel, LU, Gradiente Conjugado, Cholesky y κ∞
│   ├── raices.js                 # Bisección, Newton-Raphson, Secante y solución cuadrática exacta
│   ├── edo.js                    # Runge-Kutta de 2.º orden (Heun) y 4.º orden (RK4)
│   ├── integracion.js            # Trapecio compuesto, Simpson 1/3 compuesto y Romberg
│   ├── interpolacion.js          # Lagrange, Newton (diferencias divididas) y Spline cúbico natural
│   ├── modulo-detencion.js       # Controlador del Módulo 1 (Detención de emergencia)
│   ├── modulo-deterioro.js       # Controlador del Módulo 2A (Laboratorio de sistemas lineales)
│   ├── modulo-raices.js          # Controlador del Módulo 2B (Tiempo hasta umbral de inspección)
│   ├── modulo-oscilaciones.js    # Controlador del Módulo 3 (Oscilaciones y solución analítica)
│   ├── modulo-sensores.js        # Controlador del Módulo 4 (Reconstrucción de señales)
│   └── historial.js              # Gestión de historial, relanzamiento y auditoría de resultados
├── db/
│   └── schema.sql                # Definición relacional SQLite (tablas, llaves foráneas e índices)
├── docs/
│   └── Entrega_Semana_1.docx     # Documentación académica inicial del proyecto
└── README.md                     # Documentación técnica del proyecto
```

> **Convención técnica:** `js/schema.js` contiene una copia exacta de `db/schema.sql`. Cualquier modificación en la estructura de las tablas debe replicarse en ambos archivos. Asimismo, los scripts en `js/` comparten el ámbito global, por lo que debe conservarse su orden de importación en `index.html`.

---

## Modelo Relacional de Base de Datos

La base de datos embebida en SQLite consta de **6 tablas normalizadas** diseñadas para auditar cada simulación y sus iteraciones:

1. `caso_estudio`: Catálogo de los cuatro problemas físicos modelados y su versión.
2. `escenario`: Registra el régimen (`NORMAL`, `ESTRES`, `MAL_CONDICIONADO`) y los parámetros de entrada en formato JSON.
3. `simulacion`: Metadatos de ejecución (fecha UTC, equipo y estado).
4. `ejecucion_metodo`: Detalle de cada algoritmo ejecutado (tolerancia, paso $h$, iteraciones máximas, convergencia y `tiempo_ms`).
5. `iteracion_resultado`: Traza paso a paso de aproximaciones, residuales y errores en métodos iterativos.
6. `resultado_resumen`: Valor final obtenido, valor analítico de referencia, métricas de error JSON e interpretación automática.

---

## Ejecución Local

El proyecto no requiere instalación ni compilación.

### Opción 1: Apertura directa
1. Abre la carpeta del proyecto en tu computadora.
2. Haz doble clic sobre el archivo **`index.html`** para abrirlo en cualquier navegador moderno (Chrome, Edge, Firefox o Brave).

### Opción 2: Servidor HTTP local (opcional)
Si deseas ejecutarlo mediante un servidor local desde la carpeta del proyecto:

```bash
python -m http.server 8000
```
Luego abre `http://localhost:8000` en tu navegador.

---

## Guía Rápida de Prueba y Auditoría

1. **Seleccionar módulo:** Ingresa a cualquiera de los cuatro módulos desde la pantalla de inicio o la barra superior.
2. **Elegir escenario:** Selecciona **Normal**, **Estrés** o **Mal condicionado** (o ajusta manualmente los valores numéricos).
3. **Ejecutar simulación:** Haz clic en el botón **Ejecutar** para visualizar los KPIs, la tabla de errores/tiempos y los gráficos comparativos.
4. **Guardar y auditar:** Pulsa **Guardar en historial**, dirígete a la pestaña **Historial** y presiona **Relanzar** para comprobar que el sistema reproduce los cálculos con exactitud ($\le 10^{-9}$) o descarga el archivo `simtele-risk.db` para abrirlo en **DB Browser for SQLite**.

---

## Limitaciones Conocidas

* **Persistencia local:** La base de datos SQLite reside en el `localStorage` del navegador del cliente; limpiar los datos del sitio eliminará el historial si no se ha descargado previamente el archivo `.db`.
* **Dependencia de CDN:** Se requiere conexión a internet en la primera carga para obtener el binario WebAssembly de `sql.js` (v1.8.0) desde `cdnjs`.
* **Simplificación física:** Los modelos dinámicos operan en un grado de libertad con parámetros constantes y señales sintéticas de prueba.