// Centro de Copiado e Impresiones - Lógica de Negocio e Interactividad

// Estado global de la aplicación (Carrito de Pedidos)
let cart = [];

// Tarifas de precios configuradas
const PRICING = {
    photocopies: {
        bn: 200,      // por unidad
        color: 400    // por unidad
    },
    cartillas: {
        bn: {
            base: 200, // 1 a 9 copias
            bulk: 100  // 10 o más copias
        },
        color: {
            base: 400, // 1 a 9 copias
            bulk: 200  // 10 o más copias
        }
    }
};

// Mapeo de etiquetas legibles para las características personalizadas
const LABELS = {
    tamanio: {
        a4: "A4",
        carta: "Carta",
        oficio: "Oficio"
    },
    papel: {
        obra75: "Obra 75g",
        obra90: "Obra 90g",
        ilustracion150: "Ilustración 150g",
        papel120: "Papel 120g",
        papel180: "Papel 180g",
        fotografico: "Fotográfico",
        adhesivo180: "Adhesivo 180g",
        opalina200: "Opalina 200g"
    },
    faz: {
        simple: "Simple Faz",
        doble: "Doble Faz"
    },
    encuadernacion: {
        espiral: "Espiral Plástico",
        "espiral-metalico": "Espiral Metálico",
        "sin-encuadernar": "Sin Encuadernar"
    }
};

// Teléfono destino WhatsApp (formato internacional correcto, sin + ni espacios)
const WHATSAPP_PHONE = "5493856182485";

// Almacenamiento de archivos seleccionados
let selectedFiles = {
    foto: null,
    cartilla: null
};

// Inicialización al cargar el documento
document.addEventListener("DOMContentLoaded", () => {
    if (typeof lucide !== "undefined") {
        lucide.createIcons();
    }
    // Configurar zonas de arrastre de archivos (dropzones)
    initDropzones();
    // Inicializar cálculos por defecto
    calculatePhotocopies();
    calculateCartillas();
    updateCartUI();
});

function initDropzones() {
    ['foto', 'cartilla'].forEach(type => {
        const dropzone = document.getElementById(`${type}-dropzone`);
        if (!dropzone) return;

        // Prevenir comportamiento por defecto al arrastrar
        ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
            dropzone.addEventListener(eventName, preventDefaults, false);
        });

        // Añadir/Remover clase dragover
        ['dragenter', 'dragover'].forEach(eventName => {
            dropzone.addEventListener(eventName, () => dropzone.classList.add('dragover'), false);
        });

        ['dragleave', 'drop'].forEach(eventName => {
            dropzone.addEventListener(eventName, () => dropzone.classList.remove('dragover'), false);
        });

        // Capturar archivo soltado
        dropzone.addEventListener('drop', (e) => {
            const dt = e.dataTransfer;
            const file = dt.files[0];
            if (file) {
                selectedFiles[type] = file;
                updateFileBadge(type, file.name);
            }
        }, false);
    });
}

function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
}

function handleFileSelect(type) {
    const fileInput = document.getElementById(`${type}-file-input`);
    const file = fileInput.files[0];
    if (file) {
        selectedFiles[type] = file;
        updateFileBadge(type, file.name);
    }
}

function updateFileBadge(type, fileName) {
    const dropzone = document.getElementById(`${type}-dropzone`);
    const badge = document.getElementById(`${type}-file-badge`);
    const nameSpan = document.getElementById(`${type}-file-name`);

    if (dropzone) dropzone.classList.add('d-none');
    if (badge) badge.classList.remove('d-none');
    if (nameSpan) nameSpan.textContent = fileName;
}

function clearSelectedFile(type, event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    selectedFiles[type] = null;
    const fileInput = document.getElementById(`${type}-file-input`);
    if (fileInput) fileInput.value = '';

    const dropzone = document.getElementById(`${type}-dropzone`);
    const badge = document.getElementById(`${type}-file-badge`);

    if (dropzone) dropzone.classList.remove('d-none');
    if (badge) badge.classList.add('d-none');
}

/* ==========================================================================
   1. CONTROLADORES DE INTERFAZ (TABS & INPUTS NUMÉRICOS)
   ========================================================================== */

