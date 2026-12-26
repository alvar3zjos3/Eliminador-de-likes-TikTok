# Eliminador de Me gusta de TikTok

Extensión para navegadores de escritorio que permite **quitar automáticamente todos tus Me gusta**. Confirma la cuenta una vez y deja que la extensión recorra las páginas y procese cada vídeo. También puedes filtrar por palabras o elegir los vídeos a mano.

<p align="center">
  <img src="docs/ventana.png" alt="Ventana de la extensión con el modo automático seleccionado" width="390">
</p>

## Instalación por navegador

Abre la última ejecución correcta de [GitHub Actions](https://github.com/alvar3zjos3/Eliminador-de-likes-TikTok/actions/workflows/ci.yml) con tu sesión de GitHub iniciada. En **Artifacts** descarga el paquete que corresponda a tu navegador. Los paquetes de prueba se conservan 30 días.

| Navegador                                                                 | Paquete y compatibilidad                                                                                                      |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Chrome, Edge, Brave, Opera y Vivaldi de escritorio                        | `chromium.zip`. Requiere Chromium 106 o posterior y compatibilidad con Manifest V3. Pruebas automatizadas en Chromium.        |
| Firefox de escritorio                                                     | `firefox.zip`. Firefox 140 o posterior. Instalación temporal para pruebas.                                                    |
| Firefox para Android                                                      | Manifiesto preparado desde Firefox 142. La distribución normal requiere un complemento firmado y compatible con Android.      |
| Safari en Mac, iPhone y iPad                                              | `Safari-Xcode`. Proyecto para compilar y firmar en un Mac con Xcode. Se recomienda Safari 18.4 o posterior.                   |
| Chrome para Android y navegadores móviles sin extensiones web compatibles | No se puede cargar el ZIP en estas aplicaciones. La extensión actúa sobre la web de TikTok y no controla su aplicación móvil. |

### Navegadores basados en Chromium

1. Descomprime el ZIP en una carpeta que puedas conservar. También puedes usar la raíz del [código fuente](https://github.com/alvar3zjos3/Eliminador-de-likes-TikTok/archive/refs/heads/main.zip).
2. Abre el gestor de extensiones de tu navegador. En Chrome usa `chrome://extensions`, en Edge `edge://extensions`, en Brave `brave://extensions`, en Opera `opera://extensions` y en Vivaldi `vivaldi://extensions`.
3. Activa **Modo de desarrollador**, pulsa **Cargar descomprimida** y elige la carpeta con `manifest.json`. Fija el corazón a la barra del navegador.

### Firefox

1. Abre `about:debugging#/runtime/this-firefox` y pulsa **Cargar complemento temporal**.
2. Elige el ZIP de Firefox o su `manifest.json` descomprimido. Comprueba los permisos del sitio en `about:addons`.
3. El complemento temporal se retira al reiniciar Firefox. La instalación permanente en Firefox estándar requiere la firma de Mozilla.

### Safari

Descomprime el proyecto de Xcode en el Mac, abre el archivo `.xcodeproj` y selecciona tu equipo de firma para la aplicación y su extensión. Elige el destino macOS o iOS y ejecuta la aplicación. Activa la extensión en los ajustes de Safari y permite el acceso a `www.tiktok.com`. Un ZIP de Chromium o Firefox no se instala directamente en Safari.

En cualquier navegador, cierra las pestañas de TikTok abiertas con versiones anteriores antes de empezar. En móviles, el sistema puede suspender pestañas en segundo plano y TikTok puede mostrar una versión distinta de la web. Las pruebas en ordenador no garantizan la ejecución en un teléfono.

## Eliminar todos automáticamente

1. Inicia sesión en [TikTok](https://www.tiktok.com/login) y abre la extensión.
2. Deja **Automático** seleccionado y **Filtrar por palabras** desactivado. Pulsa **Eliminar todos los Me gusta**.
3. Comprueba el nombre de la cuenta en el panel y confirma la eliminación. Puedes cancelar antes de que se consulte la lista.
4. Mantén abiertas tanto la pestaña del panel como la del perfil. Primero se leen todas las páginas y se descartan los vídeos repetidos. Después se retiran los Me gusta uno a uno, sin volver a pedir confirmación.

![Confirmación del modo automático con una cuenta simulada](docs/automatico.png)

> [!IMPORTANT]
> Se retiran los Me gusta de los vídeos que TikTok devuelve en esa lectura. Los vídeos siguen publicados. La extensión no puede deshacer la operación. Evita cambiar de cuenta hasta terminar y actualiza tu perfil para comprobar el resultado.

### Filtrar o seleccionar a mano

- **Filtrar por palabras** funciona en ambos modos. Se procesa un vídeo si su descripción incluye cualquiera de las palabras o frases separadas por comas. Se ignoran las mayúsculas. Se admiten tildes y emojis. Un filtro vacío bloquea el inicio.
- **Manual** muestra la lista antes de hacer cambios. Desmarca los vídeos que quieras conservar o desactiva **Seleccionar todo** y marca solo los que quieras quitar. La selección se mantiene al cambiar de página. Pulsa **Continuar**, revisa la cuenta y la cantidad y confirma.
- **Tiempos e informe** permite elegir un intervalo de 1 a 10 segundos o una lista de valores entre los que se elige al azar. Con un único valor, el intervalo es fijo. La pausa entre páginas admite de 0 a 120 segundos.

![Lista manual de vídeos con datos simulados](docs/revision.png)

### Pausa, detención y resultados

**Pausar** espera antes de la siguiente operación. **Detener** cancela las siguientes y conserva el informe parcial. Una solicitud que TikTok ya haya recibido puede completarse. Si cierras o recargas el panel se pierde el informe y la extensión no reanuda el trabajo por sí sola.

**Descargar informe** aparece al procesar el primer vídeo. El JSON contiene `removed` y `failed`. El CSV incluye `id`, `authorName`, `desc`, `url` y `status`. El estado `failed` indica que la operación quedó sin confirmar. Comprueba ese vídeo en TikTok antes de repetir. Para conservar los identificadores largos en una hoja de cálculo importa la columna `id` como texto.

| Si ocurre esto                                                    | Qué hacer                                                                                        |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| No aparece la cuenta correcta                                     | Cancela, verifica tu sesión en TikTok y vuelve a abrir la extensión.                             |
| La sesión cambia o se cierra la pestaña                           | Revisa la cuenta antes de iniciar otro proceso.                                                  |
| TikTok limita las solicitudes o devuelve una respuesta inesperada | Espera y revisa el resultado en TikTok. La extensión se detiene sin repetir escrituras.          |
| La lista queda incompleta                                         | No se empieza a retirar ningún Me gusta de esa lista. Comprueba que TikTok muestra tu historial. |

## Privacidad y compatibilidad

Proyecto independiente para cuentas propias. Usa funciones internas de la web de TikTok, que pueden cambiar o limitar el uso automatizado. Consulta las condiciones de la plataforma. Los ejemplos y pruebas utilizan datos simulados. El funcionamiento con una sesión real depende de la respuesta de TikTok.

La extensión solo solicita `storage`, `scripting` y acceso a `https://www.tiktok.com/*`. No requiere claves de desarrollador, servidores propios ni bibliotecas externas en ejecución. [Política de privacidad](PRIVACY.md).

Idiomas disponibles según la configuración del navegador — español, alemán, francés, portugués de Brasil, turco, indonesio y malayo.

## Desarrollo y pruebas

Se recomienda Node.js 26 con npm, OpenSSL 3, `zip`, `unzip` y geckodriver 0.37.1 en Linux. Instala las dependencias únicamente para desarrollo.

```sh
npm ci --ignore-scripts
npx playwright install --with-deps chromium firefox webkit --no-shell
npm run format:check
npm audit --audit-level=low
npm test
npm run build
npm run test:browser
npm run test:firefox
npm run test:webkit
```

El empaquetado usa una lista explícita de archivos y genera una carpeta y un ZIP por familia en `dist/`. En un Mac con Xcode, ejecuta `bash tools/safari.sh` después de la compilación para generar el proyecto de Safari y compilar los destinos sin firma.

- Chromium carga la carpeta generada y comprueba los dos modos, los informes, el teclado y los fallos de red. Para regenerar las capturas usa `SCREENSHOTS=1 npm run test:browser`.
- Firefox instala temporalmente el ZIP en un perfil de pruebas. Geckodriver necesita acceso al contexto de la extensión para probar su ventana. El controlador se limita a la interfaz local.
- Ambos navegadores usan un servidor HTTPS de prueba que simula TikTok. Las pruebas no necesitan una cuenta real.
- WebKit prueba la interfaz a distintos anchos con las API de extensión simuladas. El trabajo de macOS comprueba la compilación en Xcode. La firma de distribución y las pruebas en dispositivos físicos son independientes.

GitHub Actions repite las comprobaciones en cada solicitud de cambios y al actualizar `main`. Dependabot revisa semanalmente las herramientas de desarrollo y las acciones.

[Licencia MIT](LICENSE)
