'use strict';

const products = window.CzarsProducts;

const productGrid = document.getElementById('productGrid');
const modal = document.getElementById('productModal');
const drawer = document.getElementById('enquiryDrawer');
const drawerBackdrop = document.getElementById('drawerBackdrop');
const toast = document.getElementById('toast');
let enquiryItems = loadEnquiryItems();
let activeProductId = null;
let lastFocusedElement = null;
let toastTimeout;

function loadEnquiryItems() {
  try {
    const saved = JSON.parse(localStorage.getItem('czarsEnquiryItems') || '[]');
    if (!Array.isArray(saved)) return [];

    const items = saved.map(item => {
      const id = typeof item === 'string' ? item : item.id;
      const quantity = typeof item === 'string' ? 1 : item.quantity;
      if (!products.some(product => product.id === id) || !Number.isInteger(quantity) || quantity < 1) return null;
      return { id, quantity: Math.min(quantity, 99) };
    }).filter(Boolean);

    return [...new Map(items.map(item => [item.id, item])).values()];
  } catch (error) {
    console.warn('Saved enquiry bag could not be loaded.', error);
    return [];
  }
}

function saveEnquiryItems() {
  try {
    localStorage.setItem('czarsEnquiryItems', JSON.stringify(enquiryItems));
    window.dispatchEvent(new Event('czars:cart-updated'));
  } catch (error) {
    showToast('Your list is active for this visit, but browser storage is unavailable.');
  }
}

let activeCategory = 'all';
const productSearch = document.getElementById('productSearch');
const clearSearch = document.getElementById('clearSearch');
const categoryFilter = document.getElementById('categoryFilter');
const sortProducts = document.getElementById('sortProducts');
const productResults = document.getElementById('productResults');