/**
 * Permite cambiar entre las pestañas de las calculadoras
 * @param {string} tabId - Identificador de la pestaña ('fotocopias' o 'cartillas')
 */
function switchTab(tabId) {
    const tabFotocopias = document.getElementById("tab-fotocopias");
    const tabCartillas = document.getElementById("tab-cartillas");
    const contentFotocopias = document.getElementById("calc-content-fotocopias");
    const contentCartillas = document.getElementById("calc-content-cartillas");

    if (tabId === "fotocopias") {
        tabFotocopias.classList.add("active");
        tabCartillas.classList.remove("active");
        contentFotocopias.classList.remove("d-none");
        contentCartillas.classList.add("d-none");
    } else {
        tabFotocopias.classList.remove("active");
        tabCartillas.classList.add("active");
        contentFotocopias.classList.add("d-none");
        contentCartillas.classList.remove("d-none");
    }
}

/**
 * Incrementa o decrementa el valor de un campo numérico con límites
 * @param {string} inputId - ID del elemento input
 * @param {number} delta - Dirección (+1 o -1)
 * @param {function} callback - Función a ejecutar luego de cambiar el valor
 */
function stepNumberInput(inputId, delta, callback) {
    const input = document.getElementById(inputId);
    let val = parseInt(input.value) || 0;
    val += delta;
    
    // Forzar valor mínimo de 1
    if (val < 1) val = 1;
    
    input.value = val;
    if (callback) callback();
}

/* ==========================================================================
   2. CÁLCULO DE FOTOCOPIAS / IMPRESIONES
   ========================================================================== */

/**
 * Calcula los costos de fotocopias en tiempo real basándose en el tipo y la escala de volumen
 */
