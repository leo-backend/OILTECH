
const API_URL = "/api";

const equipmentList = document.getElementById("equipment-list");
const searchInput = document.getElementById("search-input");
const categoryFilter = document.getElementById("category-filter");

const cartItems = document.getElementById("cart-items");
const cartCount = document.getElementById("cart-count");
const totalPrice = document.getElementById("total-price");

const calculateButton = document.getElementById("calculate-button");
const clearButton = document.getElementById("clear-button");
const pdfButton = document.getElementById("pdf-button");

const calculationMessage = document.getElementById(
    "calculation-message"
);

const dialog = document.getElementById("equipment-dialog");
const dialogBody = document.getElementById("dialog-body");

let equipment = [];
let cart = new Map();

let isCalculated = false;


// =====================================
// ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// =====================================

function formatPrice(price) {
    return new Intl.NumberFormat("ru-RU").format(price) + " ₽";
}


function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}


function getEquipmentIcon(category) {
    const icons = {
        "Вездеходы": "🚙",
        "Тягачи": "🚛",
        "Спецтехника": "🏗️"
    };

    return icons[category] || "🚚";
}


function getStatusClass(status) {
    if (status === "В наличии") {
        return "status-available";
    }

    if (status === "Под заказ") {
        return "status-order";
    }

    return "status-new";
}


// =====================================
// ЗАГРУЗКА КАТАЛОГА
// =====================================

async function loadEquipment() {
    try {
        const response = await fetch(`${API_URL}/equipment`);

        if (!response.ok) {
            throw new Error("Не удалось загрузить каталог");
        }

        equipment = await response.json();

        renderEquipment();
        loadCategories();

    } catch (error) {
        equipmentList.innerHTML = `
            <p class="empty-message">
                Ошибка загрузки каталога.
                Проверьте подключение к серверу.
            </p>
        `;

        console.error(error);
    }
}


// =====================================
// ЗАГРУЗКА КАТЕГОРИЙ
// =====================================

async function loadCategories() {
    try {
        const response = await fetch(`${API_URL}/categories`);

        if (!response.ok) {
            throw new Error("Ошибка загрузки категорий");
        }

        const categories = await response.json();

        categoryFilter.innerHTML = `
            <option value="">Все категории</option>
        `;

        categories.forEach(category => {
            const option = document.createElement("option");

            option.value = category;
            option.textContent = category;

            categoryFilter.appendChild(option);
        });

    } catch (error) {
        console.error(error);
    }
}


// =====================================
// ОТОБРАЖЕНИЕ КАТАЛОГА
// =====================================

// Изображения для карточек каталога
function getEquipmentImage(name) {
    const images = {
        "Вездеход «Тундра-420»": "/static/images/tundra-420.jpg",
        "Вездеход «Тундра-520»": "/static/images/tundra-520.jpg",
        "Вездеход «Тундра-620»": "/static/images/tundra-620.jpg",
        "Тягач «Север-740»": "/static/images/sever-740.jpg",
        "Тягач «Север-860»": "/static/images/sever-860.jpg",
        "Автобус вахтовый «Север-24»": "/static/images/sever-24.jpg",
        "Автокран «Мастер-25»": "/static/images/master-25.jpg",
        "Топливозаправщик «ТК-12»": "/static/images/tk-12.jpg"
    };

    return images[name] || null;
}


function renderEquipment() {
    const searchValue = searchInput.value
        .trim()
        .toLowerCase();

    const selectedCategory = categoryFilter.value;

    const filteredEquipment = equipment.filter(item => {
        const matchesSearch =
            item.name.toLowerCase().includes(searchValue) ||
            item.description.toLowerCase().includes(searchValue);

        const matchesCategory =
            !selectedCategory ||
            item.category === selectedCategory;

        return matchesSearch && matchesCategory;
    });

    document.getElementById("equipment-count").textContent =
        `Найдено позиций: ${filteredEquipment.length}`;

    document.getElementById("empty-message").hidden =
        filteredEquipment.length > 0;

    if (filteredEquipment.length === 0) {
        equipmentList.innerHTML = "";
        return;
    }

    equipmentList.innerHTML = filteredEquipment.map(item => `
        <article class="equipment-card">

            <div class="card-visual">
                ${getEquipmentImage(item.name)
                    ? `<img src="${getEquipmentImage(item.name)}"
                            alt="${escapeHTML(item.name)}"
                            loading="lazy">`
                    : `<span>${getEquipmentIcon(item.category)}</span>`}
            </div>

            <div class="card-content">

                <span class="card-status ${getStatusClass(item.status)}">
                    ${escapeHTML(item.status)}
                </span>

                <p class="card-category">
                    ${escapeHTML(item.category)}
                </p>

                <h3 class="card-title">
                    ${escapeHTML(item.name)}
                </h3>

                <p class="card-description">
                    ${escapeHTML(item.description)}
                </p>

                <div class="card-specs">
                    <span class="spec-tag">
                        Грузоподъёмность:
                        ${escapeHTML(item.payload ?? "—")} кг
                    </span>

                    <span class="spec-tag">
                        Привод: ${escapeHTML(item.drive ?? "—")}
                    </span>
                </div>

                <div class="card-bottom">

                    <span class="card-price">
                        ${formatPrice(item.price)}
                    </span>

                    <div class="card-actions">

                        <button
                            class="button button-secondary button-small"
                            data-action="details"
                            data-id="${item.id}"
                        >
                            Подробнее
                        </button>

                        <button
                            class="button button-primary button-small"
                            data-action="add"
                            data-id="${item.id}"
                        >
                            Добавить
                        </button>

                    </div>

                </div>

            </div>

        </article>
    `).join("");
}


