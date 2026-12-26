# Plantillas del portal y firma electrónica

En **Contratos → Crear contrato**, elegí una plantilla, asigná una cuenta compatible o su correo y completá las condiciones particulares. La vista previa combina esas condiciones con cada texto. Verificá los dos idiomas, la identificación de las partes y las facultades de representación antes de compartir el enlace privado. La ficha permite editar borradores. Los acuerdos firmados requieren una nueva versión.

- **Artist Release Agreement** (`release_contract`). Distribución por lanzamiento con licencia de seis años desde la salida y 50 % del neto por parte. El formulario distingue un single de un EP o álbum. El lanzamiento requiere catorce días de anticipación.
- **Exclusive Artist Agreement** (`exclusive_artist`). Exclusividad de distribución digital para grabaciones y alias expresamente incluidos. Se completan las fechas, las excepciones, la licencia, las entregas, la liquidación y las condiciones de salida.
- **Exclusive Band Agreement** (`band_agreement`). Mismas decisiones económicas para el proyecto colectivo. Se identifican integrantes y se requiere respaldo firmado cuando se representa a terceros. Los proyectos solistas quedan fuera.
- **Partner Agreement** (`partner_agreement`). Vínculo gratuito con preaviso de 15 días por defecto. La campaña opcional separa difusión, acceso a inéditos, descarga y emisión. Un gasto común exige partner de Argentina, presupuesto identificado y constancia del correo previo de ambas partes. No comprometer gastos hasta contar con las dos firmas.

Los acuerdos nuevos guardan `templateVersion: 1`, condiciones en `terms`, cláusulas en `bodyContent` y el texto completo en ambos idiomas en `pageContent`. La persona invitada acepta la revisión mostrada. El sello comprueba la representación y firma por separado. Los permisos de archivo se acuerdan en el anexo. El formulario no cambia permisos de Google Drive ni publica material.

## Perfiles y privacidad

Cada cuenta nueva requiere una invitación y correo verificado. Las cuentas de partner usan `role: partner` y su UID como referencia interna en `artistId`. No crean un perfil artístico y carecen de acceso a lanzamientos privados. La lista de colaboradores de la web pública es independiente. Un artista y un partner usan cuentas compatibles con su rol.

Los contratos identifican a las personas que contratan bajo la denominación del sello. La representación y la mayoría de edad se revisan antes de la aceptación del sello. Los PDF de autorización, de hasta 150 KiB, se conservan dentro del documento privado, sin enviar el archivo en avisos. No se solicitan números ni fotos de DNI. El formulario ofrece una copia descargable de las nuevas versiones aceptadas. Los acuerdos históricos y enlaces de PDF se conservan.

Los permisos del servicio de firma y del portal se publican en Firebase por separado. Los fragmentos del repositorio se integran con las reglas del proyecto y se prueban con datos ficticios antes de usarlos. El portal y la página de firma se actualizan desde sus respectivos repositorios.

## Materiales para partners

En **Materiales → Agregar material**, elegí el acceso y consigná para cada archivo los usos permitidos, las fechas y los créditos.

- Para material público, subí el archivo a `assets/partners/` de la rama `main` en GitHub y actualizá la lista en el portal. El archivo ya es público en GitHub aun si la ficha se retira. Los partners activos con correo verificado ven las fichas habilitadas.
- Para material privado, elegí el acuerdo vigente firmado por ambas partes. Compartí un único archivo de Drive con acceso restringido y rol de lector. Verificá los permisos reales de descarga, copia e impresión en Drive. Para un inédito, confirmá la autorización del artista. El embargo se expresa en hora argentina y limita la difusión. La escucha puede ser anticipada.
- Las autorizaciones especiales de descarga y emisión son independientes. El portal habilita cada opción según el anexo firmado. Antes de activarla, comprobá que el alcance incluya el archivo y el destinatario. Los controles son por archivo en Drive. Si dos partners tienen distintos permisos de descarga, usá copias separadas con sus respectivos accesos.
- **Retirar** oculta la ficha. Al retirar un archivo o finalizar el acuerdo, quitá también el acceso correspondiente en Drive. El portal no modifica los permisos de Drive ni elimina archivos externos.

