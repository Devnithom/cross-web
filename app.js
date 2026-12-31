const API_URL = 'https://erp-cross.onrender.com/api/catalogo/';
const NUMERO_WHATSAPP = '51903232721';

function optimizarUrlImagen(url, ancho = 1000) {
    if (typeof url !== 'string' || !url.includes('res.cloudinary.com') || !/\/upload\//.test(url)) {
        return url;
    }

    const [ruta, sufijo] = url.split(/(?=[?#])/, 2);
    if (/\.(?:mp4|webm)$/i.test(ruta)) return url;
    const segmentos = ruta.split('/upload/');
    const rutaPosterior = segmentos[1] || '';
    const primerSegmento = rutaPosterior.split('/')[0];
    const parametrosTransformacion = /(?:^|,)(?:a|ac|af|ar|b|bo|c|d|dpr|dl|dn|du|e|eo|f|fl|g|h|if|ki|l|o|p|pg|q|r|s|so|t|u|vc|w|x|y|z)_[^,/]+/i;
    const yaOptimizada = parametrosTransformacion.test(primerSegmento);

    if (yaOptimizada) return url;
    return `${segmentos[0]}/upload/f_auto,q_auto,w_${ancho},c_limit/${rutaPosterior}${sufijo || ''}`;
}

const UI = {
    elementos: {
        banner: document.getElementById('banner-promos'),
        carrusel: document.getElementById('carrusel-categorias-sec'),
        historia: document.getElementById('seccion-historia'),
        catalogoMain: document.getElementById('main-catalogo'),
        catalogoContenedor: document.getElementById('catalogo-container'),
        navMenu: document.getElementById('nav-menu'),
        enlacesMenu: document.querySelectorAll('.navegacion a')
    },

    renderizarInicio() {
        if (this.elementos.banner) this.elementos.banner.style.display = 'block';
        if (this.elementos.carrusel) this.elementos.carrusel.style.display = 'block';
        if (this.elementos.historia) this.elementos.historia.style.display = 'flex';
        if (this.elementos.catalogoMain) this.elementos.catalogoMain.style.display = 'none';
    },

    renderizarCategoria() {
        if (this.elementos.banner) this.elementos.banner.style.display = 'none';
        if (this.elementos.carrusel) this.elementos.carrusel.style.display = 'none';
        if (this.elementos.historia) this.elementos.historia.style.display = 'none';
        if (this.elementos.catalogoMain) this.elementos.catalogoMain.style.display = 'block';
        window.scrollTo({ top: 0, behavior: 'smooth' });
    },

    resaltarMenuActivo(categoriaActual) {
        this.elementos.enlacesMenu.forEach(enlace => {
            enlace.classList.remove('activo');
            const href = enlace.getAttribute('href') || '';
            if (categoriaActual && href.includes(`categoria=${categoriaActual}`)) {
                enlace.classList.add('activo');
            } else if (!categoriaActual && (href === 'index.html' || href === '')) {
                enlace.classList.add('activo');
            }
        });
    }
};

function normalizarTexto(valor) {
    return String(valor == null ? '' : valor)
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, ' ');
}

function crearElemento(etiqueta, clase, texto) {
    const elemento = document.createElement(etiqueta);
    if (clase) elemento.className = clase;
    if (texto != null) elemento.textContent = texto;
    return elemento;
}

function obtenerListaProductos(respuesta) {
    if (Array.isArray(respuesta)) return respuesta;
    if (!respuesta || typeof respuesta !== 'object') {
        throw new Error('La API devolvió un formato de catálogo no reconocido.');
    }

    const lista = respuesta.productos || respuesta.results || respuesta.items;
    if (!Array.isArray(lista)) {
        throw new Error('La API no contiene una lista de productos válida.');
    }
    return lista;
}

async function obtenerProductos() {
    const controlador = new AbortController();
    const temporizador = window.setTimeout(() => controlador.abort(), 90000);

    try {
        const respuesta = await fetch(API_URL, {
            signal: controlador.signal,
            headers: { Accept: 'application/json' }
        });

        if (!respuesta.ok) {
            throw new Error(`El catálogo respondió con estado ${respuesta.status}.`);
        }

        return obtenerListaProductos(await respuesta.json());
    } finally {
        window.clearTimeout(temporizador);
    }
}

function obtenerVariantes(producto) {
    return Array.isArray(producto.variantes) ? producto.variantes : [];
}

function obtenerMedios(producto) {
    const multimedia = Array.isArray(producto.multimedia) ? producto.multimedia : [];
    const mediosValidos = multimedia.filter(medio => medio && (medio.url || medio.src));

    if (mediosValidos.length) {
        return mediosValidos.slice().sort((a, b) => {
            const ordenA = Number(a.orden);
            const ordenB = Number(b.orden);
            return (Number.isFinite(ordenA) ? ordenA : 0) - (Number.isFinite(ordenB) ? ordenB : 0);
        });
    }

    return [producto.foto_pecho_url, producto.foto_espalda_url]
        .filter(Boolean)
        .map((url, orden) => ({ url, orden, color: '', etiqueta: '' }));
}

function obtenerColorDelMedio(medio, variantes) {
    const colorAsignado = String(medio.color || '').trim();
    if (colorAsignado) return colorAsignado;

    const listaVariantes = Array.isArray(variantes) ? variantes : [];
    const etiqueta = String(medio.etiqueta || '').trim();
    const etiquetaNormalizada = normalizarTexto(etiqueta);
    if (!etiquetaNormalizada) return '';

    const coloresVariantes = [...new Set(listaVariantes
        .map(variante => String(variante.color || '').trim())
        .filter(Boolean))].sort((a, b) => b.length - a.length);
    const disenos = [...new Set(listaVariantes
        .map(variante => String(variante.diseno || variante.acabado_tipo || '').trim())
        .filter(Boolean))]
        .sort((a, b) => b.length - a.length);
    const disenoAlFinal = disenos.find(diseno =>
        etiquetaNormalizada.endsWith(normalizarTexto(diseno))
    );

    const colorDeEtiqueta = disenoAlFinal
        ? etiqueta.split(/\s+/).slice(0, -disenoAlFinal.split(/\s+/).length).join(' ').replace(/[\s·,:-]+$/, '').trim()
        : etiqueta;
    const colorDeVariante = coloresVariantes.find(color =>
        normalizarTexto(color) === normalizarTexto(colorDeEtiqueta)
    );
    if (colorDeVariante) return colorDeVariante;
    if (disenoAlFinal && colorDeEtiqueta) return colorDeEtiqueta;

    return coloresVariantes.find(color =>
        etiquetaNormalizada.includes(normalizarTexto(color))
    ) || etiqueta;
}

function obtenerColores(producto, medios) {
    const colores = [
        ...obtenerVariantes(producto).map(variante => variante.color),
        ...medios.map(medio => obtenerColorDelMedio(medio, obtenerVariantes(producto)))
    ].map(color => String(color || '').trim()).filter(Boolean);
    const coloresUnicos = new Map();

    colores.forEach(color => {
        const clave = normalizarTexto(color);
        if (clave && !coloresUnicos.has(clave)) coloresUnicos.set(clave, color);
    });

    return [...coloresUnicos.values()];
}

function obtenerColorCss(color) {
    const normalizado = normalizarTexto(color);
    const colores = {
        negro: '#202124',
        perla: '#e8e4dc',
        blanco: '#f7f7f5',
        crema: '#eee8dc',
        beige: '#cbb9a2',
        arena: '#cbb9a2',
        'verde pino': '#355343',
        verde: '#536b55',
        azul: '#405b79',
        gris: '#85898b',
        marron: '#765b4a',
        rojo: '#9e4444'
    };
    if (/^#[0-9a-f]{3,8}$/i.test(String(color || ''))) return color;
    return colores[normalizado] || '#aeb4b5';
}

function obtenerEstadoStock(variante) {
    const cantidadFuente = variante.stock != null ? variante.stock : variante.cantidad_visible;
    const cantidad = cantidadFuente == null || cantidadFuente === '' ? null : Number(cantidadFuente);
    const estado = normalizarTexto(variante.estado);
    const agotadoPorEstado = /agotad|sin stock|no disponible/.test(estado);
    const agotado = Number.isFinite(cantidad) ? cantidad <= 0 : agotadoPorEstado;

    let etiqueta = agotado ? 'Sin stock' : 'Disponible';
    if (!agotado && Number.isFinite(cantidad)) etiqueta = `${cantidad} disponibles`;
    else if (!agotado && estado.includes('pocas')) etiqueta = 'Pocas unidades';

    return { agotado, etiqueta };
}

function obtenerDisenoVariante(variante) {
    return String(variante.diseno || variante.acabado_tipo || 'Clásico').trim();
}

function obtenerUrlDetalle(producto) {
    const usaSlug = producto.id == null && producto.slug != null;
    const parametro = usaSlug ? 'slug' : 'id';
    const identificador = usaSlug ? producto.slug : producto.id;
    return `producto.html?${parametro}=${encodeURIComponent(String(identificador))}`;
}

function crearEsqueleto() {
    const tarjeta = crearElemento('article', 'erp-skeleton', null);
    tarjeta.setAttribute('aria-hidden', 'true');
    tarjeta.append(
        crearElemento('div', 'erp-skeleton-media', null),
        crearElemento('div', 'erp-skeleton-line erp-skeleton-line-larga', null),
        crearElemento('div', 'erp-skeleton-line', null),
        crearElemento('div', 'erp-skeleton-line erp-skeleton-line-corta', null)
    );
    return tarjeta;
}

function mostrarCarga(contenedor, detalle) {
    contenedor.replaceChildren();
    if (detalle) {
        contenedor.append(crearEsqueleto());
        return;
    }

    const estado = crearElemento('p', 'erp-catalogo-estado', 'Conectando con el catálogo… puede tardar un momento al iniciar el servidor.');
    estado.setAttribute('role', 'status');
    contenedor.append(estado, crearEsqueleto(), crearEsqueleto(), crearEsqueleto());
}

function mostrarError(contenedor, mensaje, reintentar) {
    contenedor.replaceChildren();
    const estado = crearElemento('div', 'erp-error', null);
    const texto = crearElemento('p', '', mensaje);
    texto.setAttribute('role', 'alert');
    const boton = crearElemento('button', 'erp-reintentar', 'Reintentar');
    boton.type = 'button';
    boton.addEventListener('click', reintentar);
    estado.append(texto, boton);
    contenedor.append(estado);
}

function crearGaleria(producto, medios, colorInicial, variantes, esDetalle) {
    const contenedor = crearElemento('div', 'erp-galeria-contenedor', null);
    const galeria = crearElemento('div', 'erp-galeria', null);
    const marco = crearElemento('div', 'erp-galeria-marco', null);
    const miniaturas = crearElemento('div', 'erp-miniaturas', null);
    const anterior = crearElemento('button', 'erp-media-flecha erp-media-anterior', '<');
    const siguiente = crearElemento('button', 'erp-media-flecha erp-media-siguiente', '>');
    let mediosActivos = [];
    let indiceActual = 0;
    let colorActual = colorInicial;

    anterior.type = 'button';
    siguiente.type = 'button';
    anterior.setAttribute('aria-label', 'Ver imagen anterior');
    siguiente.setAttribute('aria-label', 'Ver imagen siguiente');

    function renderizarMiniaturas() {
        miniaturas.replaceChildren();
        if (!esDetalle || mediosActivos.length < 2) {
            miniaturas.hidden = true;
            return;
        }

        miniaturas.hidden = false;
        mediosActivos.forEach((medio, indice) => {
            const boton = crearElemento('button', 'erp-miniatura', null);
            const url = String(medio.url || medio.src);
            const ruta = url.split(/[?#]/)[0].toLowerCase();
            const esVideo = /video/i.test(String(medio.tipo || '')) || /\.(mp4|webm)$/.test(ruta);
            boton.type = 'button';
            boton.classList.toggle('activa', indice === indiceActual);
            boton.setAttribute('aria-label', `Seleccionar ${esVideo ? 'video' : 'imagen'} ${indice + 1} de ${mediosActivos.length}`);
            boton.setAttribute('aria-pressed', String(indice === indiceActual));

            if (esVideo) {
                boton.append(crearElemento('span', 'erp-miniatura-video', 'Video'));
            } else {
                const imagen = crearElemento('img', '', null);
                imagen.src = optimizarUrlImagen(url, 300);
                imagen.alt = medio.etiqueta || `Miniatura ${indice + 1} de ${producto.nombre || 'la prenda'}`;
                imagen.loading = 'lazy';
                imagen.decoding = 'async';
                imagen.addEventListener('error', () => imagen.remove(), { once: true });
                boton.append(imagen);
            }

            boton.addEventListener('click', () => {
                indiceActual = indice;
                renderizarMedio();
            });
            miniaturas.append(boton);
        });
    }

    function renderizarMedio() {
        marco.replaceChildren();
        const medio = mediosActivos[indiceActual];
        if (!medio) {
            marco.classList.add('sin-medio');
            marco.append(crearElemento('span', 'erp-media-vacio', 'Imagen no disponible para este color'));
            anterior.hidden = true;
            siguiente.hidden = true;
            renderizarMiniaturas();
            return;
        }

        marco.classList.remove('sin-medio');
        const url = String(medio.url || medio.src);
        const ruta = url.split(/[?#]/)[0].toLowerCase();
        const esVideo = /video/i.test(String(medio.tipo || '')) || /\.(mp4|webm)$/.test(ruta);
        const visual = crearElemento(esVideo ? 'video' : 'img', 'erp-media-visual', null);

        if (esVideo) {
            visual.src = url;
            visual.controls = true;
            visual.preload = 'metadata';
            visual.playsInline = true;
            visual.setAttribute('aria-label', `Video de ${producto.nombre || 'la prenda'}`);
        } else {
            visual.src = optimizarUrlImagen(url, esDetalle ? 1200 : 900);
            visual.alt = medio.etiqueta || `${producto.nombre || 'Prenda'}${colorActual ? ` en color ${colorActual}` : ''}`;
            visual.loading = 'lazy';
            visual.decoding = 'async';
            visual.addEventListener('error', () => {
                marco.classList.add('sin-medio');
                marco.replaceChildren(crearElemento('span', 'erp-media-vacio', 'Imagen no disponible'));
            }, { once: true });
        }

        marco.append(visual);
        anterior.hidden = mediosActivos.length < 2;
        siguiente.hidden = mediosActivos.length < 2;
        renderizarMiniaturas();
    }

    function seleccionarColor(color) {
        colorActual = color;
        const colorNormalizado = normalizarTexto(color);
        const coloresDeMedios = medios.map(medio => obtenerColorDelMedio(medio, variantes));
        const coincidencias = medios.filter((medio, indice) =>
            normalizarTexto(coloresDeMedios[indice]) === colorNormalizado
        );
        mediosActivos = coincidencias.length
            ? coincidencias
            : medios.filter((medio, indice) => !coloresDeMedios[indice]);
        indiceActual = 0;
        renderizarMedio();
    }

    anterior.addEventListener('click', () => {
        indiceActual = (indiceActual - 1 + mediosActivos.length) % mediosActivos.length;
        renderizarMedio();
    });
    siguiente.addEventListener('click', () => {
        indiceActual = (indiceActual + 1) % mediosActivos.length;
        renderizarMedio();
    });

    galeria.append(marco, anterior, siguiente);
    contenedor.append(galeria, miniaturas);
    seleccionarColor(colorInicial);
    return { elemento: contenedor, seleccionarColor };
}

function crearVistaProducto(producto, opciones) {
    const esDetalle = Boolean(opciones && opciones.detalle);
    const variantes = obtenerVariantes(producto);
    const medios = obtenerMedios(producto);
    const colores = obtenerColores(producto, medios);
    const variantesColor = color => variantes.filter(variante =>
        normalizarTexto(variante.color) === normalizarTexto(color)
    );
    const primeraVarianteDisponible = lista =>
        lista.find(variante => !obtenerEstadoStock(variante).agotado) || lista[0] || null;

    let colorActual = colores[0] || '';
    let disenoActual = '';
    let tallaActual = '';
    let varianteActual = null;
    const tarjeta = crearElemento('article', 'tarjeta-prenda erp-product-card', null);

    if (esDetalle) tarjeta.classList.add('erp-product-detalle');
    if (opciones && opciones.protagonista) tarjeta.classList.add('erp-product-protagonista');

    const galeria = crearGaleria(producto, medios, colorActual, variantes, esDetalle);
    const selectorColores = crearElemento('div', 'erp-colores', null);
    const etiquetaColor = crearElemento('p', 'erp-color-actual', colorActual ? `Color: ${colorActual}` : 'Color no especificado');
    const datos = crearElemento('div', 'info-prenda erp-product-info', null);
    const categoria = crearElemento('p', 'categoria erp-categoria', producto.categoria || 'CROSS');
    const titulo = crearElemento('h2', 'erp-producto-titulo', null);
    const descripcion = crearElemento('p', 'erp-descripcion', producto.descripcion || 'Detalles de esta prenda próximamente.');
    const precio = crearElemento('p', 'precio erp-precio', null);
    const tituloVariantes = crearElemento('h3', 'erp-subtitulo-variantes', 'Tallas y diseños');
    const opcionesVariantes = crearElemento('div', 'erp-selector-variantes', null);
    const grupoDisenos = crearElemento('div', 'erp-grupo-opciones', null);
    const etiquetaDiseno = crearElemento('span', 'erp-etiqueta-opciones', 'Diseño');
    const botonesDiseno = crearElemento('div', 'erp-opciones-botones', null);
    const grupoTallas = crearElemento('div', 'erp-grupo-opciones', null);
    const etiquetaTalla = crearElemento('span', 'erp-etiqueta-opciones', 'Talla');
    const botonesTalla = crearElemento('div', 'erp-opciones-botones', null);
    const estadoStock = crearElemento('p', 'erp-stock-estado', '');
    const pedido = crearElemento('a', 'btn-comprar erp-pedido', 'Pedir por WhatsApp');

    if (!esDetalle) {
        const enlaceTitulo = crearElemento('a', '', producto.nombre || 'Modelo CROSS');
        enlaceTitulo.href = obtenerUrlDetalle(producto);
        titulo.append(enlaceTitulo);
    } else {
        titulo.textContent = producto.nombre || 'Modelo CROSS';
    }

    const precioNumerico = Number(producto.precio_venta != null ? producto.precio_venta : producto.precio);
    precio.textContent = Number.isFinite(precioNumerico) ? `S/ ${precioNumerico.toFixed(2)}` : 'Precio por consultar';

    grupoDisenos.append(etiquetaDiseno, botonesDiseno);
    grupoTallas.append(etiquetaTalla, botonesTalla);
    opcionesVariantes.append(grupoDisenos, grupoTallas);

    const mediaContenedor = crearElemento('div', 'erp-product-media', null);
    mediaContenedor.append(galeria.elemento);
    if (colores.length) {
        colores.forEach(color => {
            const swatch = crearElemento('button', 'erp-swatch', null);
            swatch.type = 'button';
            swatch.style.setProperty('--swatch-color', obtenerColorCss(color));
            swatch.setAttribute('aria-label', `Seleccionar color ${color}`);
            swatch.setAttribute('aria-pressed', String(normalizarTexto(color) === normalizarTexto(colorActual)));
            if (normalizarTexto(color) === normalizarTexto(colorActual)) swatch.classList.add('activo');

            swatch.addEventListener('click', () => {
                colorActual = color;
                varianteActual = primeraVarianteDisponible(variantesColor(colorActual));
                disenoActual = varianteActual ? obtenerDisenoVariante(varianteActual) : '';
                tallaActual = varianteActual && varianteActual.talla ? String(varianteActual.talla) : '';
                etiquetaColor.textContent = `Color: ${colorActual}`;
                selectorColores.querySelectorAll('.erp-swatch').forEach(elemento => {
                    const activo = elemento === swatch;
                    elemento.classList.toggle('activo', activo);
                    elemento.setAttribute('aria-pressed', String(activo));
                });
                galeria.seleccionarColor(colorActual);
                renderizarVariantes();
                actualizarPedido();
            });
            selectorColores.append(swatch);
        });
        mediaContenedor.append(selectorColores, etiquetaColor);
    } else {
        etiquetaColor.textContent = 'Color no especificado';
        mediaContenedor.append(etiquetaColor);
    }

    function renderizarVariantes() {
        botonesDiseno.replaceChildren();
        botonesTalla.replaceChildren();
        const disponiblesPorColor = variantesColor(colorActual);

        if (!disponiblesPorColor.length) {
            estadoStock.textContent = 'No hay tallas registradas para este color.';
            estadoStock.classList.toggle('agotado', variantes.length > 0);
            return;
        }

        const disenos = [...new Set(disponiblesPorColor.map(obtenerDisenoVariante))];
        const tallas = [...new Set(disponiblesPorColor
            .map(variante => String(variante.talla || '').trim())
            .filter(Boolean))].sort((a, b) => {
                const ordenTallas = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];
                const indiceA = ordenTallas.indexOf(a.toUpperCase());
                const indiceB = ordenTallas.indexOf(b.toUpperCase());
                if (indiceA >= 0 && indiceB >= 0) return indiceA - indiceB;
                if (indiceA >= 0) return -1;
                if (indiceB >= 0) return 1;
                return a.localeCompare(b, 'es', { numeric: true });
            });
        const combinar = (diseno, talla) => disponiblesPorColor.filter(variante =>
            normalizarTexto(obtenerDisenoVariante(variante)) === normalizarTexto(diseno) &&
            normalizarTexto(variante.talla) === normalizarTexto(talla)
        );
        const sinStock = lista => lista.length > 0 && lista.every(variante =>
            obtenerEstadoStock(variante).agotado
        );

        disenos.forEach(diseno => {
            const opcion = crearElemento('button', 'erp-opcion erp-opcion-diseno', diseno);
            opcion.type = 'button';
            opcion.classList.toggle('activa', normalizarTexto(diseno) === normalizarTexto(disenoActual));
            const coincidencias = combinar(diseno, tallaActual);
            opcion.classList.toggle('agotada', sinStock(coincidencias));
            opcion.classList.toggle('sin-combinacion', !coincidencias.length);
            opcion.setAttribute('aria-pressed', String(normalizarTexto(diseno) === normalizarTexto(disenoActual)));
            if (sinStock(coincidencias)) opcion.title = 'Sin stock para la talla seleccionada';
            opcion.addEventListener('click', () => {
                disenoActual = diseno;
                const coincidenciaActual = combinar(disenoActual, tallaActual);
                if (coincidenciaActual.length) {
                    varianteActual = primeraVarianteDisponible(coincidenciaActual);
                } else {
                    varianteActual = primeraVarianteDisponible(disponiblesPorColor.filter(variante =>
                        normalizarTexto(obtenerDisenoVariante(variante)) === normalizarTexto(disenoActual)
                    ));
                    tallaActual = varianteActual && varianteActual.talla ? String(varianteActual.talla) : '';
                }
                renderizarVariantes();
                actualizarPedido();
            });
            botonesDiseno.append(opcion);
        });

        tallas.forEach(talla => {
            const opcion = crearElemento('button', 'erp-opcion erp-opcion-talla', talla);
            const coincidencias = combinar(disenoActual, talla);
            opcion.type = 'button';
            opcion.classList.toggle('activa', normalizarTexto(talla) === normalizarTexto(tallaActual));
            opcion.classList.toggle('agotada', sinStock(coincidencias));
            opcion.classList.toggle('sin-combinacion', !coincidencias.length);
            opcion.setAttribute('aria-pressed', String(normalizarTexto(talla) === normalizarTexto(tallaActual)));
            if (sinStock(coincidencias)) opcion.title = 'Sin stock';
            else if (!coincidencias.length) opcion.title = 'Combinación no disponible';
            opcion.addEventListener('click', () => {
                tallaActual = talla;
                const coincidencia = combinar(disenoActual, tallaActual);
                varianteActual = primeraVarianteDisponible(coincidencia);
                renderizarVariantes();
                actualizarPedido();
            });
            botonesTalla.append(opcion);
        });

        if (varianteActual) {
            const stock = obtenerEstadoStock(varianteActual);
            estadoStock.textContent = stock.etiqueta;
            estadoStock.classList.toggle('agotado', stock.agotado);
        } else {
            estadoStock.textContent = 'La combinación elegida no está disponible.';
            estadoStock.classList.add('agotado');
        }
    }

    function actualizarPedido() {
        const varianteRequerida = variantes.length > 0;
        const stock = varianteActual ? obtenerEstadoStock(varianteActual) : null;
        const puedePedir = !varianteRequerida || Boolean(varianteActual && !stock.agotado);

        pedido.classList.toggle('is-disabled', !puedePedir);
        pedido.setAttribute('aria-disabled', String(!puedePedir));
        if (!puedePedir) {
            pedido.href = '#';
            pedido.onclick = event => event.preventDefault();
            pedido.textContent = varianteActual ? 'Sin stock disponible' : 'Combinación no disponible';
            return;
        }

        const partes = [
            `Hola CROSS, me interesa el modelo ${producto.nombre || 'CROSS'}.`,
            `Color seleccionado: ${colorActual || 'por confirmar'}.`
        ];
        if (varianteActual) {
            partes.push(`Diseño: ${disenoActual}.`);
            partes.push(`Talla: ${tallaActual}.`);
        }
        pedido.href = `https://wa.me/${NUMERO_WHATSAPP}?text=${encodeURIComponent(partes.join(' '))}`;
        pedido.target = '_blank';
        pedido.rel = 'noopener noreferrer';
        pedido.onclick = null;
        pedido.textContent = 'Pedir por WhatsApp';
    }

    datos.append(categoria, titulo);
    if (!esDetalle) {
        const enlaceDetalle = crearElemento('a', 'erp-ver-detalle', 'Ver detalles');
        enlaceDetalle.href = obtenerUrlDetalle(producto);
        datos.append(enlaceDetalle);
    }
    datos.append(descripcion, precio, tituloVariantes, opcionesVariantes, estadoStock, pedido);
    tarjeta.append(mediaContenedor, datos);

    const varianteInicial = primeraVarianteDisponible(variantesColor(colorActual));
    varianteActual = varianteInicial;
    disenoActual = varianteInicial ? obtenerDisenoVariante(varianteInicial) : '';
    tallaActual = varianteInicial && varianteInicial.talla ? String(varianteInicial.talla) : '';
    renderizarVariantes();
    actualizarPedido();
    return tarjeta;
}

function mostrarProductos(contenedor, productos) {
    contenedor.replaceChildren();
    if (!productos.length) {
        const vacio = crearElemento('p', 'erp-catalogo-estado', 'No encontramos prendas en esta categoría por ahora.');
        contenedor.append(vacio);
        return;
    }

    productos.forEach(producto => {
        contenedor.append(crearVistaProducto(producto, {
            protagonista: productos.length === 1
        }));
    });
}

async function cargarCatalogo(categoriaFiltro) {
    const contenedor = UI.elementos.catalogoContenedor;
    if (!contenedor) return;

    mostrarCarga(contenedor, false);
    try {
        const productos = await obtenerProductos();
        const filtrados = productos.filter(producto =>
            !categoriaFiltro || normalizarTexto(producto.categoria) === normalizarTexto(categoriaFiltro)
        );
        mostrarProductos(contenedor, filtrados);
    } catch (error) {
        console.error('No se pudo cargar el catálogo del ERP:', error);
        mostrarError(
            contenedor,
            'No pudimos conectar con el catálogo en este momento. Inténtalo nuevamente en unos segundos.',
            () => cargarCatalogo(categoriaFiltro)
        );
    }
}

function buscarProducto(productos, identificador) {
    const buscado = String(identificador);
    return productos.find(producto =>
        String(producto.id) === buscado ||
        normalizarTexto(producto.slug) === normalizarTexto(buscado)
    );
}

async function cargarDetalle(identificador, contenedor) {
    mostrarCarga(contenedor, true);
    try {
        const productos = await obtenerProductos();
        const producto = buscarProducto(productos, identificador);
        if (!producto) {
            mostrarError(
                contenedor,
                'No encontramos ese producto en el catálogo.',
                () => cargarDetalle(identificador, contenedor)
            );
            return;
        }
        contenedor.replaceChildren(crearVistaProducto(producto, { detalle: true }));
    } catch (error) {
        console.error('No se pudo cargar el detalle del ERP:', error);
        mostrarError(
            contenedor,
            'No pudimos cargar este producto. Inténtalo nuevamente en unos segundos.',
            () => cargarDetalle(identificador, contenedor)
        );
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const botonMenu = document.getElementById('btn-menu');
    if (botonMenu && UI.elementos.navMenu) {
        botonMenu.addEventListener('click', () => UI.elementos.navMenu.classList.toggle('mostrar'));
    }

    const parametros = new URLSearchParams(window.location.search);
    const categoriaSeleccionada = parametros.get('categoria');
    const contenedorCatalogo = UI.elementos.catalogoContenedor;
    const contenedorDetalle = document.getElementById('detalle-producto');

    if (contenedorCatalogo) {
        if (categoriaSeleccionada) {
            UI.renderizarCategoria();
            cargarCatalogo(categoriaSeleccionada);
        } else {
            UI.renderizarInicio();
        }
        UI.resaltarMenuActivo(categoriaSeleccionada);
    } else if (contenedorDetalle) {
        const identificador = parametros.get('id') || parametros.get('slug');
        if (identificador) {
            cargarDetalle(identificador, contenedorDetalle);
        } else {
            mostrarError(
                contenedorDetalle,
                'Falta el identificador del producto para cargar su detalle.',
                () => window.location.assign('index.html')
            );
        }
    }
});