function renderProducts(filter = activeCategory) {
  activeCategory = filter;
  if (categoryFilter) categoryFilter.value = filter;

  const searchTerm = productSearch ? productSearch.value.trim().toLocaleLowerCase() : '';
  let visibleProducts = products.filter(product => (
    (filter === 'all' || product.category === filter) &&
    `${product.name} ${product.categoryLabel} ${product.description}`.toLocaleLowerCase().includes(searchTerm)
  ));

  if (sortProducts && sortProducts.value === 'name-az') {
    visibleProducts.sort((first, second) => first.name.localeCompare(second.name));
  } else if (sortProducts && sortProducts.value === 'name-za') {
    visibleProducts.sort((first, second) => second.name.localeCompare(first.name));
  }

  if (clearSearch) clearSearch.hidden = !searchTerm;

  if (productResults) {
    productResults.textContent = searchTerm || filter !== 'all'
      ? `${visibleProducts.length} of ${products.length} products shown`
      : `Explore ${visibleProducts.length} products`;
  }

  productGrid.innerHTML = visibleProducts.length ? visibleProducts.map((product, index) => `
    <article class="product-card" style="animation-delay:${index * 45}ms">
      <div class="product-photo">
        <img src="${product.image}" alt="${escapeHTML(product.imageAlt)}" loading="lazy">
        <span class="product-tag ${product.pending ? 'pending' : ''}">${escapeHTML(product.tag)}</span>
        <button class="quick-view" type="button" data-open-product="${escapeHTML(product.id)}" aria-label="View details for ${escapeHTML(product.name)}">Quick view ↗</button>
      </div>
      <div class="product-card-info">
        <p class="product-category">${escapeHTML(product.categoryLabel)}</p>
        <h3>${escapeHTML(product.name)}</h3>
        <div class="product-meta"><span>Price on enquiry</span><button class="add-product" type="button" data-add-product="${escapeHTML(product.id)}">${enquiryItems.some(item => item.id === product.id) ? 'Added ✓' : 'Add to enquiry +'}</button></div>
      </div>
    </article>
  `).join('') : `
    <div class="no-products">
      <h3>Nothing found just yet.</h3>
      <p>Try another search or choose a different category.</p>
    </div>
  `;
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function updateEnquiryUI() {
  document.querySelectorAll('[data-add-product]').forEach(button => {
    const isAdded = enquiryItems.some(item => item.id === button.dataset.addProduct);
    button.textContent = isAdded ? 'Added ✓' : 'Add to enquiry +';
  });
  const modalAddButton = document.getElementById('modalAddButton');
  if (activeProductId && modalAddButton) {
    modalAddButton.textContent = enquiryItems.some(item => item.id === activeProductId)
      ? 'Already in enquiry bag ✓'
      : 'Add to enquiry bag +';
  }
  renderDrawerItems();
}

function addToEnquiry(productId) {
  if (!products.some(product => product.id === productId)) return;
  if (enquiryItems.some(item => item.id === productId)) {
    showToast('This product is already in your enquiry bag. Change its quantity there.');
    return;
  }
  enquiryItems.push({ id: productId, quantity: 1 });
  saveEnquiryItems();
  updateEnquiryUI();
  showToast('Added to your enquiry bag.');
}

function removeFromEnquiry(productId) {
  enquiryItems = enquiryItems.filter(item => item.id !== productId);
  saveEnquiryItems();
  updateEnquiryUI();
}

function changeEnquiryQuantity(productId, amount) {
  const item = enquiryItems.find(entry => entry.id === productId);
  if (!item) return;
  const nextQuantity = item.quantity + amount;
  if (nextQuantity < 1) {
    removeFromEnquiry(productId);
    return;
  }
  if (nextQuantity > 99) {
    showToast('A maximum of 99 of each product can be added.');
    return;
  }
  item.quantity = nextQuantity;
  saveEnquiryItems();
  updateEnquiryUI();
}

function renderDrawerItems() {
  const container = document.getElementById('drawerItems');
  const quantity = document.getElementById('drawerQuantity');
  const copyButton = document.getElementById('copyEnquiry');
  const whatsappButton = document.getElementById('whatsappEnquiry');
  const clearButton = document.getElementById('clearEnquiry');
  const itemCount = enquiryItems.reduce((total, item) => total + item.quantity, 0);
  quantity.textContent = String(itemCount);
  copyButton.disabled = itemCount === 0;
  whatsappButton.disabled = itemCount === 0;
  clearButton.disabled = itemCount === 0;

  if (itemCount === 0) {
    container.innerHTML = '<p class="empty-drawer">Your list is waiting for a little inspiration.</p>';
    return;
  }

  container.innerHTML = enquiryItems.map(({ id, quantity: productQuantity }) => {
    const product = products.find(item => item.id === id);
    return `<article class="drawer-item">
      <img src="${product.image}" alt="" loading="lazy">
      <div class="drawer-item-details"><h3>${escapeHTML(product.name)}</h3><p>${escapeHTML(product.categoryLabel)} · Price on enquiry</p>
        <div class="enquiry-quantity">
          <button type="button" data-decrease-product="${escapeHTML(product.id)}" aria-label="Decrease ${escapeHTML(product.name)} quantity">−</button>
          <span aria-live="polite">${productQuantity}</span>
          <button type="button" data-increase-product="${escapeHTML(product.id)}" aria-label="Increase ${escapeHTML(product.name)} quantity">+</button>
        </div>
      </div>
      <button class="remove-item" type="button" data-remove-product="${product.id}" aria-label="Remove ${escapeHTML(product.name)}">Remove</button>
    </article>`;
  }).join('');
}

function openProduct(productId) {
  const product = products.find(item => item.id === productId);
  if (!product) return;
  activeProductId = productId;
  lastFocusedElement = document.activeElement;
  document.getElementById('modalImage').src = product.image;
  document.getElementById('modalImage').alt = product.imageAlt;
  document.getElementById('modalCategory').textContent = product.categoryLabel.toUpperCase();
  document.getElementById('modalTitle').textContent = product.name;
  document.getElementById('modalDescription').textContent = product.description;
  document.getElementById('modalIngredients').textContent = product.ingredients;
  document.getElementById('modalCaveat').textContent = product.caveat;
  document.getElementById('modalAddButton').textContent = enquiryItems.some(item => item.id === productId) ? 'Already in enquiry bag ✓' : 'Add to enquiry bag +';
  modal.hidden = false;
  document.body.classList.add('no-scroll');
  document.getElementById('closeProductModal').focus();
}

function closeProduct() {
  modal.hidden = true;
  document.body.classList.remove('no-scroll');
  if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') lastFocusedElement.focus();
}

function openDrawer() {
  drawer.classList.add('is-open');
  drawer.setAttribute('aria-hidden', 'false');
  drawerBackdrop.hidden = false;
  document.body.classList.add('no-scroll');
  document.getElementById('closeEnquiry').focus();
}

function closeDrawer() {
  drawer.classList.remove('is-open');
  drawer.setAttribute('aria-hidden', 'true');
  drawerBackdrop.hidden = true;
  document.body.classList.remove('no-scroll');
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove('is-visible'), 2800);
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return true;
  }
  const temporary = document.createElement('textarea');
  temporary.value = text;
  temporary.style.position = 'fixed';
  temporary.style.opacity = '0';
  document.body.appendChild(temporary);
  temporary.select();
  const succeeded = document.execCommand('copy');
  temporary.remove();
  return succeeded;
}

