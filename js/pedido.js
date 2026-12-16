const TELEFONO_WHATSAPP = '51987654321';
const STORAGE_KEY_CARRITO = 'brasa_dorada_carrito_v1';

let catalogoProductos = [];
let tarifasDelivery = [];
let carrito = cargarCarritoSeguro();

function calcularSubtotal(itemsCarrito, listaProductos) {
  return itemsCarrito.reduce((acum, item) => {
    const prod = listaProductos.find((p) => p.id === item.id);
    if (!prod || item.cantidad <= 0) return acum;
    return acum + prod.precio * item.cantidad;
  }, 0);
}

function obtenerCostoDelivery(distritoSeleccionado, listaTarifas) {
  if (!distritoSeleccionado) return 0;
  const encontrado = listaTarifas.find((d) => d.distrito === distritoSeleccionado);
  return encontrado ? Number(encontrado.costo) : 0;
}

function calcularTotalPedido(subtotal, costoDelivery) {
  return Number((subtotal + costoDelivery).toFixed(2));
}

function construirTextoWhatsApp(itemsCarrito, listaProductos, distrito, subtotal, delivery, total) {
  const lineas = ['Hola Brasa Dorada Express, deseo realizar el siguiente pedido:', ''];
  itemsCarrito.forEach((item) => {
    const prod = listaProductos.find((p) => p.id === item.id);
    if (prod && item.cantidad > 0) {
      lineas.push(`- ${item.cantidad}x ${prod.nombre}: S/ ${(prod.precio * item.cantidad).toFixed(2)}`);
    }
  });
  lineas.push('', `Distrito de entrega: ${distrito}`, `Subtotal: S/ ${subtotal.toFixed(2)}`, `Delivery: S/ ${delivery.toFixed(2)}`, `TOTAL A PAGAR: S/ ${total.toFixed(2)}`, '', 'Por favor confirmar tiempo estimado de entrega. Gracias.');
  return lineas.join('\n');
}

function cargarCarritoSeguro() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CARRITO);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((i) => Number.isInteger(i.id) && Number.isInteger(i.cantidad) && i.cantidad > 0) : [];
  } catch (err) { return []; }
}

function guardarCarrito() {
  try { localStorage.setItem(STORAGE_KEY_CARRITO, JSON.stringify(carrito)); } catch (err) {}
}

document.addEventListener('DOMContentLoaded', async () => {
  const contenedorCatalogo = document.getElementById('catalogo-grid');
  const contenedorDestacados = document.getElementById('destacados-grid');
  if (!contenedorCatalogo && !contenedorDestacados) return;
  try {
    const respuesta = await fetch('data/productos.json');
    if (!respuesta.ok) throw new Error(`HTTP ${respuesta.status}`);
    const datos = await respuesta.json();
    catalogoProductos = Array.isArray(datos.productos) ? datos.productos : [];
    tarifasDelivery = Array.isArray(datos.delivery) ? datos.delivery : [];
    if (contenedorDestacados) {
      renderizarTarjetasProductos(catalogoProductos.filter((p) => p.destacado).slice(0, 4), contenedorDestacados, false);
    }
    if (contenedorCatalogo) {
      initFiltrosCatalogo();
      initSelectDistritos();
      renderizarTarjetasProductos(catalogoProductos, contenedorCatalogo, true);
      actualizarVistaCarrito();
    }
  } catch (error) {
    const destino = contenedorCatalogo || contenedorDestacados;
    if (destino) {
      destino.textContent = '';
      const alerta = document.createElement('p');
      alerta.className = 'p-4 bg-red-100 text-red-900 rounded-lg font-semibold';
      alerta.setAttribute('role', 'alert');
      alerta.textContent = 'No se pudo cargar la carta. Abre el proyecto con Live Server en Visual Studio Code.';
      destino.appendChild(alerta);
    }
  }
});

