// Bike Store MX-frontend/js/layout.js
// Componentes base compartidos: barra de navegación dinámica por sesión/rol, footer y notificaciones visuales.

(function (global) {
    'use strict';

    const obtenerAuth = () => global.StoreMX?.Auth || null;
    const obtenerAPI = () => global.StoreMX?.API || null;
    const CLAVE_CARRITO_INVITADO = 'storemx_cart_guest';
    let cantidadCarritoEnMemoria = null;
    let dropdownListenersRegistrados = false;
    let focusTrapRegistrado = false;

    const resolverRuta = (archivo) => {
        const auth = obtenerAuth();
        if (auth && typeof auth.resolverRutaVista === 'function') {
            return auth.resolverRutaVista(archivo);
        }
        return global.location?.pathname?.includes('/views/') ? archivo : `views/${archivo}`;
    };

    const resolverRutaAsset = (rutaRelativa) => {
        const limpia = String(rutaRelativa || '').replace(/^\/+/, '');
        return global.location?.pathname?.includes('/views/') ? `../${limpia}` : limpia;
    };

    const obtenerImagenPorCategoria = (categoria = '') => {
        const clave = String(categoria || '')
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase()
            .trim();

        if (clave.includes('ropa') || clave.includes('jersey') || clave.includes('guante')) {
            return resolverRutaAsset('assets/img/cat-ropa.jpg');
        }
        if (clave.includes('refaccion') || clave.includes('componente') || clave.includes('taller')) {
            return resolverRutaAsset('assets/img/cat-refacciones.webp');
        }
        if (clave.includes('accesorio') || clave.includes('casco') || clave.includes('luz')) {
            return resolverRutaAsset('assets/img/cat-accesorios.webp');
        }
        if (clave.includes('mecanica')) {
            return resolverRutaAsset('assets/img/blog-mecanica.jpg');
        }
        if (clave.includes('montana')) {
            return resolverRutaAsset('assets/img/blog-montana.jpg');
        }
        if (clave.includes('ruta')) {
            return resolverRutaAsset('assets/img/blog-ruta.jpg');
        }
        if (clave.includes('blog') || clave.includes('comunidad') || clave.includes('urbano')) {
            return resolverRutaAsset('assets/img/banner-taller.jpg');
        }
        if (clave.includes('bicicleta')) {
            return resolverRutaAsset('assets/img/cat-bicicletas.webp');
        }
        return resolverRutaAsset('assets/img/hero-bike.webp');
    };

    const aplicarImagenSegura = (imgEl, urlPrincipal, categoria = '') => {
        if (!imgEl) return;
        const fallbackUrl = obtenerImagenPorCategoria(categoria);
        const srcLimpio = typeof urlPrincipal === 'string' ? urlPrincipal.trim() : '';

        imgEl.addEventListener('error', () => {
            if (imgEl.dataset.fallbackApplied === 'true') return;
            imgEl.dataset.fallbackApplied = 'true';
            imgEl.src = fallbackUrl;
        });

        imgEl.src = srcLimpio || fallbackUrl;
    };

    const crearLogoMarca = (claseImagen) => {
        const logo = document.createElement('img');
        logo.className = claseImagen;
        logo.src = resolverRutaAsset('assets/img/logo-bike-store-mx.webp');
        logo.alt = 'Logo Bike Store MX';
        logo.decoding = 'async';
        logo.addEventListener('error', () => {
            logo.hidden = true;
        });
        return logo;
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

    const contarItemsCarritoInvitado = () => {
        try {
            const raw = global.localStorage?.getItem(CLAVE_CARRITO_INVITADO);
            if (!raw) return 0;
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) return 0;
            return parsed.reduce((acc, it) => acc + Math.max(0, Number(it?.quantity) || 0), 0);
        } catch {
            return 0;
        }
    };

    const pintarBadgeCarrito = (cantidad) => {
        const badgeEl = typeof document.getElementById === 'function'
            ? document.getElementById('navbar-cart-badge')
            : null;
        if (!badgeEl) return;

        const total = Math.max(0, Number(cantidad) || 0);
        if (total <= 0) {
            badgeEl.hidden = true;
            badgeEl.textContent = '0';
            badgeEl.removeAttribute('aria-label');
            return;
        }
        badgeEl.textContent = total > 99 ? '99+' : String(total);
        badgeEl.setAttribute('aria-label', `${total} artículos en el carrito`);
        badgeEl.hidden = false;
    };

    const actualizarBadgeCarrito = async (cantidadOverride = null) => {
        const auth = obtenerAuth();
        const autenticado = auth ? auth.estaAutenticado() : false;
        const rol = auth ? auth.obtenerRolUsuario() : { id: 1 };

        if (!autenticado) {
            cantidadCarritoEnMemoria = contarItemsCarritoInvitado();
            pintarBadgeCarrito(cantidadCarritoEnMemoria);
            return;
        }

        if (rol.id !== 2) {
            cantidadCarritoEnMemoria = 0;
            pintarBadgeCarrito(0);
            return;
        }

        if (typeof cantidadOverride === 'number' && !Number.isNaN(cantidadOverride)) {
            cantidadCarritoEnMemoria = Math.max(0, cantidadOverride);
            pintarBadgeCarrito(cantidadCarritoEnMemoria);
            return;
        }

        const api = obtenerAPI();
        if (!api || typeof api.get !== 'function') {
            pintarBadgeCarrito(cantidadCarritoEnMemoria || 0);
            return;
        }

        try {
            const res = await api.get('/cart', { manejarNoAutorizado: false });
            const items = Array.isArray(res?.data?.items) ? res.data.items : [];
            cantidadCarritoEnMemoria = items.reduce((acc, it) => acc + Math.max(1, Number(it?.quantity) || 1), 0);
            pintarBadgeCarrito(cantidadCarritoEnMemoria);
        } catch {
            pintarBadgeCarrito(cantidadCarritoEnMemoria || 0);
        }
    };

    const obtenerEnlacesNavegacion = (autenticado, rolId) => {
        const enlaces = [
            { etiqueta: 'Inicio', archivo: 'index.html' },
            { etiqueta: 'Catálogo', archivo: 'catalog.html' },
            { etiqueta: 'Blog', archivo: 'blog.html' }
        ];

        if (!autenticado) {
            enlaces.push({ etiqueta: 'Carrito', archivo: 'cart.html', esCarrito: true });
            return enlaces;
        }

        if (rolId === 2) {
            enlaces.push({ etiqueta: 'Carrito', archivo: 'cart.html', esCarrito: true });
            return enlaces;
        }

        if (rolId === 3) {
            enlaces.push({ etiqueta: 'Panel Vendedor', archivo: 'seller.html' });
        } else if (rolId === 4) {
            enlaces.push({ etiqueta: 'Panel Admin', archivo: 'admin.html' });
        } else if (rolId === 5) {
            enlaces.push({ etiqueta: 'Panel Técnico', archivo: 'maintenance.html' });
        }

        enlaces.push({ etiqueta: 'Mi Perfil', archivo: 'profile.html' });

        return enlaces;
    };

    const cerrarTodosDropdownsCuenta = () => {
        if (typeof document.querySelectorAll !== 'function') return;
        document.querySelectorAll('.nav-account-dropdown').forEach((wrap) => {
            const btn = wrap.querySelector('.nav-account-trigger');
            const menu = wrap.querySelector('.nav-account-menu');
            if (btn) btn.setAttribute('aria-expanded', 'false');
            if (menu) menu.hidden = true;
        });
    };

    const registrarEventosDropdownCuenta = () => {
        if (dropdownListenersRegistrados || typeof document.addEventListener !== 'function') return;
        dropdownListenersRegistrados = true;

        document.addEventListener('click', (event) => {
            if (typeof document.querySelectorAll !== 'function') return;
            document.querySelectorAll('.nav-account-dropdown').forEach((wrap) => {
                if (typeof wrap.contains === 'function' && !wrap.contains(event.target)) {
                    const btn = wrap.querySelector('.nav-account-trigger');
                    const menu = wrap.querySelector('.nav-account-menu');
                    if (btn) btn.setAttribute('aria-expanded', 'false');
                    if (menu) menu.hidden = true;
                }
            });
        });

        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') {
                cerrarTodosDropdownsCuenta();
            }
        });
    };

    const registrarFocusTrapModales = () => {
        if (focusTrapRegistrado || typeof document.addEventListener !== 'function') return;
        focusTrapRegistrado = true;

        document.addEventListener('keydown', (event) => {
            if (event.key !== 'Tab' || typeof document.querySelectorAll !== 'function') return;

            const modales = Array.from(document.querySelectorAll('[role="dialog"][aria-modal="true"]'))
                .filter((dlg) => !dlg.hidden && !dlg.closest('[hidden]'));
            if (modales.length === 0) return;

            const modalActivo = modales[modales.length - 1];
            const enfocables = Array.from(
                modalActivo.querySelectorAll(
                    'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
                )
            ).filter((el) => !el.hidden && !el.closest('[hidden]') && el.offsetParent !== null);

            if (enfocables.length === 0) {
                event.preventDefault();
                modalActivo.focus();
                return;
            }

            const primero = enfocables[0];
            const ultimo = enfocables[enfocables.length - 1];

            if (!modalActivo.contains(document.activeElement)) {
                event.preventDefault();
                (event.shiftKey ? ultimo : primero).focus();
                return;
            }

            if (event.shiftKey && (document.activeElement === primero || document.activeElement === modalActivo)) {
                event.preventDefault();
                ultimo.focus();
            } else if (!event.shiftKey && document.activeElement === ultimo) {
                event.preventDefault();
                primero.focus();
            }
        });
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
            crearLogoMarca('navbar-brand-logo'),
            document.createTextNode('BIKE STORE '),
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
            const a = crearElemento('a', 'navbar-link');
            a.href = resolverRuta(enlace.archivo);

            if (enlace.esCarrito) {
                a.classList.add('navbar-cart-link');
                const textoSpan = crearElemento('span', '', enlace.etiqueta);
                const badgeSpan = crearElemento('span', 'cart-badge', '0');
                badgeSpan.id = 'navbar-cart-badge';
                badgeSpan.hidden = true;
                a.append(textoSpan, badgeSpan);
            } else {
                a.textContent = enlace.etiqueta;
            }

            if (archivoActual === enlace.archivo) {
                a.classList.add('is-active');
                a.setAttribute('aria-current', 'page');
            }
            li.appendChild(a);
            listaEnlaces.appendChild(li);
        });

        // Zona de sesión (Visitante vs Sesión Iniciada)
        const zonaSesion = crearElemento('div', 'navbar-session');

        const ejecutarLogout = () => {
            const enLogin = obtenerArchivoActual() === 'login.html';
            cantidadCarritoEnMemoria = null;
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
        };

        if (autenticado && rol.id === 2) {
            registrarEventosDropdownCuenta();
            const dropdown = crearElemento('div', 'nav-account-dropdown');

            const rutasCuenta = [
                { etiqueta: 'Mi Perfil', archivo: 'profile.html' },
                { etiqueta: 'Favoritos', archivo: 'favorites.html' },
                { etiqueta: 'Mis Pedidos', archivo: 'orders.html' },
                { etiqueta: 'Soporte', archivo: 'support.html' }
            ];
            const enVistaCuenta = rutasCuenta.some((item) => item.archivo === archivoActual);

            const trigger = crearElemento('button', 'nav-account-trigger');
            trigger.type = 'button';
            trigger.setAttribute('aria-expanded', 'false');
            trigger.setAttribute('aria-haspopup', 'menu');
            if (enVistaCuenta) {
                trigger.classList.add('is-active');
            }

            const nombreSpan = crearElemento('span', 'user-name', obtenerNombreVisible(usuario));
            const rolSpan = crearElemento('span', 'role-pill', rol.etiqueta);
            const caretSpan = crearElemento('span', 'nav-account-caret', '▾');
            caretSpan.setAttribute('aria-hidden', 'true');
            trigger.append(nombreSpan, rolSpan, caretSpan);

            const accountMenu = crearElemento('div', 'nav-account-menu');
            accountMenu.setAttribute('role', 'menu');
            accountMenu.hidden = true;

            rutasCuenta.forEach((item) => {
                const a = crearElemento('a', 'nav-account-item', item.etiqueta);
                a.href = resolverRuta(item.archivo);
                a.setAttribute('role', 'menuitem');
                if (archivoActual === item.archivo) {
                    a.classList.add('is-active');
                    a.setAttribute('aria-current', 'page');
                }
                accountMenu.appendChild(a);
            });

            const separador = crearElemento('div', 'nav-account-divider');
            separador.setAttribute('role', 'separator');

            const btnLogout = crearElemento('button', 'nav-account-item nav-account-logout', 'Cerrar sesión');
            btnLogout.type = 'button';
            btnLogout.id = 'navbar-logout-btn';
            btnLogout.setAttribute('role', 'menuitem');
            btnLogout.addEventListener('click', () => {
                cerrarTodosDropdownsCuenta();
                ejecutarLogout();
            });

            accountMenu.append(separador, btnLogout);

            trigger.addEventListener('click', (event) => {
                event.stopPropagation();
                const estabaAbierto = !accountMenu.hidden;
                cerrarTodosDropdownsCuenta();
                accountMenu.hidden = estabaAbierto;
                trigger.setAttribute('aria-expanded', String(!estabaAbierto));
            });

            dropdown.append(trigger, accountMenu);
            zonaSesion.appendChild(dropdown);
        } else if (autenticado) {
            const badge = crearElemento('div', 'user-badge');
            const nombreSpan = crearElemento('span', 'user-name', obtenerNombreVisible(usuario));
            const rolSpan = crearElemento('span', 'role-pill', rol.etiqueta);
            badge.append(nombreSpan, rolSpan);

            const btnLogout = crearElemento('button', 'btn-nav btn-nav-logout', 'Cerrar sesión');
            btnLogout.type = 'button';
            btnLogout.id = 'navbar-logout-btn';
            btnLogout.addEventListener('click', ejecutarLogout);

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

        if (!autenticado) {
            pintarBadgeCarrito(contarItemsCarritoInvitado());
        } else if (rol.id === 2) {
            actualizarBadgeCarrito();
        }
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
            crearLogoMarca('footer-brand-logo'),
            document.createTextNode('BIKE STORE '),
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

        const auth = obtenerAuth();
        const autenticado = auth ? auth.estaAutenticado() : false;
        const rol = auth ? auth.obtenerRolUsuario() : { id: 1 };

        const enlacesFooter = [
            { etiqueta: 'Inicio', archivo: 'index.html' },
            { etiqueta: 'Catálogo de bicicletas', archivo: 'catalog.html' },
            { etiqueta: 'Blog de ciclismo', archivo: 'blog.html' }
        ];
        if (!autenticado || rol.id === 2) {
            enlacesFooter.push({ etiqueta: 'Carrito de compras', archivo: 'cart.html' });
        }
        enlacesFooter.push(
            autenticado
                ? { etiqueta: 'Mi Perfil', archivo: 'profile.html' }
                : { etiqueta: 'Acceso / Registro', archivo: 'login.html' }
        );

        enlacesFooter.forEach((item) => {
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
            crearElemento('span', '', `© ${anio} Bike Store MX. Todos los derechos reservados.`),
            crearElemento('span', '', 'Ciclismo urbano, ruta y montaña')
        );

        wrapper.append(grid, bottom);
        contenedor.replaceChildren(wrapper);
    };

    const inicializarLayout = (opciones = {}) => {
        registrarFocusTrapModales();
        const navbarEl = document.getElementById('app-navbar') ||
            document.querySelector('[data-storemx-navbar]');
        const footerEl = document.getElementById('app-footer') ||
            document.querySelector('[data-storemx-footer]');

        const paginaActual = opciones.paginaActual || document.body?.dataset?.page;

        if (navbarEl) {
            renderizarNavbar(navbarEl, { paginaActual });
            if (navbarEl.dataset.layoutListeners !== 'true') {
                navbarEl.dataset.layoutListeners = 'true';
                global.addEventListener('storemx:session-changed', (event) => {
                    if (event?.detail?.redirigiendo) return;
                    cantidadCarritoEnMemoria = null;
                    renderizarNavbar(navbarEl, { paginaActual });
                    if (footerEl) renderizarFooter(footerEl);
                });
                global.addEventListener('storemx:cart-updated', (event) => {
                    actualizarBadgeCarrito(event?.detail?.cantidad ?? null);
                });
                global.addEventListener('storage', (event) => {
                    if (event.key === CLAVE_CARRITO_INVITADO) {
                        actualizarBadgeCarrito();
                    }
                });
                global.addEventListener('storemx:unauthorized', (event) => {
                    cantidadCarritoEnMemoria = null;
                    renderizarNavbar(navbarEl, { paginaActual });
                    if (footerEl) renderizarFooter(footerEl);
                    const mensaje = event.detail?.mensaje || 'Tu sesión expiró. Inicia sesión de nuevo.';
                    mostrarToast(mensaje, 'error');
                });
            }
        }

        if (footerEl) {
            renderizarFooter(footerEl);
        }
    };

    const renderizarPaginacion = (contenedor, opciones = {}) => {
        const totalElementos = Math.max(0, Number(opciones.totalElementos) || 0);
        const porPagina = Math.max(1, Number(opciones.porPagina) || 6);
        const totalPaginas = Math.max(1, Math.ceil(totalElementos / porPagina));
        const pagina = Math.min(totalPaginas, Math.max(1, Number(opciones.paginaActual) || 1));
        const inicio = (pagina - 1) * porPagina;
        const fin = Math.min(inicio + porPagina, totalElementos);
        const onCambiarPagina = opciones.onCambiarPagina;

        if (!contenedor) {
            return { pagina, totalPaginas, inicio, fin };
        }

        if (totalElementos <= porPagina) {
            contenedor.hidden = true;
            contenedor.replaceChildren();
            return { pagina: 1, totalPaginas: 1, inicio: 0, fin: totalElementos };
        }

        const nav = document.createElement('nav');
        nav.className = 'pagination-bar';
        nav.setAttribute('aria-label', 'Paginación de resultados');

        const btnPrev = document.createElement('button');
        btnPrev.type = 'button';
        btnPrev.className = 'pagination-btn';
        btnPrev.textContent = '← Anterior';
        btnPrev.disabled = pagina <= 1;
        btnPrev.addEventListener('click', () => {
            if (pagina > 1 && typeof onCambiarPagina === 'function') {
                onCambiarPagina(pagina - 1);
            }
        });

        const info = document.createElement('span');
        info.className = 'pagination-info';
        info.textContent = `Página ${pagina} de ${totalPaginas} · Mostrando ${inicio + 1}–${fin} de ${totalElementos}`;

        const btnNext = document.createElement('button');
        btnNext.type = 'button';
        btnNext.className = 'pagination-btn';
        btnNext.textContent = 'Siguiente →';
        btnNext.disabled = pagina >= totalPaginas;
        btnNext.addEventListener('click', () => {
            if (pagina < totalPaginas && typeof onCambiarPagina === 'function') {
                onCambiarPagina(pagina + 1);
            }
        });

        nav.append(btnPrev, info, btnNext);
        contenedor.replaceChildren(nav);
        contenedor.hidden = false;

        return { pagina, totalPaginas, inicio, fin };
    };

    document.addEventListener('DOMContentLoaded', () => {
        inicializarLayout();
    });

    global.StoreMX = global.StoreMX || {};
    global.StoreMX.UI = {
        mostrarToast,
        renderizarNavbar,
        renderizarFooter,
        inicializarLayout,
        renderizarPaginacion,
        obtenerImagenPorCategoria,
        aplicarImagenSegura,
        resolverRutaAsset,
        actualizarBadgeCarrito
    };
})(window);