// Product category filters
const filterButtons = document.querySelectorAll('.filter-button');
filterButtons.forEach(button => {
  button.addEventListener('click', () => {
    filterButtons.forEach(item => {
      item.classList.toggle('is-active', item === button);
      item.setAttribute('aria-pressed', String(item === button));
    });
    renderProducts(button.dataset.filter);
  });
});

if (productSearch) {
  productSearch.addEventListener('input', () => renderProducts());
}

if (clearSearch) {
  clearSearch.addEventListener('click', () => {
    productSearch.value = '';
    renderProducts();
    productSearch.focus();
  });
}

if (categoryFilter) {
  categoryFilter.addEventListener('change', () => {
    filterButtons.forEach(button => {
      const isActive = button.dataset.filter === categoryFilter.value;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-pressed', String(isActive));
    });
    renderProducts(categoryFilter.value);
  });
}

if (sortProducts) {
  sortProducts.addEventListener('change', () => renderProducts());
}

// Product actions use delegated events so filtered cards remain interactive.
productGrid.addEventListener('click', event => {
  const addButton = event.target.closest('[data-add-product]');
  const openButton = event.target.closest('[data-open-product]');
  if (addButton) addToEnquiry(addButton.dataset.addProduct);
  if (openButton) openProduct(openButton.dataset.openProduct);
});

document.addEventListener('click', event => {
  const openButton = event.target.closest('[data-open-product]');
  if (openButton && !productGrid.contains(openButton)) openProduct(openButton.dataset.openProduct);
  const removeButton = event.target.closest('[data-remove-product]');
  if (removeButton) removeFromEnquiry(removeButton.dataset.removeProduct);
  const increaseButton = event.target.closest('[data-increase-product]');
  if (increaseButton) changeEnquiryQuantity(increaseButton.dataset.increaseProduct, 1);
  const decreaseButton = event.target.closest('[data-decrease-product]');
  if (decreaseButton) changeEnquiryQuantity(decreaseButton.dataset.decreaseProduct, -1);
});

document.getElementById('modalAddButton').addEventListener('click', () => {
  if (activeProductId) addToEnquiry(activeProductId);
});
document.getElementById('closeProductModal').addEventListener('click', closeProduct);
modal.addEventListener('click', event => { if (event.target === modal) closeProduct(); });

document.getElementById('openEnquiry').addEventListener('click', event => {
  event.preventDefault();
  openDrawer();
});
document.getElementById('closeEnquiry').addEventListener('click', closeDrawer);
drawerBackdrop.addEventListener('click', closeDrawer);
document.getElementById('copyEnquiry').addEventListener('click', async () => {
  const enquiry = buildProductEnquiry();
  try {
    const succeeded = await copyText(enquiry);
    showToast(succeeded ? 'Enquiry details copied. Paste them into your message.' : 'Copy was not available in this browser.');
  } catch (error) {
    showToast('Copy was not available in this browser.');
  }
});