// =====================================
// ДОБАВЛЕНИЕ В ЗАКАЗ
// =====================================

function addToCart(id) {
    const currentQuantity = cart.get(id) || 0;

    if (currentQuantity >= 100) {
        alert("Достигнуто максимальное количество.");
        return;
    }

    cart.set(id, currentQuantity + 1);

    updateCart();
}


// =====================================
// ИЗМЕНЕНИЕ КОЛИЧЕСТВА
// =====================================

function changeQuantity(id, change) {
    const currentQuantity = cart.get(id);

    if (!currentQuantity) {
        return;
    }

    const newQuantity = currentQuantity + change;

    if (newQuantity <= 0) {
        cart.delete(id);
    } else if (newQuantity <= 100) {
        cart.set(id, newQuantity);
    }

    updateCart();
}


// =====================================
// УДАЛЕНИЕ ИЗ ЗАКАЗА
// =====================================

function removeFromCart(id) {
    cart.delete(id);
    updateCart();
}


// =====================================
// ОТОБРАЖЕНИЕ ЗАКАЗА
// =====================================

function updateCart() {
    isCalculated = false;

    pdfButton.disabled = true;

    calculationMessage.textContent = "";

    cartCount.textContent = Array.from(cart.values())
        .reduce((sum, quantity) => sum + quantity, 0);

    if (cart.size === 0) {
        cartItems.innerHTML = `
            <p class="empty-cart">
                Вы пока не добавили технику в заказ.
            </p>
        `;

        totalPrice.textContent = "0 ₽";
        return;
    }

    cartItems.innerHTML = Array.from(cart.entries())
        .map(([id, quantity]) => {

            const item = equipment.find(
                product => product.id === id
            );

            return `
                <div class="cart-item">

                    <div class="cart-item-top">
                        <span class="cart-item-name">
                            ${escapeHTML(item.name)}
                        </span>

                        <button
                            class="button-ghost remove-button"
                            data-action="remove"
                            data-id="${id}"
                            title="Удалить"
                        >
                            ✕
                        </button>
                    </div>

                    <p class="cart-item-price">
                        ${formatPrice(item.price * quantity)}
                    </p>

                    <div class="quantity-controls">

                        <button
                            data-action="decrease"
                            data-id="${id}"
                        >−</button>

                        <span>${quantity}</span>

                        <button
                            data-action="increase"
                            data-id="${id}"
                        >+</button>

                    </div>

                </div>
            `;
        }).join("");

    totalPrice.textContent = "—";
}


// =====================================
// РАСЧЁТ СТОИМОСТИ ЧЕРЕЗ FASTAPI
// =====================================

async function calculateOrder() {
    if (cart.size === 0) {
        calculationMessage.textContent =
            "Сначала добавьте технику в заказ.";

        return;
    }

    calculateButton.disabled = true;
    calculateButton.textContent = "Выполняется расчёт...";

    try {
        const items = Array.from(cart.entries()).map(
            ([id, quantity]) => ({
                equipment_id: id,
                quantity: quantity
            })
        );

        const response = await fetch(
            `${API_URL}/calculate`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ items })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.detail || "Ошибка расчёта"
            );
        }

        totalPrice.textContent = formatPrice(result.total);

        isCalculated = true;
        pdfButton.disabled = false;

        calculationMessage.textContent =
            "Стоимость успешно рассчитана.";

    } catch (error) {
        calculationMessage.textContent = error.message;
        console.error(error);

    } finally {
        calculateButton.disabled = false;
        calculateButton.textContent = "Рассчитать стоимость";
    }
}