function renderizarTarjetasProductos(lista, contenedor, permitirAgregar) {
  contenedor.textContent = '';
  if (!lista.length) {
    const vacio = document.createElement('p');
    vacio.className = 'col-span-full text-center py-6 font-semibold';
    vacio.textContent = 'No hay platos disponibles en esta categoría.';
    contenedor.appendChild(vacio);
    return;
  }
  lista.forEach((prod) => {
    const article = document.createElement('article');
    article.className = 'card-flex';
    const img = document.createElement('img');
    img.src = prod.imagen; img.alt = prod.alt; img.loading = 'lazy'; img.width = 600; img.height = 400; img.className = 'w-full h-48 object-cover';
    const acento = document.createElement('div');
    acento.className = 'acento-linea'; acento.setAttribute('aria-hidden', 'true');
    const body = document.createElement('div');
    body.className = 'card-body-flex';
    const topBox = document.createElement('div');
    const badge = document.createElement('span');
    badge.className = 'inline-block text-xs font-bold uppercase tracking-wide px-2 py-1 rounded bg-amber-100 text-stone-900 mb-2';
    badge.textContent = prod.categoria;
    const h3 = document.createElement('h3');
    h3.className = 'text-xl font-bold mb-1'; h3.textContent = prod.nombre;
    const desc = document.createElement('p');
    desc.className = 'text-sm text-stone-700 mb-3'; desc.textContent = prod.descripcion;
    topBox.append(badge, h3, desc);
    const footerBox = document.createElement('div');
    footerBox.className = 'flex items-center justify-between pt-3 border-t border-stone-200 gap-2';
    const precio = document.createElement('span');
    precio.className = 'text-lg font-extrabold text-red-800'; precio.textContent = `S/ ${prod.precio.toFixed(2)}`;
    footerBox.appendChild(precio);
    if (permitirAgregar) {
      const btnAdd = document.createElement('button');
      btnAdd.type = 'button'; btnAdd.className = 'btn-brasa text-sm'; btnAdd.textContent = '+ Agregar';
      btnAdd.setAttribute('aria-label', `Agregar ${prod.nombre} al pedido`);
      btnAdd.addEventListener('click', () => agregarAlCarrito(prod.id));
      footerBox.appendChild(btnAdd);
    } else {
      const linkCarta = document.createElement('a');
      linkCarta.href = 'catalogo.html'; linkCarta.className = 'btn-brasa text-sm'; linkCarta.textContent = 'Armar pedido';
      footerBox.appendChild(linkCarta);
    }
    body.append(topBox, footerBox);
    article.append(img, acento, body);
    contenedor.appendChild(article);
  });
}

function initFiltrosCatalogo() {
  const botonesFiltro = document.querySelectorAll('.btn-filtro-cat');
  const contenedorCatalogo = document.getElementById('catalogo-grid');
  const contadorEl = document.getElementById('contador-resultados');
  botonesFiltro.forEach((btn) => {
    btn.addEventListener('click', () => {
      botonesFiltro.forEach((b) => { b.classList.remove('bg-red-800', 'text-white'); b.classList.add('bg-white', 'text-stone-900'); b.setAttribute('aria-pressed', 'false'); });
      btn.classList.remove('bg-white', 'text-stone-900'); btn.classList.add('bg-red-800', 'text-white'); btn.setAttribute('aria-pressed', 'true');
      const cat = btn.dataset.categoria;
      const filtrados = cat === 'Todas' ? catalogoProductos : catalogoProductos.filter((p) => p.categoria === cat);
      renderizarTarjetasProductos(filtrados, contenedorCatalogo, true);
      if (contadorEl) contadorEl.textContent = `Mostrando ${filtrados.length} plato(s) en "${cat}"`;
    });
  });
}

function initSelectDistritos() {
  const selectDistrito = document.getElementById('select-distrito');
  const btnVaciar = document.getElementById('btn-vaciar-pedido');
  if (selectDistrito) {
    selectDistrito.textContent = '';
    const optDefault = document.createElement('option');
    optDefault.value = ''; optDefault.textContent = '-- Selecciona tu distrito --';
    selectDistrito.appendChild(optDefault);
    tarifasDelivery.forEach((t) => {
      const opt = document.createElement('option');
      opt.value = t.distrito; opt.textContent = `${t.distrito} (+ S/ ${t.costo.toFixed(2)})`;
      selectDistrito.appendChild(opt);
    });
    selectDistrito.addEventListener('change', actualizarVistaCarrito);
  }
  if (btnVaciar) {
    btnVaciar.addEventListener('click', () => { carrito = []; guardarCarrito(); actualizarVistaCarrito(); });
  }
}

function agregarAlCarrito(idProducto) {
  const existente = carrito.find((item) => item.id === idProducto);
  if (existente) existente.cantidad += 1;
  else carrito.push({ id: idProducto, cantidad: 1 });
  guardarCarrito();
  actualizarVistaCarrito();
}

function cambiarCantidadCarrito(idProducto, delta) {
  const idx = carrito.findIndex((item) => item.id === idProducto);
  if (idx === -1) return;
  carrito[idx].cantidad += delta;
  if (carrito[idx].cantidad <= 0) carrito.splice(idx, 1);
  guardarCarrito();
  actualizarVistaCarrito();
}