function buildProductEnquiry() {
  const selected = enquiryItems.map(({ id, quantity }) => {
    const product = products.find(item => item.id === id);
    return `${product.name} — quantity: ${quantity}`;
  });
  return [
    "Hello C'zars Cosmetics,",
    '',
    'I would like to enquire about these products:',
    ...selected.map((item, index) => `${index + 1}. ${item}`),
    '',
    'Please confirm current prices and availability. This is an enquiry, not an order.'
  ].join('\n');
}

const checkoutPanel = document.getElementById('czCheckoutPanel');
const checkoutOverlay = document.getElementById('czCheckoutOverlay');
const checkoutForm = document.getElementById('czCheckoutForm');
const checkoutStatus = document.getElementById('czCheckoutStatus');
const checkoutDeliveryMethod = document.getElementById('czDeliveryMethod');
const checkoutAddressField = document.getElementById('czAddressField');
const checkoutAddress = document.getElementById('czDeliveryAddress');
let checkoutReturnFocus = null;

function renderCheckoutItems() {
  const container = document.getElementById('czCheckoutItems');
  const count = document.getElementById('czCheckoutItemCount');
  const itemCount = enquiryItems.reduce((total, item) => total + item.quantity, 0);

  count.textContent = `${itemCount} ${itemCount === 1 ? 'item' : 'items'}`;
  if (!itemCount) {
    container.innerHTML = '<p class="cz-checkout-empty">Your enquiry bag is empty. Close this panel to add products.</p>';
    return;
  }

  container.replaceChildren();
  enquiryItems.forEach(({ id, quantity }) => {
    const product = products.find(item => item.id === id);
    if (!product) return;

    const article = document.createElement('article');
    article.className = 'cz-checkout-item';

    const imageWrap = document.createElement('div');
    imageWrap.className = 'cz-checkout-item-image';
    const image = document.createElement('img');
    image.src = product.image;
    image.alt = product.imageAlt;
    image.loading = 'lazy';
    imageWrap.appendChild(image);

    const info = document.createElement('div');
    info.className = 'cz-checkout-item-info';
    const name = document.createElement('h4');
    name.textContent = product.name;
    const quantityText = document.createElement('p');
    quantityText.textContent = `${product.categoryLabel} · Quantity: ${quantity}`;
    info.append(name, quantityText);

    const price = document.createElement('span');
    price.className = 'cz-checkout-item-price';
    price.textContent = 'Price to be confirmed';

    article.append(imageWrap, info, price);
    container.appendChild(article);
  });
}

function openCheckout() {
  if (!enquiryItems.length) return;
  checkoutReturnFocus = document.getElementById('openEnquiry');
  closeDrawer();
  renderCheckoutItems();
  checkoutStatus.textContent = '';
  checkoutStatus.replaceChildren();
  checkoutPanel.classList.add('is-active');
  checkoutOverlay.hidden = false;
  checkoutOverlay.classList.add('is-active');
  checkoutPanel.setAttribute('aria-hidden', 'false');
  checkoutPanel.inert = false;
  document.body.classList.add('no-scroll');
  document.getElementById('czCheckoutClose').focus();
}

function closeCheckout() {
  checkoutPanel.classList.remove('is-active');
  checkoutOverlay.classList.remove('is-active');
  checkoutPanel.setAttribute('aria-hidden', 'true');
  checkoutPanel.inert = true;
  document.body.classList.remove('no-scroll');
  window.setTimeout(() => {
    if (!checkoutPanel.classList.contains('is-active')) checkoutOverlay.hidden = true;
  }, 300);
  if (checkoutReturnFocus && typeof checkoutReturnFocus.focus === 'function') checkoutReturnFocus.focus();
}

checkoutPanel.inert = true;
document.getElementById('whatsappEnquiry').addEventListener('click', openCheckout);
document.getElementById('czCheckoutClose').addEventListener('click', closeCheckout);
checkoutOverlay.addEventListener('click', closeCheckout);

checkoutDeliveryMethod.addEventListener('change', () => {
  const needsAddress = checkoutDeliveryMethod.value === 'Delivery';
  checkoutAddressField.hidden = !needsAddress;
  checkoutAddress.required = needsAddress;
  if (!needsAddress) checkoutAddress.value = '';
});