// =====================================
// ПОДРОБНАЯ ИНФОРМАЦИЯ
// =====================================

async function showDetails(id) {
    try {
        const response = await fetch(
            `${API_URL}/equipment/${id}`
        );

        if (!response.ok) {
            throw new Error("Не удалось загрузить информацию");
        }

        const item = await response.json();

        dialogBody.innerHTML = `
            <span class="card-status ${getStatusClass(item.status)}">
                ${escapeHTML(item.status)}
            </span>

            <h2>${escapeHTML(item.name)}</h2>

            <p>${escapeHTML(item.description)}</p>

            <h3>Основные характеристики</h3>

            <p>Категория: ${escapeHTML(item.category)}</p>
            <p>Грузоподъёмность: ${escapeHTML(item.payload ?? "—")} кг</p>
            <p>Тип привода: ${escapeHTML(item.drive ?? "—")}</p>

            <h3 class="card-price">
                ${formatPrice(item.price)}
            </h3>

            <button
                class="button button-primary"
                id="dialog-add-button"
            >
                Добавить в заказ
            </button>
        `;

        dialog.showModal();

        document.getElementById("dialog-add-button")
            .addEventListener("click", () => {
                addToCart(id);
                dialog.close();
            });

    } catch (error) {
        alert(error.message);
        console.error(error);
    }
}


// =====================================
// ОБРАБОТЧИКИ СОБЫТИЙ
// =====================================

equipmentList.addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");

    if (!button) {
        return;
    }

    const id = Number(button.dataset.id);
    const action = button.dataset.action;

    if (action === "add") {
        addToCart(id);
    }

    if (action === "details") {
        showDetails(id);
    }
});


cartItems.addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");

    if (!button) {
        return;
    }

    const id = Number(button.dataset.id);
    const action = button.dataset.action;

    if (action === "increase") {
        changeQuantity(id, 1);
    }

    if (action === "decrease") {
        changeQuantity(id, -1);
    }

    if (action === "remove") {
        removeFromCart(id);
    }
});


searchInput.addEventListener("input", renderEquipment);

categoryFilter.addEventListener("change", renderEquipment);

calculateButton.addEventListener("click", calculateOrder);

clearButton.addEventListener("click", () => {
    cart.clear();
    updateCart();
});

document.getElementById("dialog-close")
    .addEventListener("click", () => {
        dialog.close();
    });

dialog.addEventListener("click", event => {
    if (event.target === dialog) {
        dialog.close();
    }
});



async function downloadPDF() {
    if (!isCalculated || cart.size === 0) {
        calculationMessage.textContent =
            "Сначала выполните расчёт стоимости.";

        return;
    }

    const customer = {
        name: document.getElementById("customer-name").value.trim(),
        company: document.getElementById("customer-company").value.trim(),
        phone: document.getElementById("customer-phone").value.trim(),
        email: document.getElementById("customer-email").value.trim()
    };

    const customerFields = [
        "customer-name",
        "customer-company",
        "customer-phone",
        "customer-email"
    ];

    for (const fieldId of customerFields) {
        const field = document.getElementById(fieldId);

        if (!field.reportValidity()) {
    return;
}
    }

    pdfButton.disabled = true;
    pdfButton.textContent = "Формирование PDF...";

    try {
        const items = Array.from(cart.entries()).map(
            ([id, quantity]) => ({
                equipment_id: id,
                quantity: quantity
            })
        );

        const response = await fetch(
            `${API_URL}/orders/pdf`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    customer: customer,
                    items: items
                })
            }
        );

        if (!response.ok) {
            const error = await response.json();

            throw new Error(
                error.detail || "Не удалось сформировать PDF"
            );
        }

        const pdfBlob = await response.blob();
        const pdfUrl = URL.createObjectURL(pdfBlob);

        const link = document.createElement("a");

        link.href = pdfUrl;
        link.download = "oiltech_order.pdf";

        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(pdfUrl);

        calculationMessage.textContent =
            "PDF успешно сформирован.";

    } catch (error) {
        calculationMessage.textContent = error.message;
        console.error(error);

    } finally {
        pdfButton.disabled = false;
        pdfButton.textContent = "Сохранить расчёт в PDF";
    }
}


pdfButton.addEventListener("click", downloadPDF);


// =====================================
// ЗАПУСК
// =====================================

loadEquipment();
