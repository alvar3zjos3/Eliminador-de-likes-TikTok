# Eliminador de Me gusta de TikTok

Extensión de Chrome para **quitar automáticamente todos tus Me gusta**. Confirma la cuenta una vez y deja que la extensión recorra las páginas y procese cada vídeo. También puedes filtrar por palabras o elegir los vídeos a mano.

<p align="center">
  <img src="docs/ventana.png" alt="Ventana de la extensión con el modo automático seleccionado" width="390">
</p>

## Instalación

1. Descarga el [código fuente](https://github.com/alvar3zjos3/Eliminador-de-likes-TikTok/archive/refs/heads/main.zip) o el ZIP de la ejecución que quieras probar en [GitHub Actions](https://github.com/alvar3zjos3/Eliminador-de-likes-TikTok/actions/workflows/ci.yml). Para descargar artefactos necesitas iniciar sesión en GitHub.
2. Descomprime el ZIP en una carpeta que puedas conservar. Si descargaste el código fuente, entra en la carpeta del proyecto.
3. En Chrome de escritorio, abre `chrome://extensions`, activa **Modo de desarrollador** y pulsa **Cargar descomprimida**.
4. Selecciona la carpeta que contiene `manifest.json`. Fija el icono del corazón a la barra del navegador.

Usa una versión actualizada de Chrome. El mínimo técnico es Chrome 106. Para actualizar una instalación manual, sustituye los archivos en su carpeta y pulsa **Recargar** en la ficha de la extensión. Cierra las pestañas de TikTok abiertas con versiones anteriores antes de empezar.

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

Idiomas disponibles según la configuración de Chrome — español, alemán, francés, portugués de Brasil, turco, indonesio y malayo.

## Desarrollo y pruebas

Se recomienda Node.js 26 con npm, OpenSSL 3, `zip` y `unzip` en Linux. Instala las dependencias únicamente para desarrollo.

```sh
npm ci --ignore-scripts
npx playwright install --with-deps chromium --no-shell
npm run format:check
npm audit --audit-level=low
npm test
npm run build
npm run test:browser
```

El empaquetado incluye una lista explícita de archivos. Las pruebas cargan el contenido del ZIP en `dist/extension` con un perfil temporal de Chromium. Un servidor HTTPS local simula la sesión y las respuestas de TikTok. El navegador de pruebas solo resuelve ese sitio hacia el servidor local y bloquea la resolución de otros dominios. Para regenerar las capturas usa `SCREENSHOTS=1 npm run test:browser`.

GitHub Actions repite estas comprobaciones en cada solicitud de cambios y al actualizar `main`. El ZIP se conserva 30 días cuando pasa la suite. Dependabot revisa semanalmente las herramientas de desarrollo y las acciones.

[Licencia MIT](LICENSE)