checkoutForm.addEventListener('submit', event => {
  event.preventDefault();
  checkoutStatus.textContent = '';
  checkoutStatus.replaceChildren();

  if (!enquiryItems.length) {
    checkoutStatus.textContent = 'Your enquiry bag is empty. Close this panel and add a product first.';
    return;
  }

  const formData = new FormData(checkoutForm);
  const name = String(formData.get('customerName') || '').trim();
  const phone = String(formData.get('customerPhone') || '').trim();
  const email = String(formData.get('customerEmail') || '').trim();
  const deliveryMethod = String(formData.get('deliveryMethod') || '');
  const address = String(formData.get('deliveryAddress') || '').trim();
  const notes = String(formData.get('orderNotes') || '').trim();
  const phoneDigits = phone.replace(/\D/g, '').length;

  if (phoneDigits < 7 || phoneDigits > 15 || !/^[+\d\s().-]+$/.test(phone)) {
    document.getElementById('czCustomerPhone').setCustomValidity('Enter a valid phone number.');
  } else {
    document.getElementById('czCustomerPhone').setCustomValidity('');
  }

  if (!checkoutForm.reportValidity()) return;

  const lines = [
    "Hello C'zars Cosmetics,",
    '',
    'I would like to enquire about the following products:',
    ...enquiryItems.map(({ id, quantity }, index) => {
      const product = products.find(item => item.id === id);
      return `${index + 1}. ${product.name} — quantity: ${quantity}`;
    }),
    '',
    `Name: ${name}`,
    `Phone: ${phone}`,
    `Email: ${email || 'Not provided'}`,
    `Preferred option: ${deliveryMethod}`,
    ...(deliveryMethod === 'Delivery' ? [`Delivery address: ${address}`] : []),
    `Additional instructions: ${notes || 'None'}`,
    '',
    'Please confirm product prices, availability and any delivery charges. This is an enquiry, not an order.'
  ];
  const url = `https://wa.me/447577967600?text=${encodeURIComponent(lines.join('\n'))}`;
  checkoutStatus.textContent = 'Your enquiry is ready. Open WhatsApp to review it; it will not be sent until you choose Send. ';
  const whatsappLink = document.createElement('a');
  whatsappLink.href = url;
  whatsappLink.target = '_blank';
  whatsappLink.rel = 'noopener noreferrer';
  whatsappLink.textContent = 'Open prepared WhatsApp enquiry';
  checkoutStatus.appendChild(whatsappLink);
});

document.getElementById('clearEnquiry').addEventListener('click', () => {
  if (!enquiryItems.length || !window.confirm('Clear all products from your enquiry bag?')) return;
  enquiryItems = [];
  saveEnquiryItems();
  updateEnquiryUI();
  showToast('Your enquiry bag has been cleared.');
});

/* =====================================
   C'ZARS — CONTACT ENQUIRY SYSTEM
===================================== */

const contactForm = document.getElementById("contactForm");
const formStatus = document.getElementById("formStatus");