Los metadatos públicos se guardan en `pressMaterials` y las referencias privadas en `contracts/{agreement}/materials`. El portal consulta las fichas habilitadas por acuerdo, sin listar otras cuentas. Los archivos y permisos permanecen en los servicios de origen.

## Aplicar las reglas

Comparar las reglas publicadas con los tres fragmentos. Conservar `myProfile()` y los permisos de colecciones ajenas al cambio. Sustituir las funciones y los bloques de `users`, `artists` y `contracts` por `contract-profile.rules.fragment`. Integrar `archive-access.rules.fragment` en los bloques de `loginLogs` y `releases`, conservando permisos adicionales imprescindibles para integraciones autorizadas. Agregar una sola vez `partner-materials.rules.fragment` en el mismo ámbito de base de datos, junto a las funciones de contrato. Evitar permisos superpuestos. Verificar la combinación en emulador antes de publicarla en el proyecto correcto.

### Archivo de artistas

En el resumen de administración, abrir **Acceso de artistas y partners · Solo lectura**, seleccionar la cuenta y revisar los totales antes de confirmar. El perfil debe quedar activo y conservar su rol. El sistema usa `archiveOnly` y congela los identificadores de contratos y lanzamientos anteriores en `archiveContractIds` y `archiveReleaseIds`. Siempre se exige la asignación actual al documento. Aplicar el modo al terminar la relación y revisar la selección. La misma sección permite restaurar el acceso. El cierre de cuenta se tramita aparte. Los PDF históricos alojados en sitios públicos conservan la visibilidad de su servidor de origen. No añadir documentación privada a repositorios públicos.

### Plazos de acceso

Cada nuevo registro de `loginLogs` lleva `createdAt` del servidor y `expiresAt` de tipo fecha a 90 días. Las reglas antiguas pueden rechazar este campo. La interfaz en ese caso conserva el formato anterior. Activar en Firestore la política TTL de la colección `loginLogs` sobre `expiresAt` para que la purga sea independiente de las sesiones, previa verificación de facturación. La purga de Firebase puede tener demora. El portal también excluye los vencidos de la consulta y ejecuta una limpieza de registros con fecha válida al entrar un administrador y cada hora de sesión. Se procesa un máximo de 1.000 por ciclo. Si aparece un error de limpieza, revisar permisos de borrado de registros vencidos. Ningún contrato entra en esta limpieza.

### Avisos

La aceptación inicial se recuerda en el navegador. Cambiar `legalRevision` y el resumen del aviso solo ante novedades importantes. La notificación se cierra sin bloquear la consulta. Los avisos de contratos se mantienen en el repositorio de firma.

El fragmento usa el esquema confirmado por el propietario: `users` con `active`, `artistId`, `email`, `name`, `role`; `artists` con `active`, `name`. Añade `registrationContractId` a nuevos usuarios para comprobar la invitación. En los registros de artista se crea el perfil artístico en la misma operación atómica. Para los partners solo se registran la cuenta y la asignación. No hay migraciones de datos de producción incluidas.

Publicar de forma coordinada el portal y el template. Un enlace antiguo a otro repositorio o PDF se conserva; para usar este flujo debe apuntar al template con `?contract=ID`. Para contratos nuevos, dejar vacía la URL y se generará automáticamente.

## Pruebas locales

Requiere Node 22 y Java para el emulador. Ejecutar `npm install`, luego `npm test` y `node --test materials-model.test.mjs`. Se utiliza el proyecto local ficticio `demo-lowcut-contracts`, puerto 8099; no se usa Firebase de producción.

Las pruebas comprueban invitaciones verificadas, registro atómico y asignación, lectura por usuario, estado pendiente, firma, revisión del texto, bloqueo por desactivación, rechazo de escalada de permisos y conservación de firmados. La configuración `firebase.tests.json` es exclusivamente local; no usarla para desplegar reglas.

El enlace de GitHub Pages para contratos redirige al dominio configurado por el repositorio de firma.
