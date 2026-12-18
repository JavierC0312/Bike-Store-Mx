// store-mx-frontend/js/charts.js
// Gráficos estadísticos con Chart.js en paleta vintage Bike Store MX y respaldo textual si no hay red.

(function (global) {
    'use strict';

    const PALETA = {
        verdeBosque: '#1b4332',
        verdePremium: '#2d6a4f',
        cafeCuero: '#6f452c',
        naranjaQuemado: '#b45309',
        negroCarbon: '#1a1a1a',
        rojoAcento: '#b3393b',
        verdeSuave: 'rgba(45, 106, 79, 0.2)',
        cafeSuave: 'rgba(111, 69, 44, 0.2)'
    };

    const instancias = new Map();

    const obtenerCssColor = (varName, respaldo) => {
        try {
            const val = global.getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
            return val || respaldo;
        } catch {
            return respaldo;
        }
    };

    const destruirSiExiste = (canvasId) => {
        const previa = instancias.get(canvasId);
        if (previa && typeof previa.destroy === 'function') {
            previa.destroy();
            instancias.delete(canvasId);
        }
    };

    const renderizarGrafico = (canvasId, config, fallbackId, fallbackTexto) => {
        const canvas = document.getElementById(canvasId);
        const fallbackEl = fallbackId ? document.getElementById(fallbackId) : null;

        if (!canvas) return null;

        if (!config || typeof config !== 'object' || typeof global.Chart !== 'function') {
            destruirSiExiste(canvasId);
            if (fallbackEl) {
                fallbackEl.textContent = fallbackTexto || 'Sin datos disponibles para graficar.';
                fallbackEl.hidden = false;
            }
            return null;
        }

        if (fallbackEl) {
            fallbackEl.hidden = true;
        }

        destruirSiExiste(canvasId);
        const chart = new global.Chart(canvas, config);
        instancias.set(canvasId, chart);
        return chart;
    };

    const agruparPorCategoria = (productos = []) => {
        const mapa = new Map();
        productos.forEach((p) => {
            const nombre = p?.categories?.name || p?.category_name || 'Sin categoría';
            const actual = mapa.get(nombre) || { count: 0, stock: 0, available: 0 };
            const stock = Math.max(0, Number(p.stock) || 0);
            actual.count += 1;
            actual.stock += stock;
            if (stock > 0) actual.available += 1;
            mapa.set(nombre, actual);
        });
        return mapa;
    };

    const clasificarNivelLog = (log) => {
        const texto = `${log?.action || ''} ${JSON.stringify(log?.details || '')}`.toLowerCase();
        if (texto.includes('error') || texto.includes('fail') || texto.includes('fallo') || texto.includes('denegado')) {
            return 'error';
        }
        if (texto.includes('warn') || texto.includes('cambio_de_rol') || texto.includes('alerta') || texto.includes('bloqueo')) {
            return 'warn';
        }
        return 'info';
    };

    const renderizarInicio = (productos = [], articulos = []) => {
        const mapa = agruparPorCategoria(productos);
        const etiquetas = Array.from(mapa.keys());
        const conteos = etiquetas.map((k) => mapa.get(k).count);
        const stocks = etiquetas.map((k) => mapa.get(k).stock);

        const kpiProducts = document.getElementById('home-kpi-products');
        const kpiCategories = document.getElementById('home-kpi-categories');
        const kpiBlog = document.getElementById('home-kpi-blog');
        const kpiStock = document.getElementById('home-kpi-stock');

        const totalStock = stocks.reduce((a, b) => a + b, 0);
        [kpiProducts, kpiCategories, kpiBlog, kpiStock].forEach((el) => {
            if (el) el.classList.remove('skeleton', 'skeleton-kpi');
        });
        if (kpiProducts) kpiProducts.textContent = String(productos.length);
        if (kpiCategories) kpiCategories.textContent = String(etiquetas.length);
        if (kpiBlog) kpiBlog.textContent = String(articulos.length);
        if (kpiStock) kpiStock.textContent = String(totalStock);

        const catCanvas = document.getElementById('home-categories-chart');
        const stockCanvas = document.getElementById('home-stock-chart');
        const catCard = catCanvas && typeof catCanvas.closest === 'function'
            ? catCanvas.closest('.chart-card')
            : null;
        const stockCard = stockCanvas && typeof stockCanvas.closest === 'function'
            ? stockCanvas.closest('.chart-card')
            : null;
        const chartsGrid = stockCard && typeof stockCard.closest === 'function'
            ? stockCard.closest('.charts-grid')
            : null;
        const stockTitleEl = stockCard ? stockCard.querySelector('.chart-card-title') : null;
        const stockSubtitleEl = stockCard ? stockCard.querySelector('.chart-card-subtitle') : null;

        if (etiquetas.length === 0) {
            if (catCard) catCard.hidden = false;
            if (chartsGrid) chartsGrid.classList.remove('charts-grid-single');
            if (stockTitleEl) stockTitleEl.textContent = 'Inventario por categoría';
            if (stockSubtitleEl) stockSubtitleEl.textContent = 'Unidades totales disponibles para envío inmediato.';
            const msg = 'Conecta el backend en el puerto 3000 para visualizar la distribución real del catálogo.';
            renderizarGrafico('home-categories-chart', null, 'home-categories-fallback', msg);
            renderizarGrafico('home-stock-chart', null, 'home-stock-fallback', msg);
            return;
        }

        if (etiquetas.length <= 1) {
            destruirSiExiste('home-categories-chart');
            if (catCard) catCard.hidden = true;
            if (chartsGrid) chartsGrid.classList.add('charts-grid-single');
            if (stockTitleEl) stockTitleEl.textContent = 'Inventario por producto';
            if (stockSubtitleEl) stockSubtitleEl.textContent = 'Unidades disponibles de los productos activos en catálogo.';

            const topProductos = productos.slice(0, 8);
            const etiquetasProductos = topProductos.map((p) => {
                const nombre = String(p?.name || 'Producto').trim();
                return nombre.length > 22 ? `${nombre.slice(0, 19)}...` : nombre;
            });
            const stockProductos = topProductos.map((p) => Math.max(0, Number(p?.stock) || 0));
            const resumenProductos = topProductos
                .map((p, i) => `${p?.name || 'Producto'}: ${stockProductos[i]} uds.`)
                .join(' · ');

            renderizarGrafico(
                'home-stock-chart',
                {
                    type: 'bar',
                    data: {
                        labels: etiquetasProductos,
                        datasets: [{
                            label: 'Unidades en inventario',
                            data: stockProductos,
                            backgroundColor: obtenerCssColor('--verde-premium', PALETA.verdePremium),
                            borderColor: obtenerCssColor('--verde-bosque', PALETA.verdeBosque),
                            borderWidth: 1,
                            borderRadius: 4,
                            maxBarThickness: 72
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        plugins: { legend: { display: false } },
                        scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
                    }
                },
                'home-stock-fallback',
                `Inventario actual: ${resumenProductos}`
            );
            return;
        }

        if (catCard) catCard.hidden = false;
        if (chartsGrid) chartsGrid.classList.remove('charts-grid-single');
        if (stockTitleEl) stockTitleEl.textContent = 'Inventario por categoría';
        if (stockSubtitleEl) stockSubtitleEl.textContent = 'Unidades totales disponibles para envío inmediato.';

        const resumenTexto = etiquetas.map((c, i) => `${c}: ${conteos[i]} prod. (${stocks[i]} uds.)`).join(' · ');

        renderizarGrafico(
            'home-categories-chart',
            {
                type: 'doughnut',
                data: {
                    labels: etiquetas,
                    datasets: [{
                        data: conteos,
                        backgroundColor: [
                            obtenerCssColor('--verde-bosque', PALETA.verdeBosque),
                            obtenerCssColor('--cafe-cuero', PALETA.cafeCuero),
                            obtenerCssColor('--naranja-quemado', PALETA.naranjaQuemado),
                            obtenerCssColor('--verde-premium', PALETA.verdePremium),
                            obtenerCssColor('--negro-carbon', PALETA.negroCarbon)
                        ],
                        borderWidth: 2,
                        borderColor: '#ffffff'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { position: 'bottom' }
                    }
                }
            },
            'home-categories-fallback',
            `Distribución por categoría: ${resumenTexto}`
        );

        renderizarGrafico(
            'home-stock-chart',
            {
                type: 'bar',
                data: {
                    labels: etiquetas,
                    datasets: [{
                        label: 'Unidades en inventario',
                        data: stocks,
                        backgroundColor: obtenerCssColor('--verde-premium', PALETA.verdePremium),
                        borderColor: obtenerCssColor('--verde-bosque', PALETA.verdeBosque),
                        borderWidth: 1,
                        borderRadius: 4,
                        maxBarThickness: 72
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
                }
            },
            'home-stock-fallback',
            `Inventario por categoría: ${resumenTexto}`
        );
    };

    const renderizarCatalogo = (productos = []) => {
        const panel = document.getElementById('catalog-chart-panel');
        if (!panel) return;

        if (!Array.isArray(productos) || productos.length === 0) {
            destruirSiExiste('catalog-availability-chart');
            panel.hidden = true;
            return;
        }

        panel.hidden = false;
        const mapa = agruparPorCategoria(productos);
        const etiquetas = Array.from(mapa.keys());
        const disponibles = etiquetas.map((k) => mapa.get(k).available);
        const agotados = etiquetas.map((k) => mapa.get(k).count - mapa.get(k).available);
        const resumen = etiquetas.map((k, i) => `${k}: ${disponibles[i]} disp. / ${agotados[i]} agot.`).join(' · ');

        renderizarGrafico(
            'catalog-availability-chart',
            {
                type: 'bar',
                data: {
                    labels: etiquetas,
                    datasets: [
                        {
                            label: 'Disponibles',
                            data: disponibles,
                            backgroundColor: obtenerCssColor('--verde-premium', PALETA.verdePremium),
                            borderRadius: 4,
                            maxBarThickness: 72
                        },
                        {
                            label: 'Agotados',
                            data: agotados,
                            backgroundColor: obtenerCssColor('--rojo-acento', PALETA.rojoAcento),
                            borderRadius: 4,
                            maxBarThickness: 72
                        }
                    ]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        x: { stacked: true },
                        y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } }
                    }
                }
            },
            'catalog-chart-fallback',
            `Disponibilidad actual: ${resumen}`
        );
    };

    const renderizarProducto = (producto, todosProductos = []) => {
        const card = document.getElementById('product-chart-card');
        if (!card || !producto) return;

        card.hidden = false;
        const cat = producto?.categories?.name || producto?.category_name || 'Catálogo';
        const promedioBackend = Number(producto.category_average_price);
        let promedioCategoria = Number.isFinite(promedioBackend) && promedioBackend > 0 ? promedioBackend : null;

        if (promedioCategoria === null) {
            const paresCategoria = Array.isArray(todosProductos)
                ? todosProductos.filter((p) => (p?.categories?.name || p?.category_name || 'Catálogo') === cat)
                : [];
            promedioCategoria = paresCategoria.length > 0
                ? paresCategoria.reduce((acc, p) => acc + (Number(p.price) || 0), 0) / paresCategoria.length
                : Number(producto.price) || 0;
        }

        const precioProducto = Number(producto.price) || 0;
        const resumen = `${producto.name}: $${precioProducto.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN vs promedio ${cat}: $${promedioCategoria.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN`;

        renderizarGrafico(
            'product-comparison-chart',
            {
                type: 'bar',
                data: {
                    labels: [producto.name || 'Producto actual', `Promedio ${cat}`],
                    datasets: [{
                        label: 'Precio (MXN)',
                        data: [precioProducto, Math.round(promedioCategoria * 100) / 100],
                        backgroundColor: [
                            obtenerCssColor('--verde-bosque', PALETA.verdeBosque),
                            obtenerCssColor('--naranja-quemado', PALETA.naranjaQuemado)
                        ],
                        borderRadius: 4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            callbacks: {
                                label: (ctx) => `$${Number(ctx.parsed?.y || 0).toLocaleString('es-MX', {
                                    minimumFractionDigits: 2,
                                    maximumFractionDigits: 2
                                })} MXN`
                            }
                        }
                    },
                    scales: {
                        y: {
                            beginAtZero: true,
                            ticks: {
                                callback: (val) => `$${Number(val).toLocaleString('es-MX')}`
                            }
                        }
                    }
                }
            },
            'product-chart-fallback',
            resumen
        );
    };

    const renderizarMantenimiento = (resultadosModulos = [], healthData = null, logs = []) => {
        const labelsMod = resultadosModulos.map((r) => r.nombre);
        const tiemposMod = resultadosModulos.map((r) => r.duracion);

        if (healthData?.latencia_bd_ms !== undefined) {
            labelsMod.unshift('Supabase BD');
            tiemposMod.unshift(Number(healthData.latencia_bd_ms) || 0);
        }

        const resumenLatencia = labelsMod.map((l, i) => `${l}: ${tiemposMod[i]} ms`).join(' · ');

        renderizarGrafico(
            'maintenance-latency-chart',
            {
                type: 'bar',
                data: {
                    labels: labelsMod,
                    datasets: [{
                        label: 'Latencia (ms)',
                        data: tiemposMod,
                        backgroundColor: labelsMod.map((_, i) => (
                            i === 0
                                ? obtenerCssColor('--naranja-quemado', PALETA.naranjaQuemado)
                                : obtenerCssColor('--verde-premium', PALETA.verdePremium)
                        )),
                        borderRadius: 4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }
                }
            },
            'maintenance-latency-fallback',
            `Tiempos medidos: ${resumenLatencia}`
        );

        const conteoNiveles = { info: 0, warn: 0, error: 0 };
        logs.forEach((log) => {
            conteoNiveles[clasificarNivelLog(log)] += 1;
        });

        const resumenLogs = `info: ${conteoNiveles.info} · warn: ${conteoNiveles.warn} · error: ${conteoNiveles.error}`;

        renderizarGrafico(
            'maintenance-logs-chart',
            {
                type: 'doughnut',
                data: {
                    labels: ['Info', 'Warn', 'Error'],
                    datasets: [{
                        data: [conteoNiveles.info, conteoNiveles.warn, conteoNiveles.error],
                        backgroundColor: [
                            obtenerCssColor('--verde-premium', PALETA.verdePremium),
                            obtenerCssColor('--naranja-quemado', PALETA.naranjaQuemado),
                            obtenerCssColor('--rojo-acento', PALETA.rojoAcento)
                        ],
                        borderWidth: 2,
                        borderColor: '#ffffff'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { position: 'bottom' } }
                }
            },
            'maintenance-logs-fallback',
            `Distribución de logs (${logs.length}): ${resumenLogs}`
        );
    };

    const destruirTodos = () => {
        instancias.forEach((chart) => {
            if (chart && typeof chart.destroy === 'function') {
                chart.destroy();
            }
        });
        instancias.clear();
    };

    global.StoreMX = global.StoreMX || {};
    global.StoreMX.Charts = {
        renderizarGrafico,
        destruirTodos,
        renderizarInicio,
        renderizarCatalogo,
        renderizarProducto,
        renderizarMantenimiento
    };
})(window);