if (contactForm && formStatus) {
  const nameInput = document.getElementById("customerName");
  const emailInput = document.getElementById("customerEmail");
  const phoneInput = document.getElementById("customerPhone");
  const typeInput = document.getElementById("enquiryType");
  const messageInput = document.getElementById("customerMessage");
  const honeypot = document.getElementById("website");
  const privacyConsent = document.getElementById("privacyConsent");
  const characterCount = document.getElementById("characterCount");

  function setError(input, errorId, message) {
    const errorElement = document.getElementById(errorId);
    if (errorElement) errorElement.textContent = message;
    if (input) {
      input.classList.toggle("invalid", Boolean(message));
      input.setAttribute("aria-invalid", message ? "true" : "false");
    }
  }

  function clearErrors() {
    setError(nameInput, "nameError", "");
    setError(emailInput, "emailError", "");
    setError(phoneInput, "phoneError", "");
    setError(typeInput, "typeError", "");
    setError(messageInput, "messageError", "");
    setError(privacyConsent, "privacyError", "");
    formStatus.textContent = "";
    formStatus.className = "form-status";
  }

  function validateForm() {
    clearErrors();
    let valid = true;

    const name = nameInput.value.trim();
    const email = emailInput.value.trim();
    const phone = phoneInput.value.trim();
    const enquiryType = typeInput.value;
    const message = messageInput.value.trim();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    const phoneDigits = phone.replace(/\D/g, "").length;

    if (name.length < 2 || name.length > 80) {
      setError(nameInput, "nameError", "Please enter your name (2 to 80 characters).");
      valid = false;
    }

    if (email.length > 120 || !emailPattern.test(email)) {
      setError(emailInput, "emailError", "Please enter a valid email address.");
      valid = false;
    }

    if (phone && (!/^[+\d\s().-]+$/.test(phone) || phoneDigits < 7 || phoneDigits > 15)) {
      setError(phoneInput, "phoneError", "Please enter a valid phone number.");
      valid = false;
    }

    if (!enquiryType) {
      setError(typeInput, "typeError", "Please select an enquiry type.");
      valid = false;
    }

    if (message.length < 10) {
      setError(messageInput, "messageError", "Please provide at least 10 characters.");
      valid = false;
    } else if (message.length > 2000) {
      setError(messageInput, "messageError", "Your message must be 2000 characters or fewer.");
      valid = false;
    }

    if (!privacyConsent.checked) {
      setError(privacyConsent, "privacyError", "Please agree to the privacy notice before continuing.");
      valid = false;
    }

    return valid;
  }

  function clearFieldError(input, errorId) {
    setError(input, errorId, "");
  }

  nameInput.addEventListener("input", () => clearFieldError(nameInput, "nameError"));
  emailInput.addEventListener("input", () => clearFieldError(emailInput, "emailError"));
  phoneInput.addEventListener("input", () => clearFieldError(phoneInput, "phoneError"));
  typeInput.addEventListener("change", () => clearFieldError(typeInput, "typeError"));
  messageInput.addEventListener("input", () => {
    characterCount.textContent = `${messageInput.value.length} / 2000`;
    clearFieldError(messageInput, "messageError");
  });
  privacyConsent.addEventListener("change", () => clearFieldError(privacyConsent, "privacyError"));

  contactForm.addEventListener("submit", function (event) {
    event.preventDefault();

    clearErrors();

    if (honeypot.value.trim()) {
      formStatus.textContent = "Unable to process this enquiry.";
      formStatus.className = "form-status error";
      return;
    }

    if (!validateForm()) {
      formStatus.textContent = "Please check the highlighted fields.";
      formStatus.className = "form-status error";
      const firstInvalid = contactForm.querySelector(".invalid");
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    const subject = encodeURIComponent(`C'zars Cosmetics - ${typeInput.value}`);

    const body = encodeURIComponent(`Hello C'zars Cosmetics,

Name: ${name}
Email: ${email}
Phone: ${phone || "Not provided"}
Enquiry type: ${typeInput.value}

Enquiry:
${message}

Sent through the C'zars Cosmetics website.`);

    formStatus.textContent =
      "Your email application is opening with your enquiry prepared. Review it there and send it when ready.";

    formStatus.className = "form-status success";

    window.location.href =
      `mailto:Czarexfoliating@gmail.com?subject=${subject}&body=${body}`;
  });
}

// Close dialogs with Escape.
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    if (checkoutPanel.classList.contains('is-active')) closeCheckout();
    if (!modal.hidden) closeProduct();
    if (drawer.classList.contains('is-open')) closeDrawer();
    return;
  }

  if (event.key === 'Tab' && checkoutPanel.classList.contains('is-active')) {
    const focusable = checkoutPanel.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)');
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }
});

renderProducts();
updateEnquiryUI();

/* ==========================================
   C'ZARS CUSTOMER REVIEW DISPLAY
========================================== */

