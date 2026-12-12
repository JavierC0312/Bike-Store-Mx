// Bike Store MX-frontend/js/auth.js

const RUTA_DESTINO_POR_DEFECTO = 'catalog.html';
const RETRASO_REDIRECCION_MS = 1000;

document.addEventListener('DOMContentLoaded', () => {
    const authHelper = window.StoreMX?.Auth;
    const apiHelper = window.StoreMX?.API;

    const tabLogin = document.getElementById('tab-login');
    const tabRegister = document.getElementById('tab-register');
    const panelLogin = document.getElementById('panel-login');
    const panelRegister = document.getElementById('panel-register');
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    const feedbackBox = document.getElementById('auth-feedback');

    const btnLoginSubmit = document.getElementById('btn-login-submit');
    const btnRegisterSubmit = document.getElementById('btn-register-submit');
    const btnGoogle = document.getElementById('btn-google');
    const btnFacebook = document.getElementById('btn-facebook');

    const sessionNotice = document.getElementById('session-notice');
    const sessionNoticeText = document.getElementById('session-notice-text');
    const btnContinueSession = document.getElementById('btn-continue-session');
    const btnLogoutSession = document.getElementById('btn-logout-session');

    const botonesInteractivos = [btnLoginSubmit, btnRegisterSubmit, btnGoogle, btnFacebook];
    let solicitudEnCurso = false;

    const esCorreoValido = (correo) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo);

    const obtenerRutaDestino = () => {
        const params = new URLSearchParams(window.location.search);
        const redirect = params.get('redirect');
        if (!redirect) return RUTA_DESTINO_POR_DEFECTO;

        const rutaLimpia = redirect.trim();
        const esRelativaSegura =
            rutaLimpia.length > 0 &&
            !rutaLimpia.startsWith('//') &&
            !rutaLimpia.startsWith('\\') &&
            !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rutaLimpia);

        return esRelativaSegura ? rutaLimpia : RUTA_DESTINO_POR_DEFECTO;
    };

    const limpiarErroresCampos = () => {
        document.querySelectorAll('.form-control.is-invalid').forEach((campo) => {
            campo.classList.remove('is-invalid');
        });
    };

    const mostrarMensaje = (texto, tipo = 'error') => {
        feedbackBox.className = `alert-banner is-visible alert-${tipo}`;
        feedbackBox.setAttribute('role', tipo === 'error' ? 'alert' : 'status');
        feedbackBox.textContent = texto;
    };

    const limpiarMensaje = () => {
        feedbackBox.className = 'alert-banner';
        feedbackBox.textContent = '';
        limpiarErroresCampos();
    };

    const marcarCampoInvalido = (campo, mensaje) => {
        limpiarErroresCampos();
        campo.classList.add('is-invalid');
        campo.focus();
        mostrarMensaje(mensaje, 'error');
    };

    const establecerCarga = (botonActivo, cargando, textoCarga = 'Procesando...') => {
        solicitudEnCurso = cargando;

        botonesInteractivos.forEach((boton) => {
            if (!boton.dataset.textoOriginal) {
                boton.dataset.textoOriginal = boton.innerHTML;
            }
            boton.disabled = cargando;
        });

        if (cargando && botonActivo) {
            const spinner = document.createElement('span');
            spinner.className = 'spinner';
            spinner.setAttribute('aria-hidden', 'true');
            const textoNodo = document.createTextNode(textoCarga);
            botonActivo.replaceChildren(spinner, textoNodo);
        } else {
            botonesInteractivos.forEach((boton) => {
                if (boton.dataset.textoOriginal) {
                    boton.innerHTML = boton.dataset.textoOriginal;
                }
            });
        }
    };

    const cambiarModo = (modo) => {
        if (solicitudEnCurso) return;

        const esRegistro = modo === 'register';
        tabLogin.classList.toggle('active', !esRegistro);
        tabRegister.classList.toggle('active', esRegistro);
        tabLogin.setAttribute('aria-selected', String(!esRegistro));
        tabRegister.setAttribute('aria-selected', String(esRegistro));

        panelLogin.hidden = esRegistro;
        panelRegister.hidden = !esRegistro;

        document.title = esRegistro ? 'Crear Cuenta | Bike Store MX' : 'Iniciar Sesión | Bike Store MX';
        limpiarMensaje();
    };

    const enviarAutenticacion = async (endpoint, payload) => {
        if (apiHelper) {
            const result = await apiHelper.post(`/auth${endpoint}`, payload, {
                conAuth: false,
                manejarNoAutorizado: false
            });
            if (!result?.data?.token) {
                throw new Error('No se recibió un token válido del servidor.');
            }
            return result;
        }

        const response = await fetch(`http://localhost:3000/api/v1/auth${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        const result = await response.json().catch(() => null);

        if (!response.ok || !result || result.status !== 'success' || !result.data?.token) {
            const mensajeServidor = result && result.message
                ? result.message
                : 'No se pudo completar la autenticación. Intenta de nuevo.';
            throw new Error(mensajeServidor);
        }

        return result;
    };

    const guardarSesionYRedirigir = (data, mensajeExito) => {
        if (authHelper) {
            authHelper.guardarSesion(data.token, data.user || {});
        } else {
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user || {}));
        }

        mostrarMensaje(mensajeExito, 'success');
        const destino = obtenerRutaDestino();

        // Mantenemos los botones bloqueados durante la transición para evitar envíos duplicados
        botonesInteractivos.forEach((boton) => {
            boton.disabled = true;
        });

        setTimeout(() => {
            window.location.replace(destino);
        }, RETRASO_REDIRECCION_MS);
    };

    const verificarSesionActiva = () => {
        const token = authHelper ? authHelper.obtenerToken() : localStorage.getItem('token');
        if (!token) {
            sessionNotice.hidden = true;
            return;
        }

        let usuarioGuardado = null;
        if (authHelper) {
            usuarioGuardado = authHelper.obtenerUsuario();
        } else {
            try {
                usuarioGuardado = JSON.parse(localStorage.getItem('user') || 'null');
            } catch {
                usuarioGuardado = null;
            }
        }

        const identificador = usuarioGuardado?.first_name
            ? `${usuarioGuardado.first_name} ${usuarioGuardado.last_name || ''}`.trim()
            : (usuarioGuardado?.email || 'usuario');

        sessionNoticeText.textContent = `Ya tienes una sesión activa como ${identificador}.`;
        sessionNotice.hidden = false;
    };

    // Quitar marca de error cuando el usuario corrige el campo
    document.querySelectorAll('.form-control').forEach((campo) => {
        campo.addEventListener('input', () => {
            campo.classList.remove('is-invalid');
        });
    });

    // Alternar visibilidad de contraseñas
    document.querySelectorAll('.btn-toggle-password').forEach((boton) => {
        boton.addEventListener('click', () => {
            const inputObjetivo = document.getElementById(boton.dataset.target);
            if (!inputObjetivo) return;

            const mostrar = inputObjetivo.type === 'password';
            inputObjetivo.type = mostrar ? 'text' : 'password';
            boton.textContent = mostrar ? 'Ocultar' : 'Mostrar';
            boton.setAttribute('aria-pressed', String(mostrar));
        });
    });

    // Pestañas Login / Registro
    tabLogin.addEventListener('click', () => cambiarModo('login'));
    tabRegister.addEventListener('click', () => cambiarModo('register'));

    // Sesión activa: continuar o cerrar sesión
    btnContinueSession.addEventListener('click', () => {
        window.location.replace(obtenerRutaDestino());
    });

    btnLogoutSession.addEventListener('click', () => {
        if (authHelper) {
            authHelper.limpiarSesion();
        } else {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
        }
        sessionNotice.hidden = true;
        mostrarMensaje('Sesión cerrada correctamente.', 'info');
    });

    window.addEventListener('storemx:session-changed', () => {
        verificarSesionActiva();
    });

    // Envío de Inicio de Sesión
    loginForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (solicitudEnCurso) return;
        limpiarMensaje();

        const emailInput = document.getElementById('login-email');
        const passwordInput = document.getElementById('login-password');
        const email = emailInput.value.trim();
        const password = passwordInput.value;

        if (!email) {
            marcarCampoInvalido(emailInput, 'Ingresa tu correo electrónico.');
            return;
        }
        if (!esCorreoValido(email)) {
            marcarCampoInvalido(emailInput, 'Ingresa un correo electrónico válido.');
            return;
        }
        if (!password) {
            marcarCampoInvalido(passwordInput, 'Ingresa tu contraseña.');
            return;
        }

        establecerCarga(btnLoginSubmit, true, 'Ingresando...');
        try {
            const result = await enviarAutenticacion('/login', { email, password });
            guardarSesionYRedirigir(result.data, '¡Inicio de sesión exitoso! Redirigiendo...');
        } catch (error) {
            establecerCarga(btnLoginSubmit, false);
            const mensaje = error instanceof TypeError
                ? 'Error de conexión con el servidor. Verifica que la API esté activa.'
                : error.message;
            mostrarMensaje(mensaje, 'error');
        }
    });

    // Envío de Registro de Usuario
    registerForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (solicitudEnCurso) return;
        limpiarMensaje();

        const firstNameInput = document.getElementById('register-first-name');
        const lastNameInput = document.getElementById('register-last-name');
        const emailInput = document.getElementById('register-email');
        const passwordInput = document.getElementById('register-password');
        const confirmPasswordInput = document.getElementById('register-confirm-password');

        const first_name = firstNameInput.value.trim();
        const last_name = lastNameInput.value.trim();
        const email = emailInput.value.trim();
        const password = passwordInput.value;
        const confirmPassword = confirmPasswordInput.value;

        if (!first_name || first_name.length < 2) {
            marcarCampoInvalido(firstNameInput, 'Ingresa tu nombre (mínimo 2 caracteres).');
            return;
        }
        if (!last_name || last_name.length < 2) {
            marcarCampoInvalido(lastNameInput, 'Ingresa tu apellido (mínimo 2 caracteres).');
            return;
        }
        if (!email || !esCorreoValido(email)) {
            marcarCampoInvalido(emailInput, 'Ingresa un correo electrónico válido.');
            return;
        }
        if (!password || password.length < 6) {
            marcarCampoInvalido(passwordInput, 'La contraseña debe tener al menos 6 caracteres.');
            return;
        }
        if (password !== confirmPassword) {
            marcarCampoInvalido(confirmPasswordInput, 'Las contraseñas no coinciden.');
            return;
        }

        establecerCarga(btnRegisterSubmit, true, 'Creando cuenta...');
        try {
            const result = await enviarAutenticacion('/register', {
                first_name,
                last_name,
                email,
                password
            });
            guardarSesionYRedirigir(result.data, '¡Cuenta creada exitosamente! Redirigiendo...');
        } catch (error) {
            establecerCarga(btnRegisterSubmit, false);
            const mensaje = error instanceof TypeError
                ? 'Error de conexión con el servidor. Verifica que la API esté activa.'
                : error.message;
            mostrarMensaje(mensaje, 'error');
        }
    });

    // Simulación de OAuth con Google y Facebook para interactuar con la API
    const manejarInicioSocial = async (provider, boton) => {
        if (solicitudEnCurso) return;
        limpiarMensaje();

        const dummySocialUser = {
            email: `carlos.${provider}@gmail.com`,
            first_name: 'Carlos',
            last_name: 'Santana',
            provider
        };

        establecerCarga(boton, true, `Conectando con ${provider}...`);
        try {
            const result = await enviarAutenticacion('/oauth', dummySocialUser);
            guardarSesionYRedirigir(
                result.data,
                `¡Conectado exitosamente con ${provider.toUpperCase()}! Redirigiendo...`
            );
        } catch (error) {
            establecerCarga(boton, false);
            const mensaje = error instanceof TypeError
                ? 'Error de conexión al conectar con el proveedor social.'
                : error.message;
            mostrarMensaje(mensaje, 'error');
        }
    };

    btnGoogle.addEventListener('click', () => manejarInicioSocial('google', btnGoogle));
    btnFacebook.addEventListener('click', () => manejarInicioSocial('facebook', btnFacebook));

    // Inicialización según URL (?mode=register, #register o ?sesion=cerrada) y sesión guardada
    const paramsIniciales = new URLSearchParams(window.location.search);
    const modoInicial = paramsIniciales.get('mode');
    if (modoInicial === 'register' || window.location.hash === '#register') {
        cambiarModo('register');
    } else {
        cambiarModo('login');
    }

    if (paramsIniciales.get('sesion') === 'cerrada') {
        mostrarMensaje('Sesión cerrada correctamente.', 'info');
    }

    verificarSesionActiva();
});
