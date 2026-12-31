# Política de privacidad

Esta extensión está diseñada para navegadores con extensiones web. Al iniciar un proceso abre tu perfil de TikTok y una pestaña de control de la propia extensión. No incluye publicidad, analítica, telemetría ni un servidor del desarrollador.

## Datos que utiliza

- **Cuenta y sesión.** Para mostrar la cuenta, la extensión lee su nombre de usuario y su identificador desde la página de TikTok. Usa el token de protección de solicitudes de la sesión cuando está disponible. Si falta, puede leer el valor de protección CSRF que la página expone en sus cookies. El navegador adjunta las credenciales de la sesión a las solicitudes del mismo origen. La extensión no solicita tu contraseña ni el permiso del navegador para gestionar cookies.
- **Actividad.** TikTok recibe las consultas de la lista y las solicitudes para retirar los Me gusta. La extensión procesa en memoria el identificador de cada vídeo, su descripción, el nombre público del autor y un enlace al vídeo cuando se puede construir de forma segura.
- **Filtro.** Los criterios se comparan localmente con la fecha de publicación, el creador, el ID y la descripción. Se transfieren a la pestaña de control mediante el almacenamiento temporal de la extensión y se borran de él al recoger la solicitud. Si la pestaña no llega a abrirse, el encargo caduca en un minuto y los datos temporales pendientes desaparecen como máximo al finalizar la sesión del navegador.

## Procesamiento por categoría

En Compartidos y Favoritos, el gestor abre el perfil de la cuenta activa, selecciona la sección correspondiente y desplaza la cuadrícula. Lee los enlaces de vídeo y abre pestañas temporales en TikTok para efectuar y verificar la retirada. En Me gusta puede abrir el vídeo para verificar un resultado ambiguo. TikTok recibe estas visitas y las acciones solicitadas. Pueden aparecer en el historial del navegador o de TikTok y afectar a las recomendaciones. No se leen conversaciones. Las pestañas auxiliares de vídeo se cierran si continúan en la misma dirección.

## Revisión de pestañas

Al pulsar **Revisar pestañas**, la extensión identifica las páginas de perfil, colección y vídeo de `www.tiktok.com` de la ventana actual. Comprueba en memoria el perfil, los enlaces de vídeo cargados en la cuadrícula y las acciones visibles en cada pestaña compatible. Solo se habilita una acción en una página de vídeo individual. No se almacena la lista, ni se consultan mensajes, ni se envía al desarrollador. Después de la confirmación, TikTok recibe los cambios a través de sus propios controles. Detener la cola no revierte un cambio ya enviado.

## Conservación y control

La configuración local conserva los intervalos, la pausa entre páginas, el formato de descarga y si el filtro está activo. Al abrir la nueva versión se descartan las palabras que pudieran quedar guardadas por la anterior. Al desinstalar la extensión, el navegador elimina sus preferencias.

Si activas el guardado al confirmar, la extensión guarda en este perfil del navegador hasta 30 resúmenes (categoría, fecha, cantidades y operaciones inciertas). Hasta completar o descartar la cola también conserva los identificadores de los vídeos seleccionados, la posición y una huella SHA-256 del identificador de cuenta. Estos datos pueden revelar tu actividad a otras personas que usen el perfil. No se sincronizan. Puedes eliminarlos desde **Historial → Borrar datos locales** cuando no haya una tarea activa.

El panel mantiene la lista y los resultados en memoria. Al cerrarlo o recargarlo se pierde la información de ese proceso. Al detener la lectura, puedes confirmar la selección parcial o descartarla. Detener la retirada impide nuevas operaciones. Una solicitud en curso puede llegar a completarse.

Los informes se guardan bajo petición. El CSV o JSON de Historial contiene solo categorías, fechas y cantidades. **Descargar informe** en el panel exporta el detalle de los vídeos. Puede revelar tus intereses, nombres de usuario y enlaces. El archivo queda en tu dispositivo hasta que lo elimines. Los datos no incluyen cookies ni tokens de sesión. El CSV protege las celdas que podrían interpretarse como fórmulas. El JSON conserva el texto original.

## Permisos

| Permiso                    | Finalidad                                                                                                        |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `storage`                  | Guardar las preferencias en este navegador y transferir el encargo temporal a la pestaña de control.             |
| `scripting`                | Leer el contexto del perfil abierto al iniciar el proceso y ejecutar las solicitudes desde el documento elegido. |
| `https://www.tiktok.com/*` | Limitar el acceso de la extensión a la web de TikTok.                                                            |

En Firefox, el manifiesto declara el uso de datos de autenticación, identificación y actividad web para comunicarse con TikTok. Estos datos se utilizan exclusivamente para atender la operación solicitada.

La extensión no instala un script permanente en todas las pestañas de TikTok. Desde la versión 3.2.0, Firefox puede consultar automáticamente el catálogo de actualizaciones y descargar versiones firmadas desde GitHub. Estas consultas no incluyen la actividad ni la sesión de TikTok. Los enlaces a los vídeos se abren al pulsarlos. El navegador y los sitios que visites pueden conservar su propio historial de navegación y descargas.

[Repositorio del proyecto](https://github.com/alvar3zjos3/Eliminador-de-likes-TikTok)
