// store-mx-frontend/js/editor.js
// Editor de texto enriquecido (WYSIWYG / RTE: Quill + Mammoth.js + DOMPurify) con optimización de imágenes, límites y respaldo offline.

(function (global) {
    'use strict';

    const LIMITES = {
        MAX_CARACTERES_TEXTO: 50000,
        MAX_BYTES_HTML: 8 * 1024 * 1024,
        MAX_IMAGEN_ARCHIVO_BYTES: 5 * 1024 * 1024,
        MAX_IMAGEN_SALIDA_BYTES: 450 * 1024,
        MAX_IMAGEN_ANCHO: 1000,
        CALIDAD_IMAGEN: 0.8
    };

    const PREFIJO_RECUPERACION = 'storemx_editor_recovery_';

    const CONFIG_SANITIZE = {
        ALLOWED_TAGS: [
            'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
            'p', 'br', 'hr',
            'strong', 'b', 'em', 'i', 'u', 's', 'del', 'sub', 'sup',
            'ul', 'ol', 'li',
            'blockquote', 'pre', 'code',
            'a', 'img',
            'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'caption',
            'figure', 'figcaption', 'span', 'div'
        ],
        ALLOWED_ATTR: [
            'href', 'target', 'rel',
            'src', 'alt', 'title', 'class',
            'colspan', 'rowspan', 'scope', 'width', 'height'
        ],
        FORBID_TAGS: ['style', 'script', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'svg'],
        FORBID_ATTR: ['style', 'onerror', 'onload', 'onclick', 'onmouseover', 'onfocus'],
        ALLOWED_URI_REGEXP: /^(?:(?:(?:f|ht)tps?|mailto):|data:image\/(?:png|jpeg|jpg|webp|gif);base64,|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i
    };

    let hookDomPurifyRegistrado = false;

    const esSrcImagenSeguro = (src) => {
        const valor = String(src || '').trim();
        if (!valor) return false;
        if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=]+$/i.test(valor)) {
            return true;
        }
        return /^(https?:\/\/|\.\.\/|\.\/|\/)/i.test(valor);
    };

    const esHrefSeguro = (href) => {
        const valor = String(href || '').trim();
        if (!valor) return false;
        return /^(https?:\/\/|mailto:|#|\.\.\/|\.\/|\/)/i.test(valor);
    };

    const asegurarHookDomPurify = () => {
        if (hookDomPurifyRegistrado || !global.DOMPurify || typeof global.DOMPurify.addHook !== 'function') {
            return;
        }
        global.DOMPurify.addHook('afterSanitizeAttributes', (node) => {
            if (!node || !node.tagName) return;
            const tag = node.tagName.toUpperCase();
            if (tag === 'IMG') {
                const src = node.getAttribute('src') || '';
                if (!esSrcImagenSeguro(src)) {
                    node.removeAttribute('src');
                    if (node.parentNode) {
                        node.parentNode.removeChild(node);
                    }
                }
            } else if (tag === 'A') {
                const href = node.getAttribute('href') || '';
                if (!esHrefSeguro(href)) {
                    node.removeAttribute('href');
                }
                if (node.getAttribute('target') === '_blank') {
                    node.setAttribute('rel', 'noopener noreferrer');
                }
            }
        });
        hookDomPurifyRegistrado = true;
    };

    const escaparHtml = (texto) => String(texto || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const formatearPeso = (bytes) => {
        const valor = Math.max(0, Number(bytes) || 0);
        if (valor < 1024) return `${valor} B`;
        if (valor < 1024 * 1024) return `${(valor / 1024).toFixed(1)} KB`;
        return `${(valor / (1024 * 1024)).toFixed(2)} MB`;
    };

    const estimarBytesBase64 = (dataUrl) => {
        const idx = String(dataUrl || '').indexOf(',');
        if (idx === -1) return 0;
        return Math.ceil((dataUrl.length - idx - 1) * 0.75);
    };

    const textoPlanoAHtml = (texto) => {
        const lineas = String(texto || '')
            .split(/\r?\n\s*\r?\n/)
            .map((bloque) => bloque.trim())
            .filter(Boolean);

        if (lineas.length === 0) return '<p></p>';
        return lineas
            .map((bloque) => `<p>${escaparHtml(bloque).replace(/\r?\n/g, '<br>')}</p>`)
            .join('');
    };

    const markdownBasicoAHtml = (md) => {
        const lineas = String(md || '').replace(/\r\n/g, '\n').split('\n');
        const salida = [];
        let enLista = false;

        const formatearInline = (linea) => {
            let safe = escaparHtml(linea);
            safe = safe.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
            safe = safe.replace(/\*(.+?)\*/g, '<em>$1</em>');
            safe = safe.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" rel="noopener noreferrer" target="_blank">$1</a>');
            return safe;
        };

        lineas.forEach((raw) => {
            const linea = raw.trim();
            if (!linea) {
                if (enLista) {
                    salida.push('</ul>');
                    enLista = false;
                }
                return;
            }
            if (linea.startsWith('- ') || linea.startsWith('* ')) {
                if (!enLista) {
                    salida.push('<ul>');
                    enLista = true;
                }
                salida.push(`<li>${formatearInline(linea.slice(2))}</li>`);
                return;
            }
            if (enLista) {
                salida.push('</ul>');
                enLista = false;
            }
            if (linea.startsWith('### ')) {
                salida.push(`<h3>${formatearInline(linea.slice(4))}</h3>`);
            } else if (linea.startsWith('## ')) {
                salida.push(`<h2>${formatearInline(linea.slice(3))}</h2>`);
            } else if (linea.startsWith('# ')) {
                salida.push(`<h1>${formatearInline(linea.slice(2))}</h1>`);
            } else if (linea.startsWith('> ')) {
                salida.push(`<blockquote>${formatearInline(linea.slice(2))}</blockquote>`);
            } else {
                salida.push(`<p>${formatearInline(linea)}</p>`);
            }
        });

        if (enLista) salida.push('</ul>');
        return salida.join('');
    };

    const extraerTextoPlano = (html) => {
        if (!html) return '';
        if (typeof DOMParser !== 'undefined') {
            const doc = new DOMParser().parseFromString(String(html), 'text/html');
            return (doc.body?.textContent || '').replace(/\s+/g, ' ').trim();
        }
        return String(html).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    };

    const sanitizarHtml = (html) => {
        const crudo = String(html || '');
        if (global.DOMPurify && typeof global.DOMPurify.sanitize === 'function') {
            asegurarHookDomPurify();
            return global.DOMPurify.sanitize(crudo, CONFIG_SANITIZE);
        }
        return textoPlanoAHtml(extraerTextoPlano(crudo));
    };

    const renderizarContenidoSeguro = (contenedor, contenido) => {
        if (!contenedor) return;
        const texto = String(contenido || '').trim();
        if (!texto) {
            const p = document.createElement('p');
            p.textContent = 'Sin contenido disponible.';
            contenedor.replaceChildren(p);
            return;
        }

        const pareceHtml = /<[a-z][\s\S]*>/i.test(texto);
        const htmlLimpio = pareceHtml ? texto : textoPlanoAHtml(texto);

        if (global.DOMPurify && typeof global.DOMPurify.sanitize === 'function') {
            asegurarHookDomPurify();
            const fragmento = global.DOMPurify.sanitize(htmlLimpio, {
                ...CONFIG_SANITIZE,
                RETURN_DOM_FRAGMENT: true
            });
            contenedor.replaceChildren(fragmento);
            return;
        }

        const parrafos = extraerTextoPlano(htmlLimpio)
            .split(/\n+/)
            .map((l) => l.trim())
            .filter(Boolean);
        const frag = document.createDocumentFragment();
        parrafos.forEach((linea) => {
            const p = document.createElement('p');
            p.textContent = linea;
            frag.appendChild(p);
        });
        contenedor.replaceChildren(frag);
    };

    const renderizarCanvasDataUrl = (img, maxAncho, calidad) => {
        const anchoOriginal = img.naturalWidth || img.width || maxAncho;
        const altoOriginal = img.naturalHeight || img.height || maxAncho;
        const escala = anchoOriginal > maxAncho ? maxAncho / anchoOriginal : 1;
        const ancho = Math.max(1, Math.round(anchoOriginal * escala));
        const alto = Math.max(1, Math.round(altoOriginal * escala));

        const canvas = document.createElement('canvas');
        canvas.width = ancho;
        canvas.height = alto;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
            throw new Error('No fue posible procesar la imagen en el navegador.');
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, ancho, alto);
        ctx.drawImage(img, 0, 0, ancho, alto);

        return canvas.toDataURL('image/jpeg', calidad);
    };

    const optimizarImagenBlob = (blob) => {
        return new Promise((resolve, reject) => {
            if (!blob) {
                reject(new Error('No se recibió ninguna imagen válida.'));
                return;
            }
            if (blob.size > LIMITES.MAX_IMAGEN_ARCHIVO_BYTES) {
                reject(new Error(
                    `La imagen supera el peso máximo permitido de ${formatearPeso(LIMITES.MAX_IMAGEN_ARCHIVO_BYTES)}.`
                ));
                return;
            }
            if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
                reject(new Error('Tu navegador no permite optimizar imágenes localmente.'));
                return;
            }

            const objectUrl = URL.createObjectURL(blob);
            const img = new Image();

            img.onload = () => {
                try {
                    let dataUrl = renderizarCanvasDataUrl(img, LIMITES.MAX_IMAGEN_ANCHO, LIMITES.CALIDAD_IMAGEN);
                    if (estimarBytesBase64(dataUrl) > LIMITES.MAX_IMAGEN_SALIDA_BYTES) {
                        dataUrl = renderizarCanvasDataUrl(img, 800, 0.65);
                    }
                    if (estimarBytesBase64(dataUrl) > LIMITES.MAX_IMAGEN_SALIDA_BYTES) {
                        reject(new Error(
                            `La imagen sigue siendo demasiado pesada incluso comprimida (máx. ${formatearPeso(LIMITES.MAX_IMAGEN_SALIDA_BYTES)}).`
                        ));
                        return;
                    }
                    resolve(dataUrl);
                } catch (err) {
                    reject(err);
                } finally {
                    URL.revokeObjectURL(objectUrl);
                }
            };

            img.onerror = () => {
                URL.revokeObjectURL(objectUrl);
                reject(new Error('El archivo de imagen no es válido o no pudo leerse.'));
            };

            img.src = objectUrl;
        });
    };

    const importarDocumentoDetallado = async (archivo) => {
        if (!archivo) throw new Error('No se seleccionó ningún archivo.');
        const nombre = String(archivo.name || '').toLowerCase();

        if (nombre.endsWith('.txt')) {
            const texto = await archivo.text();
            return {
                html: sanitizarHtml(textoPlanoAHtml(texto)),
                imagenesOptimizadas: 0,
                imagenesOmitidas: 0
            };
        }
        if (nombre.endsWith('.md')) {
            const md = await archivo.text();
            return {
                html: sanitizarHtml(markdownBasicoAHtml(md)),
                imagenesOptimizadas: 0,
                imagenesOmitidas: 0
            };
        }
        if (nombre.endsWith('.docx')) {
            if (!global.mammoth || typeof global.mammoth.convertToHtml !== 'function') {
                throw new Error('El lector de archivos .docx (Mammoth.js) no está disponible sin conexión.');
            }
            const arrayBuffer = await archivo.arrayBuffer();
            let imagenesOptimizadas = 0;
            let imagenesOmitidas = 0;

            const opciones = global.mammoth.images && typeof global.mammoth.images.imgElement === 'function'
                ? {
                    convertImage: global.mammoth.images.imgElement(async (image) => {
                        try {
                            const buffer = await image.readAsArrayBuffer();
                            const blob = new Blob([buffer], { type: image.contentType || 'image/jpeg' });
                            const dataUrl = await optimizarImagenBlob(blob);
                            imagenesOptimizadas += 1;
                            return { src: dataUrl, alt: 'Imagen del documento' };
                        } catch {
                            imagenesOmitidas += 1;
                            return { src: '' };
                        }
                    })
                }
                : undefined;

            const resultado = await global.mammoth.convertToHtml({ arrayBuffer }, opciones);
            return {
                html: sanitizarHtml(resultado?.value || ''),
                imagenesOptimizadas,
                imagenesOmitidas
            };
        }

        throw new Error('Formato no compatible. Usa archivos .txt, .md o .docx.');
    };

    const importarArchivoComoHtml = async (archivo) => {
        const res = await importarDocumentoDetallado(archivo);
        return res.html;
    };

    const guardarBorradorRecuperacion = (clave, datos) => {
        if (!clave || !global.localStorage) return;
        try {
            global.localStorage.setItem(`${PREFIJO_RECUPERACION}${clave}`, JSON.stringify(datos || {}));
        } catch {
            // Ignorar si localStorage no está disponible o lleno
        }
    };

    const leerBorradorRecuperacion = (clave) => {
        if (!clave || !global.localStorage) return null;
        try {
            const raw = global.localStorage.getItem(`${PREFIJO_RECUPERACION}${clave}`);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            return parsed && typeof parsed === 'object' ? parsed : null;
        } catch {
            return null;
        }
    };

    const limpiarBorradorRecuperacion = (clave) => {
        if (!clave || !global.localStorage) return;
        try {
            global.localStorage.removeItem(`${PREFIJO_RECUPERACION}${clave}`);
        } catch {
            // Ignorar si localStorage no está disponible
        }
    };

    const crearEditor = ({
        hostEl,
        fileInputEl,
        importBtnEl,
        submitBtnEl = null,
        onImportar,
        onCambio,
        onLimiteCambio
    }) => {
        if (!hostEl) return null;

        let quill = null;
        let fallbackTextarea = null;
        let imageInputEl = null;

        const notificarToast = (mensaje, tipo = 'info') => {
            if (global.StoreMX?.UI && typeof global.StoreMX.UI.mostrarToast === 'function') {
                global.StoreMX.UI.mostrarToast(mensaje, tipo);
            }
        };

        const toolbarContainer = [
            [{ header: [1, 2, 3, false] }],
            [{ size: ['small', false, 'large', 'huge'] }],
            ['bold', 'italic', 'underline', 'strike'],
            [{ list: 'ordered' }, { list: 'bullet' }],
            [{ align: [] }],
            ['blockquote', 'link', 'image'],
            ['clean']
        ];

        const shellEl = hostEl.parentElement;
        if (shellEl && typeof global.Quill === 'function') {
            imageInputEl = document.createElement('input');
            imageInputEl.type = 'file';
            imageInputEl.accept = 'image/png,image/jpeg,image/webp,image/gif';
            imageInputEl.className = 'editor-file-input';
            imageInputEl.setAttribute('aria-label', 'Insertar imagen optimizada');
            shellEl.appendChild(imageInputEl);
        }

        if (typeof global.Quill === 'function') {
            quill = new global.Quill(hostEl, {
                theme: 'snow',
                placeholder: 'Escribe tu artículo aquí (usa títulos, tamaños, listas, citas, tablas, imágenes o importa un documento)...',
                modules: {
                    table: true,
                    toolbar: {
                        container: toolbarContainer,
                        handlers: {
                            image: () => {
                                if (!imageInputEl) return;
                                imageInputEl.value = '';
                                imageInputEl.click();
                            }
                        }
                    }
                }
            });
            quill.root.classList.add('blog-rich-document');
        } else {
            fallbackTextarea = document.createElement('textarea');
            fallbackTextarea.className = 'editor-fallback-textarea blog-rich-document';
            fallbackTextarea.placeholder = 'Escribe el contenido de tu publicación...';
            hostEl.replaceChildren(fallbackTextarea);
        }

        let charsMetricEl = null;
        let sizeMetricEl = null;

        if (shellEl) {
            const statusBar = document.createElement('div');
            statusBar.className = 'editor-status-bar';

            const metricsWrap = document.createElement('div');
            metricsWrap.className = 'editor-metrics';

            charsMetricEl = document.createElement('span');
            charsMetricEl.className = 'editor-metric-item';

            sizeMetricEl = document.createElement('span');
            sizeMetricEl.className = 'editor-metric-item';

            metricsWrap.append(charsMetricEl, sizeMetricEl);
            statusBar.appendChild(metricsWrap);

            const rulesBar = document.createElement('div');
            rulesBar.className = 'editor-rules-bar';
            rulesBar.textContent = `Formatos: .txt, .md, .docx · Imágenes: máx. ${formatearPeso(LIMITES.MAX_IMAGEN_ARCHIVO_BYTES)} (auto-optimizadas a ${LIMITES.MAX_IMAGEN_ANCHO} px, salida máx. ${formatearPeso(LIMITES.MAX_IMAGEN_SALIDA_BYTES)}) · Límites: ${LIMITES.MAX_CARACTERES_TEXTO.toLocaleString('es-MX')} caracteres y ${formatearPeso(LIMITES.MAX_BYTES_HTML)}.`;

            shellEl.append(statusBar, rulesBar);
        }

        const obtenerHtml = () => {
            if (quill) {
                const raw = typeof quill.getSemanticHTML === 'function'
                    ? quill.getSemanticHTML()
                    : textoPlanoAHtml(quill.getText() || '');
                return sanitizarHtml(raw);
            }
            return sanitizarHtml(textoPlanoAHtml(fallbackTextarea?.value || ''));
        };

        const obtenerTexto = () => {
            if (quill) {
                return (quill.getText() || '').trim();
            }
            return (fallbackTextarea?.value || '').trim();
        };

        const obtenerEstadisticas = () => {
            const texto = obtenerTexto();
            const html = obtenerHtml();
            const caracteres = texto.length;
            const bytes = typeof Blob !== 'undefined' ? new Blob([html]).size : html.length;
            const excedeCaracteres = caracteres > LIMITES.MAX_CARACTERES_TEXTO;
            const excedeBytes = bytes > LIMITES.MAX_BYTES_HTML;
            const excedeLimite = excedeCaracteres || excedeBytes;

            let motivoExceso = '';
            if (excedeBytes) {
                motivoExceso = `El documento pesa ${formatearPeso(bytes)} y supera el máximo de ${formatearPeso(LIMITES.MAX_BYTES_HTML)}. Reduce o comprime las imágenes.`;
            } else if (excedeCaracteres) {
                motivoExceso = `El texto tiene ${caracteres.toLocaleString('es-MX')} caracteres y supera el máximo de ${LIMITES.MAX_CARACTERES_TEXTO.toLocaleString('es-MX')}.`;
            }

            return {
                caracteres,
                bytes,
                excedeCaracteres,
                excedeBytes,
                excedeLimite,
                motivoExceso
            };
        };

        const actualizarMetricas = () => {
            const stats = obtenerEstadisticas();
            if (charsMetricEl) {
                charsMetricEl.textContent = `${stats.caracteres.toLocaleString('es-MX')} / ${LIMITES.MAX_CARACTERES_TEXTO.toLocaleString('es-MX')} caracteres`;
                charsMetricEl.classList.toggle('is-over-limit', stats.excedeCaracteres);
            }
            if (sizeMetricEl) {
                sizeMetricEl.textContent = `Peso: ${formatearPeso(stats.bytes)} / ${formatearPeso(LIMITES.MAX_BYTES_HTML)}`;
                sizeMetricEl.classList.toggle('is-over-limit', stats.excedeBytes);
            }
            if (submitBtnEl) {
                submitBtnEl.disabled = stats.excedeLimite;
            }
            if (typeof onLimiteCambio === 'function') {
                onLimiteCambio(stats);
            }
            return stats;
        };

        if (quill) {
            quill.on('text-change', () => {
                actualizarMetricas();
                if (typeof onCambio === 'function') onCambio();
            });
        } else if (fallbackTextarea) {
            fallbackTextarea.addEventListener('input', () => {
                actualizarMetricas();
                if (typeof onCambio === 'function') onCambio();
            });
        }

        if (imageInputEl && quill) {
            imageInputEl.addEventListener('change', async () => {
                const archivo = imageInputEl.files?.[0];
                if (!archivo) return;

                try {
                    const dataUrl = await optimizarImagenBlob(archivo);
                    const range = quill.getSelection(true) || { index: quill.getLength() };
                    quill.insertEmbed(range.index, 'image', dataUrl, 'user');
                    quill.setSelection(range.index + 1, 0, 'silent');
                    actualizarMetricas();
                    notificarToast('Imagen optimizada e insertada en el editor.', 'success');
                } catch (error) {
                    notificarToast(error.message || 'No se pudo insertar la imagen.', 'error');
                }
            });
        }

        const establecerHtml = (html) => {
            const limpio = sanitizarHtml(html);
            if (quill) {
                const delta = quill.clipboard.convert({ html: limpio });
                quill.setContents(delta, 'silent');
            } else if (fallbackTextarea) {
                fallbackTextarea.value = extraerTextoPlano(limpio);
            }
            actualizarMetricas();
        };

        const limpiar = () => {
            if (quill) {
                quill.setText('', 'silent');
            } else if (fallbackTextarea) {
                fallbackTextarea.value = '';
            }
            actualizarMetricas();
        };

        if (importBtnEl && fileInputEl) {
            importBtnEl.addEventListener('click', () => {
                fileInputEl.value = '';
                fileInputEl.click();
            });

            fileInputEl.addEventListener('change', async () => {
                const archivo = fileInputEl.files?.[0];
                if (!archivo) return;

                try {
                    const resultado = await importarDocumentoDetallado(archivo);
                    establecerHtml(resultado.html);
                    if (typeof onImportar === 'function') {
                        onImportar({
                            ok: true,
                            nombre: archivo.name,
                            imagenesOptimizadas: resultado.imagenesOptimizadas,
                            imagenesOmitidas: resultado.imagenesOmitidas
                        });
                    }
                } catch (error) {
                    if (typeof onImportar === 'function') {
                        onImportar({ ok: false, error: error.message || 'No se pudo importar el documento.' });
                    }
                }
            });
        }

        actualizarMetricas();

        return {
            obtenerHtml,
            obtenerTexto,
            obtenerEstadisticas,
            establecerHtml,
            limpiar
        };
    };

    global.StoreMX = global.StoreMX || {};
    global.StoreMX.Editor = {
        LIMITES,
        crearEditor,
        sanitizarHtml,
        extraerTextoPlano,
        renderizarContenidoSeguro,
        importarArchivoComoHtml,
        importarDocumentoDetallado,
        optimizarImagenBlob,
        guardarBorradorRecuperacion,
        leerBorradorRecuperacion,
        limpiarBorradorRecuperacion
    };
})(window);
