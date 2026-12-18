document.addEventListener('DOMContentLoaded', () => {
    'use strict';

    const preguntasFrecuentes = Array.from(document.querySelectorAll('.faq-item'));

    preguntasFrecuentes.forEach((pregunta) => {
        pregunta.addEventListener('toggle', () => {
            if (!pregunta.open) return;

            preguntasFrecuentes.forEach((otraPregunta) => {
                if (otraPregunta !== pregunta) {
                    otraPregunta.open = false;
                }
            });
        });
    });

    const formulario = document.getElementById('contact-form');
    if (!formulario) return;

    const correoDestino = 'contacto@storemx.com';
    const feedback = document.getElementById('contact-feedback');
    const enlaceCorreo = document.getElementById('contact-mailto');
    const mensajeInput = document.getElementById('contact-message');
    const contadorMensaje = document.getElementById('contact-message-count');
    const expresionCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const configuracionCampos = [
        {
            campo: document.getElementById('contact-name'),
            error: document.getElementById('contact-name-error'),
            validar: (valor) => {
                if (!valor) return 'Ingresa tu nombre.';
                if (valor.length < 2) return 'El nombre debe tener al menos 2 caracteres.';
                return '';
            }
        },
        {
            campo: document.getElementById('contact-email'),
            error: document.getElementById('contact-email-error'),
            validar: (valor) => {
                if (!valor) return 'Ingresa tu correo electrónico.';
                if (!expresionCorreo.test(valor)) return 'Ingresa un correo electrónico válido.';
                return '';
            }
        },
        {
            campo: document.getElementById('contact-topic'),
            error: document.getElementById('contact-topic-error'),
            validar: (valor) => valor ? '' : 'Selecciona el motivo de contacto.'
        },
        {
            campo: mensajeInput,
            error: document.getElementById('contact-message-error'),
            validar: (valor) => {
                if (!valor) return 'Escribe tu mensaje.';
                if (valor.length < 10) return 'El mensaje debe tener al menos 10 caracteres.';
                if (valor.length > 1000) return 'El mensaje no puede superar los 1000 caracteres.';
                return '';
            }
        }
    ];

    const limpiarFeedback = () => {
        feedback.className = 'alert-banner';
        feedback.textContent = '';
        feedback.setAttribute('role', 'status');
    };

    const mostrarFeedback = (mensaje, tipo) => {
        feedback.className = `alert-banner is-visible alert-${tipo}`;
        feedback.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
        feedback.textContent = mensaje;
    };

    const ocultarCorreoPreparado = () => {
        enlaceCorreo.hidden = true;
        enlaceCorreo.href = `mailto:${correoDestino}`;
    };

    const limpiarError = (configuracion) => {
        configuracion.campo.classList.remove('is-invalid');
        configuracion.campo.removeAttribute('aria-invalid');
        configuracion.error.textContent = '';
    };

    const validarCampo = (configuracion) => {
        const valor = configuracion.campo.value.trim();
        const mensajeError = configuracion.validar(valor);

        limpiarError(configuracion);
        if (mensajeError) {
            configuracion.campo.classList.add('is-invalid');
            configuracion.campo.setAttribute('aria-invalid', 'true');
            configuracion.error.textContent = mensajeError;
            return false;
        }

        return true;
    };

    const actualizarContador = () => {
        contadorMensaje.textContent = String(mensajeInput.value.length);
    };

    configuracionCampos.forEach((configuracion) => {
        const evento = configuracion.campo.tagName === 'SELECT' ? 'change' : 'input';

        configuracion.campo.addEventListener(evento, () => {
            limpiarError(configuracion);
            limpiarFeedback();
            ocultarCorreoPreparado();
            if (configuracion.campo === mensajeInput) {
                actualizarContador();
            }
        });

        configuracion.campo.addEventListener('blur', () => {
            validarCampo(configuracion);
        });
    });

    formulario.addEventListener('submit', (event) => {
        event.preventDefault();
        limpiarFeedback();
        ocultarCorreoPreparado();

        const camposInvalidos = configuracionCampos.filter((configuracion) => {
            return !validarCampo(configuracion);
        });

        if (camposInvalidos.length > 0) {
            mostrarFeedback('Revisa los campos marcados antes de preparar tu correo.', 'error');
            camposInvalidos[0].campo.focus();
            return;
        }

        const nombre = document.getElementById('contact-name').value.trim();
        const correo = document.getElementById('contact-email').value.trim();
        const motivo = document.getElementById('contact-topic').value;
        const mensaje = mensajeInput.value.trim();
        const asunto = `[Bike Store MX] ${motivo} - ${nombre}`;
        const cuerpo = [
            'Hola, equipo de Bike Store MX:',
            '',
            mensaje,
            '',
            `Nombre: ${nombre}`,
            `Correo de contacto: ${correo}`,
            `Motivo: ${motivo}`
        ].join('\r\n');

        enlaceCorreo.href = `mailto:${correoDestino}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
        enlaceCorreo.hidden = false;
        mostrarFeedback(
            'Tu mensaje está listo. Usa el botón "Abrir mi correo para enviarlo" y confirma el envío desde tu aplicación de correo.',
            'success'
        );
        feedback.focus();
    });

    actualizarContador();

    const cargarMetricasInicio = async () => {
        const API = window.StoreMX?.API;
        const Charts = window.StoreMX?.Charts;
        if (!API || !Charts) return;

        const [resProductos, resBlog] = await Promise.all([
            API.get('/products', { conAuth: false, cacheTtlMs: 60000 }).catch(() => null),
            API.get('/blog', { conAuth: false, cacheTtlMs: 60000 }).catch(() => null)
        ]);

        const productos = Array.isArray(resProductos?.data) ? resProductos.data : [];
        const articulos = Array.isArray(resBlog?.data) ? resBlog.data : [];
        Charts.renderizarInicio(productos, articulos);
    };

    cargarMetricasInicio();

    // Transición suave de imágenes de fondo al desplazarse entre secciones
    const seccionesInicio = Array.from(document.querySelectorAll('.home-section'));
    if ('IntersectionObserver' in window && seccionesInicio.length > 0) {
        const observador = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    entry.target.classList.toggle('is-in-view', entry.isIntersecting);
                });
            },
            { threshold: 0.18 }
        );
        seccionesInicio.forEach((sec) => observador.observe(sec));
    } else {
        seccionesInicio.forEach((sec) => sec.classList.add('is-in-view'));
    }
});