(() => {
  const reviewGrid = document.getElementById('czReviewGrid');
  if (!reviewGrid) return;

  // Publish only genuine feedback with permission from the customer.
  const reviews = [];
  const averageElement = document.getElementById('czReviewAverage');
  const averageStars = document.getElementById('czReviewAverageStars');
  const summary = document.getElementById('czReviewSummaryText');
  const totalElement = document.getElementById('czReviewTotal');

  function makeElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function validReviews() {
    return reviews.filter(review => (
      review &&
      typeof review.name === 'string' &&
      review.name.trim() &&
      typeof review.text === 'string' &&
      review.text.trim() &&
      Number.isInteger(review.rating) &&
      review.rating >= 1 &&
      review.rating <= 5
    ));
  }

  function renderEmptyState() {
    averageElement.textContent = '—';
    averageStars.textContent = 'Not yet rated';
    summary.textContent = 'We are looking forward to hearing from our customers.';

    const empty = makeElement('article', 'cz-review-empty');
    const icon = makeElement('div', 'cz-review-empty-icon', '✦');
    icon.setAttribute('aria-hidden', 'true');
    const heading = makeElement('h3', '', 'Be part of our story.');
    const paragraph = makeElement(
      'p',
      '',
      "We are building a community around the C'zars experience. Be among the first to share your genuine feedback."
    );
    empty.append(icon, heading, paragraph);
    reviewGrid.appendChild(empty);
  }

  function createReviewCard(review) {
    const card = makeElement('article', 'cz-review-card');
    const stars = makeElement(
      'div',
      'cz-review-card-stars',
      `${'★'.repeat(review.rating)}${'☆'.repeat(5 - review.rating)}`
    );
    stars.setAttribute('role', 'img');
    stars.setAttribute('aria-label', `${review.rating} out of 5 stars`);

    const quote = makeElement('p', 'cz-review-card-quote', `“${review.text.trim()}”`);
    const footer = makeElement('div', 'cz-review-card-footer');
    const avatar = makeElement('div', 'cz-review-avatar', review.name.trim().charAt(0).toLocaleUpperCase());
    avatar.setAttribute('aria-hidden', 'true');

    const details = document.createElement('div');
    details.appendChild(makeElement('div', 'cz-review-customer', review.name.trim()));
    if (review.product && typeof review.product === 'string') {
      details.appendChild(makeElement('div', 'cz-review-product', review.product.trim()));
    }
    if (review.verified === true) {
      details.appendChild(makeElement('div', 'cz-review-product', 'Verified purchase'));
    }
    if (review.date && typeof review.date === 'string') {
      details.appendChild(makeElement('div', 'cz-review-date', review.date.trim()));
    }

    footer.append(avatar, details);
    card.append(stars, quote, footer);
    return card;
  }

  function renderReviews() {
    const publishedReviews = validReviews();
    reviewGrid.replaceChildren();
    totalElement.textContent = String(publishedReviews.length);

    if (!publishedReviews.length) {
      renderEmptyState();
      return;
    }

    const average = publishedReviews.reduce((sum, review) => sum + review.rating, 0) / publishedReviews.length;
    const roundedAverage = average.toFixed(1);
    averageElement.textContent = roundedAverage;
    averageStars.textContent = `${'★'.repeat(Math.round(average))}${'☆'.repeat(5 - Math.round(average))}`;
    averageStars.setAttribute('role', 'img');
    averageStars.setAttribute('aria-label', `Average rating: ${roundedAverage} out of 5`);
    summary.textContent = `Based on ${publishedReviews.length} published customer review${publishedReviews.length === 1 ? '' : 's'}.`;

    publishedReviews.forEach(review => reviewGrid.appendChild(createReviewCard(review)));
  }

  renderReviews();
  window.CzarsReviews = {
    refresh: renderReviews,
    getPublishedReviews: () => validReviews().length
  };
})();

/* Editorial scroll-reveal enhancement */
(() => {
  const revealElements = document.querySelectorAll('.cz-reveal');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!revealElements.length || reducedMotion || !('IntersectionObserver' in window)) {
    revealElements.forEach(element => element.classList.add('cz-visible'));
    return;
  }

  document.documentElement.classList.add('cz-reveal-ready');
  const observer = new IntersectionObserver((entries, currentObserver) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('cz-visible');
      currentObserver.unobserve(entry.target);
    });
  }, {
    rootMargin: '0px 0px -40px 0px',
    threshold: 0.1
  });

  revealElements.forEach(element => observer.observe(element));
})();