function actualizarVistaCarrito() {
  const listaEl = document.getElementById('lista-pedido-items');
  const subtotalEl = document.getElementById('resumen-subtotal');
  const deliveryEl = document.getElementById('resumen-delivery');
  const totalEl = document.getElementById('resumen-total');
  const selectDistrito = document.getElementById('select-distrito');
  const btnWhatsapp = document.getElementById('btn-enviar-whatsapp');
  const alertaDistrito = document.getElementById('alerta-distrito');
  if (!listaEl || !subtotalEl || !deliveryEl || !totalEl) return;
  listaEl.textContent = '';
  if (!carrito.length) {
    const liVacio = document.createElement('li');
    liVacio.className = 'text-sm text-stone-600 italic py-2';
    liVacio.textContent = 'Tu pedido está vacío. Agrega platos desde la carta.';
    listaEl.appendChild(liVacio);
  } else {
    carrito.forEach((item) => {
      const prod = catalogoProductos.find((p) => p.id === item.id);
      if (!prod) return;
      const li = document.createElement('li');
      li.className = 'flex items-center justify-between gap-2 py-2 border-b border-stone-200 text-sm';
      const info = document.createElement('div');
      const nombre = document.createElement('p');
      nombre.className = 'font-bold text-stone-900 m-0'; nombre.textContent = prod.nombre;
      const sub = document.createElement('span');
      sub.className = 'text-xs text-stone-600'; sub.textContent = `S/ ${prod.precio.toFixed(2)} c/u → S/ ${(prod.precio * item.cantidad).toFixed(2)}`;
      info.append(nombre, sub);
      const controles = document.createElement('div');
      controles.className = 'flex items-center gap-1';
      const btnMenos = document.createElement('button');
      btnMenos.type = 'button'; btnMenos.className = 'px-2 py-1 bg-stone-200 rounded font-bold hover:bg-stone-300'; btnMenos.textContent = '−';
      btnMenos.setAttribute('aria-label', `Disminuir cantidad de ${prod.nombre}`);
      btnMenos.addEventListener('click', () => cambiarCantidadCarrito(prod.id, -1));
      const cantSpan = document.createElement('span');
      cantSpan.className = 'px-2 font-bold'; cantSpan.textContent = String(item.cantidad);
      const btnMas = document.createElement('button');
      btnMas.type = 'button'; btnMas.className = 'px-2 py-1 bg-stone-200 rounded font-bold hover:bg-stone-300'; btnMas.textContent = '+';
      btnMas.setAttribute('aria-label', `Aumentar cantidad de ${prod.nombre}`);
      btnMas.addEventListener('click', () => cambiarCantidadCarrito(prod.id, 1));
      controles.append(btnMenos, cantSpan, btnMas);
      li.append(info, controles);
      listaEl.appendChild(li);
    });
  }
  const distrito = selectDistrito ? selectDistrito.value : '';
  const subtotal = calcularSubtotal(carrito, catalogoProductos);
  const delivery = carrito.length > 0 ? obtenerCostoDelivery(distrito, tarifasDelivery) : 0;
  const total = calcularTotalPedido(subtotal, delivery);
  subtotalEl.textContent = `S/ ${subtotal.toFixed(2)}`;
  deliveryEl.textContent = `S/ ${delivery.toFixed(2)}`;
  totalEl.textContent = `S/ ${total.toFixed(2)}`;
  if (btnWhatsapp) {
    if (carrito.length > 0 && distrito) {
      const texto = construirTextoWhatsApp(carrito, catalogoProductos, distrito, subtotal, delivery, total);
      btnWhatsapp.href = `https://wa.me/${TELEFONO_WHATSAPP}?text=${encodeURIComponent(texto)}`;
      btnWhatsapp.classList.remove('opacity-50', 'pointer-events-none');
      btnWhatsapp.setAttribute('aria-disabled', 'false');
      if (alertaDistrito) alertaDistrito.textContent = '';
    } else {
      btnWhatsapp.href = '#armador-pedido';
      btnWhatsapp.classList.add('opacity-50', 'pointer-events-none');
      btnWhatsapp.setAttribute('aria-disabled', 'true');
      if (alertaDistrito) alertaDistrito.textContent = carrito.length === 0 ? 'Agrega al menos un plato para habilitar el envío.' : 'Selecciona tu distrito para calcular el delivery y enviar por WhatsApp.';
    }
  }
}