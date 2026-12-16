// store-mx-frontend/js/editor.js
// Editor enriquecido tipo "Mini Word" (Quill + Mammoth.js + DOMPurify) con respaldo offline.

(function (global) {
    'use strict';

    const CONFIG_SANITIZE = {
        FORBID_TAGS: ['style', 'script', 'iframe', 'object', 'embed', 'form'],
        FORBID_ATTR: ['style', 'onerror', 'onload', 'onclick', 'onmouseover']
    };

    const escaparHtml = (texto) => String(texto || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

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

    const sanitizarHtml = (html) => {
        const crudo = String(html || '');
        if (global.DOMPurify && typeof global.DOMPurify.sanitize === 'function') {
            return global.DOMPurify.sanitize(crudo, CONFIG_SANITIZE);
        }
        return textoPlanoAHtml(extraerTextoPlano(crudo));
    };

    const extraerTextoPlano = (html) => {
        if (!html) return '';
        if (typeof DOMParser !== 'undefined') {
            const doc = new DOMParser().parseFromString(String(html), 'text/html');
            return (doc.body?.textContent || '').replace(/\s+/g, ' ').trim();
        }
        return String(html).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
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

    const importarArchivoComoHtml = async (archivo) => {
        if (!archivo) throw new Error('No se seleccionó ningún archivo.');
        const nombre = String(archivo.name || '').toLowerCase();

        if (nombre.endsWith('.txt')) {
            const texto = await archivo.text();
            return sanitizarHtml(textoPlanoAHtml(texto));
        }
        if (nombre.endsWith('.md')) {
            const md = await archivo.text();
            return sanitizarHtml(markdownBasicoAHtml(md));
        }
        if (nombre.endsWith('.docx')) {
            if (!global.mammoth || typeof global.mammoth.convertToHtml !== 'function') {
                throw new Error('El lector de archivos .docx (Mammoth.js) no está disponible sin conexión.');
            }
            const arrayBuffer = await archivo.arrayBuffer();
            const resultado = await global.mammoth.convertToHtml({ arrayBuffer });
            return sanitizarHtml(resultado?.value || '');
        }

        throw new Error('Formato no compatible. Usa archivos .txt, .md o .docx.');
    };

    const crearEditor = ({ hostEl, fileInputEl, importBtnEl, onImportar, onCambio }) => {
        if (!hostEl) return null;

        let quill = null;
        let fallbackTextarea = null;

        if (typeof global.Quill === 'function') {
            quill = new global.Quill(hostEl, {
                theme: 'snow',
                placeholder: 'Escribe tu artículo aquí (usa títulos, negritas, listas, enlaces o importa un documento)...',
                modules: {
                    toolbar: [
                        [{ header: [1, 2, 3, false] }],
                        ['bold', 'italic', 'underline', 'strike'],
                        [{ list: 'ordered' }, { list: 'bullet' }],
                        [{ align: [] }],
                        ['blockquote', 'link'],
                        ['clean']
                    ]
                }
            });
            if (typeof onCambio === 'function') {
                quill.on('text-change', onCambio);
            }
        } else {
            fallbackTextarea = document.createElement('textarea');
            fallbackTextarea.className = 'editor-fallback-textarea';
            fallbackTextarea.placeholder = 'Escribe el contenido de tu publicación...';
            if (typeof onCambio === 'function') {
                fallbackTextarea.addEventListener('input', onCambio);
            }
            hostEl.replaceChildren(fallbackTextarea);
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

        const establecerHtml = (html) => {
            const limpio = sanitizarHtml(html);
            if (quill) {
                const delta = quill.clipboard.convert({ html: limpio });
                quill.setContents(delta, 'silent');
                return;
            }
            if (fallbackTextarea) {
                fallbackTextarea.value = extraerTextoPlano(limpio);
            }
        };

        const limpiar = () => {
            if (quill) {
                quill.setText('', 'silent');
                return;
            }
            if (fallbackTextarea) {
                fallbackTextarea.value = '';
            }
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
                    const htmlImportado = await importarArchivoComoHtml(archivo);
                    establecerHtml(htmlImportado);
                    if (typeof onImportar === 'function') {
                        onImportar({ ok: true, nombre: archivo.name });
                    }
                } catch (error) {
                    if (typeof onImportar === 'function') {
                        onImportar({ ok: false, error: error.message || 'No se pudo importar el documento.' });
                    }
                }
            });
        }

        return {
            obtenerHtml,
            obtenerTexto,
            establecerHtml,
            limpiar
        };
    };

    global.StoreMX = global.StoreMX || {};
    global.StoreMX.Editor = {
        crearEditor,
        sanitizarHtml,
        extraerTextoPlano,
        renderizarContenidoSeguro,
        importarArchivoComoHtml
    };
})(window);
