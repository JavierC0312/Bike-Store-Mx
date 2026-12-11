// store-mx-frontend/js/layout.js
// Componentes base compartidos: barra de navegación dinámica por sesión/rol, footer y notificaciones visuales.

(function (global) {
    'use strict';

    const obtenerAuth = () => global.StoreMX?.Auth || null;

    const resolverRuta = (archivo) => {
        const auth = obtenerAuth();
        if (auth && typeof auth.resolverRutaVista === 'function') {
            return auth.resolverRutaVista(archivo);
        }
        return global.location?.pathname?.includes('/views/') ? archivo : `views/${archivo}`;
    };

    const obtenerArchivoActual = () => {
        const ruta = global.location?.pathname || '';
        const segmento = ruta.split('/').pop();
        return segmento || 'index.html';
    };

    const obtenerNombreVisible = (usuario) => {
        if (!usuario || typeof usuario !== 'object') return 'Usuario';
        const nombreCompleto = [usuario.first_name, usuario.last_name]
            .filter(Boolean)
            .join(' ')
            .trim();
        return nombreCompleto || usuario.email || 'Usuario';
    };

    const obtenerEnlacesNavegacion = (autenticado, rolId) => {
        const enlaces = [
            { etiqueta: 'Inicio', archivo: 'index.html' },
            { etiqueta: 'Catálogo', archivo: 'catalog.html' },
            { etiqueta: 'Blog', archivo: 'blog.html' }
        ];

        if (!autenticado) {
            return enlaces;
        }

        if (rolId === 2) {
            enlaces.push(
                { etiqueta: 'Carrito', archivo: 'cart.html' },
                { etiqueta: 'Favoritos', archivo: 'favorites.html' },
                { etiqueta: 'Pedidos', archivo: 'orders.html' },
                { etiqueta: 'Soporte', archivo: 'support.html' }
            );
        } else if (rolId === 3) {
            enlaces.push(
                { etiqueta: 'Soporte', archivo: 'support.html' },
                { etiqueta: 'Panel Vendedor', archivo: 'seller.html' }
            );
        } else if (rolId === 4) {
            enlaces.push(
                { etiqueta: 'Soporte', archivo: 'support.html' },
                { etiqueta: 'Panel Admin', archivo: 'admin.html' }
            );
        } else if (rolId === 5) {
            enlaces.push({ etiqueta: 'Panel Técnico', archivo: 'tech.html' });
        }

        return enlaces;
    };

    const crearElemento = (tag, className, texto) => {
        const el = document.createElement(tag);
        if (className) el.className = className;
        if (texto !== undefined) el.textContent = texto;
        return el;
    };

    const asegurarContenedorToasts = () => {
        let contenedor = document.getElementById('storemx-toast-container');
        if (!contenedor) {
            contenedor = crearElemento('div', 'toast-container');
            contenedor.id = 'storemx-toast-container';
            contenedor.setAttribute('aria-live', 'polite');
            document.body.appendChild(contenedor);
        }
        return contenedor;
    };

    const mostrarToast = (mensaje, tipo = 'info', duracionMs = 3500) => {
        if (!mensaje || !document.body) return;

        const contenedor = asegurarContenedorToasts();
        const toast = crearElemento('div', `toast toast-${tipo}`);
        toast.setAttribute('role', tipo === 'error' ? 'alert' : 'status');

        const texto = crearElemento('span', '', mensaje);
        const btnCerrar = crearElemento('button', 'toast-close', '×');
        btnCerrar.type = 'button';
        btnCerrar.setAttribute('aria-label', 'Cerrar notificación');

        const cerrar = () => {
            if (toast.parentNode) {
                toast.parentNode.removeChild(toast);
            }
        };

        btnCerrar.addEventListener('click', cerrar);
        toast.append(texto, btnCerrar);
        contenedor.appendChild(toast);

        if (duracionMs > 0) {
            global.setTimeout(cerrar, duracionMs);
        }
    };

    const renderizarNavbar = (objetivo, opciones = {}) => {
        const contenedor = typeof objetivo === 'string'
            ? document.querySelector(objetivo)
            : objetivo;

        if (!contenedor) return;

        const auth = obtenerAuth();
        const autenticado = auth ? auth.estaAutenticado() : false;
        const usuario = autenticado && auth ? auth.obtenerUsuario() : null;
        const rol = auth ? auth.obtenerRolUsuario(usuario) : { id: 1, etiqueta: 'Visitante' };
        const archivoActual = opciones.paginaActual || obtenerArchivoActual();

        contenedor.classList.add('site-header');

        const nav = crearElemento('nav', 'navbar');
        nav.setAttribute('aria-label', 'Navegación principal');

        // Marca
        const brand = crearElemento('a', 'navbar-brand');
        brand.href = resolverRuta('index.html');
        brand.append(
            document.createTextNode('STORE '),
            crearElemento('span', 'navbar-brand-accent', 'MX')
        );

        // Botón hamburguesa móvil
        const toggleBtn = crearElemento('button', 'navbar-toggle', 'Menú');
        toggleBtn.type = 'button';
        toggleBtn.setAttribute('aria-expanded', 'false');
        toggleBtn.setAttribute('aria-controls', 'navbar-menu');

        const menu = crearElemento('div', 'navbar-menu');
        menu.id = 'navbar-menu';

        toggleBtn.addEventListener('click', () => {
            const abierto = menu.classList.toggle('is-open');
            toggleBtn.setAttribute('aria-expanded', String(abierto));
        });

        // Enlaces de navegación adaptados a rol
        const listaEnlaces = crearElemento('ul', 'navbar-links');
        const enlaces = obtenerEnlacesNavegacion(autenticado, rol.id);

        enlaces.forEach((enlace) => {
            const li = document.createElement('li');
            const a = crearElemento('a', 'navbar-link', enlace.etiqueta);
            a.href = resolverRuta(enlace.archivo);
            if (archivoActual === enlace.archivo) {
                a.classList.add('is-active');
                a.setAttribute('aria-current', 'page');
            }
            li.appendChild(a);
            listaEnlaces.appendChild(li);
        });

        // Zona de sesión (Visitante vs Sesión Iniciada)
        const zonaSesion = crearElemento('div', 'navbar-session');

        if (autenticado) {
            const badge = crearElemento('div', 'user-badge');
            const nombreSpan = crearElemento('span', 'user-name', obtenerNombreVisible(usuario));
            const rolSpan = crearElemento('span', 'role-pill', rol.etiqueta);
            badge.append(nombreSpan, rolSpan);

            const btnLogout = crearElemento('button', 'btn-nav btn-nav-logout', 'Cerrar sesión');
            btnLogout.type = 'button';
            btnLogout.id = 'navbar-logout-btn';
            btnLogout.addEventListener('click', () => {
                const enLogin = obtenerArchivoActual() === 'login.html';
                if (auth) {
                    auth.cerrarSesion({ redirigir: !enLogin });
                } else {
                    global.localStorage.removeItem('token');
                    global.localStorage.removeItem('user');
                    if (!enLogin) {
                        global.location.replace(resolverRuta('login.html?sesion=cerrada'));
                    }
                }
                if (enLogin) {
                    mostrarToast('Sesión cerrada correctamente.', 'info');
                }
            });

            zonaSesion.append(badge, btnLogout);
        } else {
            const linkLogin = crearElemento('a', 'btn-nav', 'Iniciar Sesión');
            linkLogin.href = resolverRuta('login.html');

            const linkRegister = crearElemento('a', 'btn-nav btn-nav-primary', 'Registrarse');
            linkRegister.href = resolverRuta('login.html?mode=register');

            zonaSesion.append(linkLogin, linkRegister);
        }

        menu.append(listaEnlaces, zonaSesion);
        nav.append(brand, toggleBtn, menu);
        contenedor.replaceChildren(nav);
    };

    const renderizarFooter = (objetivo) => {
        const contenedor = typeof objetivo === 'string'
            ? document.querySelector(objetivo)
            : objetivo;

        if (!contenedor) return;

        contenedor.classList.add('site-footer');

        const wrapper = crearElemento('div', 'footer-container');
        const grid = crearElemento('div', 'footer-grid');

        // Columna 1: Identidad de marca
        const colMarca = crearElemento('div');
        const brandTitle = crearElemento('p', 'footer-brand');
        brandTitle.append(
            document.createTextNode('STORE '),
            crearElemento('span', 'footer-brand-accent', 'MX')
        );
        const descripcion = crearElemento(
            'p',
            'footer-description',
            'Bicicletas, refacciones y equipamiento con herencia clásica y rendimiento moderno para cada ruta.'
        );
        colMarca.append(brandTitle, descripcion);

        // Columna 2: Navegación rápida
        const colEnlaces = crearElemento('div');
        colEnlaces.appendChild(crearElemento('h2', 'footer-title', 'Explorar'));
        const ulEnlaces = crearElemento('ul', 'footer-links');

        [
            { etiqueta: 'Inicio', archivo: 'index.html' },
            { etiqueta: 'Catálogo de bicicletas', archivo: 'catalog.html' },
            { etiqueta: 'Blog de ciclismo', archivo: 'blog.html' },
            { etiqueta: 'Acceso / Registro', archivo: 'login.html' }
        ].forEach((item) => {
            const li = document.createElement('li');
            const a = crearElemento('a', 'footer-link', item.etiqueta);
            a.href = resolverRuta(item.archivo);
            li.appendChild(a);
            ulEnlaces.appendChild(li);
        });
        colEnlaces.appendChild(ulEnlaces);

        // Columna 3: Contacto
        const colContacto = crearElemento('div');
        colContacto.appendChild(crearElemento('h2', 'footer-title', 'Contacto y Taller'));
        const ulContacto = crearElemento('ul', 'footer-contact-list');
        [
            'Ciudad de México, MX',
            'Lun a Sáb: 9:00 - 19:00 hrs',
            'contacto@storemx.com'
        ].forEach((dato) => {
            ulContacto.appendChild(crearElemento('li', '', dato));
        });
        colContacto.appendChild(ulContacto);

        grid.append(colMarca, colEnlaces, colContacto);

        // Barra inferior
        const anio = new Date().getFullYear();
        const bottom = crearElemento('div', 'footer-bottom');
        bottom.append(
            crearElemento('span', '', `© ${anio} Store MX. Todos los derechos reservados.`),
            crearElemento('span', '', 'Ciclismo urbano, ruta y montaña')
        );

        wrapper.append(grid, bottom);
        contenedor.replaceChildren(wrapper);
    };

    const inicializarLayout = (opciones = {}) => {
        const navbarEl = document.getElementById('app-navbar') ||
            document.querySelector('[data-storemx-navbar]');
        const footerEl = document.getElementById('app-footer') ||
            document.querySelector('[data-storemx-footer]');

        const paginaActual = opciones.paginaActual || document.body?.dataset?.page;

        if (navbarEl) {
            renderizarNavbar(navbarEl, { paginaActual });
            global.addEventListener('storemx:session-changed', () => {
                renderizarNavbar(navbarEl, { paginaActual });
            });
            global.addEventListener('storemx:unauthorized', (event) => {
                renderizarNavbar(navbarEl, { paginaActual });
                const mensaje = event.detail?.mensaje || 'Tu sesión expiró. Inicia sesión de nuevo.';
                mostrarToast(mensaje, 'error');
            });
        }

        if (footerEl) {
            renderizarFooter(footerEl);
        }
    };

    document.addEventListener('DOMContentLoaded', () => {
        inicializarLayout();
    });

    global.StoreMX = global.StoreMX || {};
    global.StoreMX.UI = {
        mostrarToast,
        renderizarNavbar,
        renderizarFooter,
        inicializarLayout
    };
})(window);