function calculatePhotocopies() {
    const typeSelect = document.getElementById("foto-tipo");
    const quantityInput = document.getElementById("foto-cantidad");
    const sizeSelect = document.getElementById("foto-tamanio");
    const paperSelect = document.getElementById("foto-papel");
    const layoutSelect = document.getElementById("foto-faz");
    
    let quantity = parseInt(quantityInput.value);
    if (isNaN(quantity) || quantity < 1) {
        quantity = 1;
        quantityInput.value = 1;
    }
    
    const type = typeSelect.value; // 'bn' o 'color'
    const size = sizeSelect.value;
    const paper = paperSelect.value;
    const layout = layoutSelect.value;
    
    const basePrice = PRICING.photocopies[type];
    
    // Recargos
    let extra = 0;
    if (size === "oficio") extra += 30;
    if (paper === "obra90") extra += 20;
    if (paper === "ilustracion150") extra += 100;
    
    const unitPrice = basePrice + extra;
    const total = quantity * unitPrice;
    
    // Actualizar etiquetas en la interfaz
    document.getElementById("lbl-foto-cant").textContent = `${quantity} ${quantity === 1 ? 'hoja' : 'hojas'}`;
    document.getElementById("lbl-foto-unit").textContent = `$${unitPrice.toFixed(2)}`;
    document.getElementById("lbl-foto-total").textContent = `$${total.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    
    // Resaltar columna en la tabla de referencia
    highlightPriceTable(type);
}

/**
 * Resalta visualmente la columna correspondiente en la tabla comparativa
 */
function highlightPriceTable(activeType) {
    const colBn = document.getElementById("ref-col-bn");
    const colColor = document.getElementById("ref-col-color");
    
    // Limpiar estilos anteriores
    colBn.classList.remove("active-price-col");
    colColor.classList.remove("active-price-col");
    
    // Aplicar estilo activo a la columna elegida
    if (activeType === "bn") {
        colBn.classList.add("active-price-col");
    } else {
        colColor.classList.add("active-price-col");
    }
}

/* ==========================================================================
   3. CÁLCULO DE CARTILLAS / APUNTES
   ========================================================================== */

/**
 * Calcula los costos de las cartillas multiplicando páginas * copias * precio unitario fijo
 */
function calculateCartillas() {
    const typeSelect = document.getElementById("cartilla-tipo");
    const pagesInput = document.getElementById("cartilla-paginas");
    const copiesInput = document.getElementById("cartilla-copias");
    const sizeSelect = document.getElementById("cartilla-tamanio");
    const paperSelect = document.getElementById("cartilla-papel");
    const bindingSelect = document.getElementById("cartilla-encuadernacion");
    
    let pages = parseInt(pagesInput.value);
    if (isNaN(pages) || pages < 1) {
        pages = 1;
        pagesInput.value = 1;
    }
    
    let copies = parseInt(copiesInput.value);
    if (isNaN(copies) || copies < 1) {
        copies = 1;
        copiesInput.value = 1;
    }
    
    const type = typeSelect.value; // 'bn' o 'color'
    const size = sizeSelect.value;
    const paper = paperSelect.value;
    const binding = bindingSelect.value;
    
    const isBulk = copies >= 10;
    const baseRate = isBulk ? PRICING.cartillas[type].bulk : PRICING.cartillas[type].base;
    
    // Recargos por página
    let extraPerPage = 0;
    if (size === "oficio") extraPerPage += 30;
    if (paper === "obra90") extraPerPage += 20;
    if (paper === "ilustracion150") extraPerPage += 100;
    
    const pricePerPage = baseRate + extraPerPage;
    
    // Recargo fijo por encuadernación (por copia)
    let extraPerCopy = 0;
    if (binding === "espiral-metalico") extraPerCopy += 150;
    
    const subtotal = (pages * pricePerPage + extraPerCopy) * copies;
    
    // Actualizar etiquetas en la interfaz
    const typeText = type === "bn" ? "Blanco y Negro" : "Color";
    document.getElementById("lbl-cartilla-tipo-txt").textContent = typeText;
    document.getElementById("lbl-cartilla-formula").textContent = `${pages} ${pages === 1 ? 'pág' : 'págs'} × ${copies} ${copies === 1 ? 'copia' : 'copias'}`;
    document.getElementById("lbl-cartilla-total").textContent = `$${subtotal.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

    // Resaltar columna y fila en la tabla de precios de cartillas
    highlightCartillaPriceTable(type, isBulk ? 2 : 1);
}

/**
 * Resalta la tabla de precios de cartillas en función del tipo y si es mayor o menor a 10 copias
 */
function highlightCartillaPriceTable(activeType, activeTierIndex) {
    const colBn = document.getElementById("ref-cart-bn");
    const colColor = document.getElementById("ref-cart-color");
    
    // Limpiar estilos anteriores
    colBn.classList.remove("active-price-col");
    colColor.classList.remove("active-price-col");
    
    // Limpiar clases activas en los items
    for (let i = 1; i <= 2; i++) {
        document.getElementById(`cart-bn-tier${i}`).classList.remove("active-tier");
        document.getElementById(`cart-color-tier${i}`).classList.remove("active-tier");
    }
    
    // Aplicar estilo activo a la columna elegida y su fila correspondiente
    if (activeType === "bn") {
        colBn.classList.add("active-price-col");
        document.getElementById(`cart-bn-tier${activeTierIndex}`).classList.add("active-tier");
    } else {
        colColor.classList.add("active-price-col");
        document.getElementById(`cart-color-tier${activeTierIndex}`).classList.add("active-tier");
    }
}

/* ==========================================================================
   4. GESTIÓN DEL CARRITO DE PEDIDOS (RESUMEN)
   ========================================================================== */

/**
 * Agrega el resultado de la calculadora de fotocopias al carrito consolidado
 */
function addPhotocopiesToCart() {
    const typeSelect = document.getElementById("foto-tipo");
    const quantityInput = document.getElementById("foto-cantidad");
    const sizeSelect = document.getElementById("foto-tamanio");
    const paperSelect = document.getElementById("foto-papel");
    const layoutSelect = document.getElementById("foto-faz");
    
    const type = typeSelect.value;
    const quantity = parseInt(quantityInput.value);
    const size = sizeSelect.value;
    const paper = paperSelect.value;
    const layout = layoutSelect.value;
    
    // Nombre del archivo si fue cargado
    const file = selectedFiles.foto;
    const fileName = file ? file.name : "Sin archivo cargado";
    
    // Obtener valores calculados
    const basePrice = PRICING.photocopies[type];
    let extra = 0;
    if (size === "oficio") extra += 30;
    if (paper === "obra90") extra += 20;
    if (paper === "ilustracion150") extra += 100;
    
    const unitPrice = basePrice + extra;
    const subtotal = quantity * unitPrice;
    const typeText = type === "bn" ? "Blanco y Negro" : "Color";
    
    const paperText = LABELS.papel[paper];
    const layoutText = LABELS.faz[layout];
    const sizeText = LABELS.tamanio[size];
    
    // Formatear detalles meta
    let metaText = `• Hojas: ${quantity} ($${unitPrice} c/u) | Tamaño: ${sizeText} | Papel: ${paperText} | ${layoutText}`;
    if (file) {
        metaText += `\n• Archivo: 📁 ${fileName}`;
    }
    
    // Buscar si ya existe un item idéntico en el carrito (mismas características y mismo archivo)
    const existingIndex = cart.findIndex(item => 
        item.productType === "fotocopia" && 
        item.colorMode === type &&
        item.size === size &&
        item.paper === paper &&
        item.layout === layout &&
        item.fileName === fileName
    );
    
    if (existingIndex > -1) {
        // Combinar cantidades
        const newQty = cart[existingIndex].rawQty + quantity;
        
        cart[existingIndex].rawQty = newQty;
        cart[existingIndex].subtotal = newQty * unitPrice;
        
        let newMetaText = `• Hojas: ${newQty} ($${unitPrice} c/u) | Tamaño: ${sizeText} | Papel: ${paperText} | ${layoutText}`;
        if (file) {
            newMetaText += `\n• Archivo: 📁 ${fileName}`;
        }
        cart[existingIndex].metaText = newMetaText;
    } else {
        // Añadir nuevo item
        cart.push({
            id: `foto-${Date.now()}`,
            productType: "fotocopia",
            title: `Fotocopias / Impresiones (${typeText})`,
            metaText: metaText,
            unitPrice: unitPrice,
            subtotal: subtotal,
            colorMode: type,
            size: size,
            paper: paper,
            layout: layout,
            fileName: fileName,
            rawQty: quantity
        });
    }
    
    // Limpiar archivo seleccionado para el próximo
    clearSelectedFile('foto');
    
    updateCartUI();
    showToast(`Agregado al resumen: Fotocopias ${typeText}`);
}

/**
 * Agrega el resultado de la calculadora de cartillas al carrito consolidado
 */
function addCartillasToCart() {
    const typeSelect = document.getElementById("cartilla-tipo");
    const pagesInput = document.getElementById("cartilla-paginas");
    const copiesInput = document.getElementById("cartilla-copias");
    const sizeSelect = document.getElementById("cartilla-tamanio");
    const paperSelect = document.getElementById("cartilla-papel");
    const bindingSelect = document.getElementById("cartilla-encuadernacion");
    
    const type = typeSelect.value;
    const pages = parseInt(pagesInput.value);
    const copies = parseInt(copiesInput.value);
    const size = sizeSelect.value;
    const paper = paperSelect.value;
    const binding = bindingSelect.value;
    
    // Nombre del archivo si fue cargado
    const file = selectedFiles.cartilla;
    const fileName = file ? file.name : "Sin archivo cargado";
    
    const isBulk = copies >= 10;
    const baseRate = isBulk ? PRICING.cartillas[type].bulk : PRICING.cartillas[type].base;
    
    // Recargos por página
    let extraPerPage = 0;
    if (size === "oficio") extraPerPage += 30;
    if (paper === "obra90") extraPerPage += 20;
    if (paper === "ilustracion150") extraPerPage += 100;
    
    const pricePerPage = baseRate + extraPerPage;
    
    // Recargo por encuadernación
    let extraBindingCost = 0;
    if (binding === "espiral-metalico") extraBindingCost += 150;
    
    const unitPrice = pages * pricePerPage + extraBindingCost; // Precio por copia
    const subtotal = unitPrice * copies;
    const typeText = type === "bn" ? "Blanco y Negro" : "Color";
    
    const paperText = LABELS.papel[paper];
    const bindingText = LABELS.encuadernacion[binding];
    const sizeText = LABELS.tamanio[size];
    
    // Formatear detalles meta
    let metaText = `• Págs: ${pages} × ${copies} ${copies === 1 ? 'copia' : 'copias'} ($${pricePerPage}/pág) | Tamaño: ${sizeText} | Papel: ${paperText} | Acabado: ${bindingText}`;
    if (file) {
        metaText += `\n• Archivo: 📁 ${fileName}`;
    }
    
    // Buscar si ya existe una cartilla idéntica (mismo tipo, páginas, papel, tamaño, acabado y archivo)
    const existingIndex = cart.findIndex(item => 
        item.productType === "cartilla" && 
        item.colorMode === type && 
        item.pagesPerBooklet === pages &&
        item.size === size &&
        item.paper === paper &&
        item.binding === binding &&
        item.fileName === fileName
    );
    
    if (existingIndex > -1) {
        // Sumar la cantidad de copias y recalcular
        const newCopies = cart[existingIndex].rawCopies + copies;
        const combinedIsBulk = newCopies >= 10;
        const newBaseRate = combinedIsBulk ? PRICING.cartillas[type].bulk : PRICING.cartillas[type].base;
        const newPricePerPage = newBaseRate + extraPerPage;
        const newUnitPrice = pages * newPricePerPage + extraBindingCost;
        
        cart[existingIndex].rawCopies = newCopies;
        cart[existingIndex].unitPrice = newUnitPrice;
        cart[existingIndex].subtotal = newUnitPrice * newCopies;
        
        let newMetaText = `• Págs: ${pages} × ${newCopies} copias ($${newPricePerPage}/pág) | Tamaño: ${sizeText} | Papel: ${paperText} | Acabado: ${bindingText}`;
        if (file) {
            newMetaText += `\n• Archivo: 📁 ${fileName}`;
        }
        cart[existingIndex].metaText = newMetaText;
    } else {
        cart.push({
            id: `cartilla-${Date.now()}`,
            productType: "cartilla",
            title: `Cartilla / Apunte (${typeText})`,
            metaText: metaText,
            unitPrice: unitPrice, 
            subtotal: subtotal,
            colorMode: type,
            size: size,
            paper: paper,
            binding: binding,
            fileName: fileName,
            pagesPerBooklet: pages,
            rawCopies: copies
        });
    }
    
    // Limpiar archivo seleccionado
    clearSelectedFile('cartilla');
    
    updateCartUI();
    showToast(`Agregada al resumen: Cartilla (${typeText})`);
}

/**
 * Remueve un item del carrito por su ID único
 * @param {string} itemId - ID del item a remover
 */
function removeCartItem(itemId) {
    const removedItem = cart.find(item => item.id === itemId);
    cart = cart.filter(item => item.id !== itemId);
    updateCartUI();
    if (removedItem) {
        showToast(`Removido: ${removedItem.title}`);
    }
}

/**
 * Actualiza la UI del carrito, listando los items y calculando totales
 */
function updateCartUI() {
    const container = document.getElementById("cart-items-container");
    const badge = document.getElementById("cart-count");
    const subtotalLabel = document.getElementById("summary-subtotal");
    const totalLabel = document.getElementById("summary-total");
    const btnSend = document.getElementById("btn-send-whatsapp");
    
    // Limpiar contenedor
    container.innerHTML = "";
    
    // Contar total de items físicos en el carrito
    const totalItems = cart.reduce((acc, item) => {
        return acc + (item.productType === "fotocopia" ? 1 : item.rawCopies);
    }, 0);
    
    badge.textContent = `${totalItems} ${totalItems === 1 ? 'item' : 'items'}`;
    
    if (cart.length === 0) {
        // Mostrar mensaje vacío
        container.innerHTML = `
            <div class="cart-empty-state" id="cart-empty-message">
                <i data-lucide="shopping-bag" class="empty-icon"></i>
                <p>Tu resumen de pedido está vacío.</p>
                <span>Usa las calculadoras de la izquierda para cotizar y añadir servicios aquí.</span>
            </div>
        `;
        
        subtotalLabel.textContent = "$0.00";
        totalLabel.textContent = "$0.00";
        btnSend.disabled = true;
        btnSend.classList.add("btn-disabled");
    } else {
        btnSend.disabled = false;
        btnSend.classList.remove("btn-disabled");
        
        // Calcular sumatoria total del carrito
        let grandTotal = 0;
        
        // Renderizar cada elemento del carrito
        cart.forEach(item => {
            grandTotal += item.subtotal;
            
            const itemElement = document.createElement("div");
            itemElement.className = "cart-item";
            itemElement.innerHTML = `
                <div class="cart-item-details">
                    <div class="cart-item-title">${item.title}</div>
                    <div class="cart-item-meta">${item.metaText}</div>
                </div>
                <div class="cart-item-prices">
                    <div class="cart-item-total">$${item.subtotal.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                    <div class="cart-item-unit">${item.productType === "fotocopia" ? `$${item.unitPrice}/hoja` : `Total por unidad: $${item.unitPrice}`}</div>
                </div>
                <button type="button" class="btn-remove" aria-label="Eliminar item" onclick="removeCartItem('${item.id}')">
                    <i data-lucide="trash-2"></i>
                </button>
            `;
            container.appendChild(itemElement);
        });
        
        // Formatear los totales para mostrarlos en pesos argentinos
        const totalFormatted = `$${grandTotal.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        subtotalLabel.textContent = totalFormatted;
        totalLabel.textContent = totalFormatted;
    }
    
    // Reinicializar iconos para los elementos del DOM recién agregados
    if (typeof lucide !== "undefined") {
        lucide.createIcons();
    }
}

/* ==========================================================================
   5. NOTIFICACIONES FLOTANTES (TOAST)
   ========================================================================== */

/**
 * Muestra una notificación tipo Toast emergente en la esquina inferior derecha
 * @param {string} message - Texto a mostrar
 */
function showToast(message) {
    const container = document.getElementById("toast-container");
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.innerHTML = `
        <i data-lucide="check-circle"></i>
        <span class="toast-msg">${message}</span>
    `;
    
    container.appendChild(toast);
    
    if (typeof lucide !== "undefined") {
        lucide.createIcons();
    }
    
    // Autodestruir después de 2.5 segundos con animación de salida
    setTimeout(() => {
        toast.style.animation = "toastOut 0.3s forwards ease-in";
        toast.addEventListener("animationend", () => {
            toast.remove();
        });
    }, 2500);
}

/* ==========================================================================
   6. INTEGRACIÓN Y ENVÍO POR WHATSAPP
   ========================================================================== */

/**
 * Construye el mensaje con el formato para WhatsApp y redirecciona al chat oficial
 */
function sendOrderWhatsApp() {
    if (cart.length === 0) {
        showToast("Primero debes agregar productos a tu resumen.");
        return;
    }
    
    let grandTotal = 0;
    
    // Encabezado del mensaje
    let msg = `📄 *LMA IMPRESIONES*\n`;
    msg += `¡Hola! Me gustaría realizar el siguiente pedido a través de la web:\n\n`;
    msg += `*🛒 DETALLE DEL PEDIDO:*\n`;
    
    // Cuerpo del pedido
    cart.forEach((item, index) => {
        grandTotal += item.subtotal;
        
        const typeSymbol = item.productType === "fotocopia" ? "🖨️" : "📚";
            
        msg += `${typeSymbol} *Item #${index + 1}:* ${item.title}\n`;
        msg += `   • Detalle: ${item.metaText}\n`;
        msg += `   • Subtotal: *$${item.subtotal.toLocaleString('es-AR') }*\n\n`;
    });
    
    // Totales y cierre
    msg += `----------------------------------\n`;
    msg += `💰 *TOTAL A PAGAR: $${grandTotal.toLocaleString('es-AR')}*\n`;
    msg += `----------------------------------\n\n`;
    msg += `Quedo a la espera de sus indicaciones para enviarles los archivos correspondientes. ¡Muchas gracias!`;
    
    // Codificar el texto para la URL
    const encodedText = encodeURIComponent(msg);
    const whatsappUrl = `https://wa.me/${WHATSAPP_PHONE}?text=${encodedText}`;
    
    // Abrir en pestaña nueva
    window.open(whatsappUrl, "_blank");
}
