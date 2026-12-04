'use strict';

(() => {
  const products = window.CzarsProducts;
  const STORAGE_KEY = 'czarsEnquiryItems';
  const WHATSAPP_NUMBER = '447577967600';

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[character]);
  }

  function readItems(status) {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (!Array.isArray(saved)) throw new TypeError('Saved enquiry bag is not a list.');
      return [...new Map(saved.map(item => {
        const id = typeof item === 'string' ? item : item.id;
        const quantity = typeof item === 'string' ? 1 : Number(item.quantity);
        if (!products.some(product => product.id === id) || !Number.isInteger(quantity) || quantity < 1) return null;
        return [id, { id, quantity: Math.min(quantity, 99) }];
      }).filter(Boolean))].map(([, item]) => item);
    } catch (error) {
      console.error('Saved enquiry bag could not be loaded.', error);
      if (status) status.textContent = 'Your saved enquiry list could not be read in this browser.';
      return [];
    }
  }

  function saveItems(items, status) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      window.dispatchEvent(new Event('czars:cart-updated'));
      return true;
    } catch (error) {
      console.error('Enquiry bag could not be saved.', error);
      if (status) status.textContent = 'Your browser could not save the enquiry list. Check browser storage settings and try again.';
      return false;
    }
  }

  function addItem(productId, status) {
    const items = readItems(status);
    const existing = items.find(item => item.id === productId);
    if (existing) {
      if (status) status.textContent = 'This product is already in your enquiry list. You can change its quantity in the bag.';
      return;
    }
    items.push({ id: productId, quantity: 1 });
    if (saveItems(items, status) && status) status.textContent = 'Added to your enquiry bag.';
  }

  function addItemQuantity(productId, quantity, status) {
    const items = readItems(status);
    const existing = items.find(item => item.id === productId);
    const requested = Math.max(1, Math.min(99, Number.isInteger(Number(quantity)) ? Number(quantity) : 1));
    let limitReached = false;
    if (status) status.textContent = '';
    if (existing) {
      if (existing.quantity + requested > 99 && status) {
        status.textContent = 'A maximum of 99 of this product can be added to your enquiry bag.';
        limitReached = true;
      }
      existing.quantity = Math.min(99, existing.quantity + requested);
    } else {
      items.push({ id: productId, quantity: requested });
    }

    if (saveItems(items, status) && status && !limitReached) {
      status.textContent = 'Product quantity added to your enquiry bag.';
    }
  }

  function updateItem(productId, change, status) {
    const items = readItems(status);
    const selected = items.find(item => item.id === productId);
    if (!selected) return;
    selected.quantity += change;
    const updated = selected.quantity < 1
      ? items.filter(item => item.id !== productId)
      : items.map(item => item.id === productId ? { ...item, quantity: Math.min(item.quantity, 99) } : item);
    if (selected.quantity > 99 && status) status.textContent = 'You can enquire about up to 99 of each product.';
    saveItems(updated, status);
    renderCart();
  }

  function renderShop() {
    const grid = document.getElementById('pageProductGrid');
    if (!grid) return;

    const search = document.getElementById('pageProductSearch');
    const category = document.getElementById('pageCategoryFilter');
    const sort = document.getElementById('pageSortProducts');
    const count = document.getElementById('pageShopCount');
    const status = document.getElementById('pageShopStatus');
    const emptyState = document.getElementById('pageShopEmpty');
    const shortcuts = [...document.querySelectorAll('[data-page-category]')];

    function refreshShortcuts() {
      shortcuts.forEach(button => {
        const selected = button.dataset.pageCategory === category.value;
        button.classList.toggle('is-active', selected);
        button.setAttribute('aria-pressed', String(selected));
      });
    }

    function render() {
      const term = search.value.trim().toLocaleLowerCase();
      const categoryValue = category.value;
      let visible = products.filter(product => (
        (categoryValue === 'all' || product.category === categoryValue) &&
        `${product.name} ${product.categoryLabel} ${product.description}`.toLocaleLowerCase().includes(term)
      ));

      if (sort.value === 'name-az') visible.sort((a, b) => a.name.localeCompare(b.name));
      if (sort.value === 'name-za') visible.sort((a, b) => b.name.localeCompare(a.name));

      count.textContent = `${visible.length} of ${products.length} products shown`;
      grid.hidden = visible.length === 0;
      emptyState.hidden = visible.length > 0;
      grid.innerHTML = visible.length ? visible.map(product => `
        <article class="product-card">
          <div class="product-photo">
            <img src="${escapeHTML(product.image)}" alt="${escapeHTML(product.imageAlt)}" loading="lazy">
            <span class="product-tag ${product.pending ? 'pending' : ''}">${escapeHTML(product.tag)}</span>
          </div>
          <div class="product-card-info">
            <p class="product-category">${escapeHTML(product.categoryLabel)}</p>
            <h3>${escapeHTML(product.name)}</h3>
            <div class="product-meta"><span>Price on enquiry</span></div>
            <a class="page-product-link" href="product.html?id=${encodeURIComponent(product.id)}">Product details</a>
            <button class="page-add-button" type="button" data-page-add="${escapeHTML(product.id)}">Add to enquiry +</button>
          </div>
        </article>
      `).join('') : '<p class="page-empty">No products match your search. Try another term or category.</p>';
    }

    search.addEventListener('input', render);
    category.addEventListener('change', () => {
      refreshShortcuts();
      render();
    });
    sort.addEventListener('change', render);
    shortcuts.forEach(button => {
      button.addEventListener('click', () => {
        category.value = button.dataset.pageCategory;
        category.dispatchEvent(new Event('change', { bubbles: true }));
      });
    });

    function resetFilters() {
      search.value = '';
      category.value = 'all';
      sort.value = 'featured';
      category.dispatchEvent(new Event('change', { bubbles: true }));
    }

    document.getElementById('pageClearFilters').addEventListener('click', resetFilters);
    document.getElementById('pageShopReset').addEventListener('click', resetFilters);
    grid.addEventListener('click', event => {
      const button = event.target.closest('[data-page-add]');
      if (button) addItem(button.dataset.pageAdd, status);
    });
    refreshShortcuts();
    render();
  }

  function renderProductDetail() {
    const container = document.getElementById('pageProductDetail');
    if (!container) return;
    const id = new URLSearchParams(window.location.search).get('id');
    const product = products.find(item => item.id === id);
    if (!product) {
      const main = document.getElementById('czProductPage');
      main.innerHTML = `
        <section class="page-section">
          <div class="page-shell page-empty">
            <h1>Product not found</h1>
            <p>We could not find that product. It may have been removed or the link may be incorrect.</p>
            <a class="button button-dark" href="shop.html">Return to the collection</a>
          </div>
        </section>`;
      return;
    }

    document.title = `${product.name} | C'zars Cosmetics`;
    document.getElementById('czBreadcrumbProduct').textContent = product.name;
    document.getElementById('czDetailMainImage').src = product.image;
    document.getElementById('czDetailMainImage').alt = product.imageAlt;
    document.getElementById('czDetailCategory').textContent = `${product.categoryLabel} · ${product.tag}`;
    document.getElementById('czDetailName').textContent = product.name;
    document.getElementById('czDetailDescription').textContent = product.description;
    document.getElementById('czDetailPrice').textContent = 'Price confirmed on enquiry';
    document.getElementById('czDetailAvailability').textContent = 'Please enquire to confirm current availability.';
    document.getElementById('czDetailIngredients').textContent = product.ingredients;
    document.getElementById('czDetailBenefits').textContent = product.description;
    document.getElementById('czDetailUsage').textContent = `Follow only the directions and precautions on the approved product packaging. ${product.caveat} If these details are unavailable or unclear, confirm product-specific guidance with C'zars before use.`;

    const quantity = document.getElementById('czDetailQuantity');
    const status = document.getElementById('czDetailStatus');
    const whatsapp = document.getElementById('czDetailWhatsApp');

    function updateWhatsAppLink() {
      const amount = Math.max(1, Math.min(99, Number(quantity.value) || 1));
      const message = [
        "Hello C'zars Cosmetics,",
        '',
        'I would like to enquire about this product:',
        `${product.name} — quantity: ${amount}`,
        '',
        'Please confirm current price, availability and product details. This is an enquiry, not an order.'
      ].join('\n');
      whatsapp.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
    }

    document.getElementById('czQuantityMinus').addEventListener('click', () => {
      quantity.value = String(Math.max(1, (Number(quantity.value) || 1) - 1));
      updateWhatsAppLink();
    });

    document.getElementById('czQuantityPlus').addEventListener('click', () => {
      quantity.value = String(Math.min(99, (Number(quantity.value) || 1) + 1));
      updateWhatsAppLink();
    });

    quantity.addEventListener('input', () => {
      const parsed = Number(quantity.value);
      if (Number.isInteger(parsed) && parsed >= 1 && parsed <= 99) {
        updateWhatsAppLink();
      }
    });

    quantity.addEventListener('change', () => {
      quantity.value = String(Math.max(1, Math.min(99, Number(quantity.value) || 1)));
      updateWhatsAppLink();
    });

    document.getElementById('czDetailAddToCart').addEventListener('click', () => {
      addItemQuantity(product.id, Number(quantity.value), status);
    });

    updateWhatsAppLink();
    renderRelatedProducts(product);
  }

  function renderRelatedProducts(product) {
    const container = document.getElementById('czRelatedProducts');
    if (!container) return;

    const sameCategory = products.filter(item => item.id !== product.id && item.category === product.category);
    const related = (sameCategory.length ? sameCategory : products.filter(item => item.id !== product.id)).slice(0, 3);
    container.replaceChildren();

    related.forEach(item => {
      const card = document.createElement('article');
      card.className = 'page-related-card';
      const link = document.createElement('a');
      link.href = `product.html?id=${encodeURIComponent(item.id)}`;

      const image = document.createElement('img');
      image.src = item.image;
      image.alt = item.imageAlt;
      image.loading = 'lazy';

      const content = document.createElement('div');
      content.className = 'page-related-card-content';
      const category = document.createElement('p');
      category.className = 'page-tag';
      category.textContent = item.categoryLabel;
      const heading = document.createElement('h3');
      heading.textContent = item.name;
      const description = document.createElement('p');
      description.textContent = item.description;
      const price = document.createElement('p');
      price.className = 'page-related-price';
      price.textContent = 'Price on enquiry';
      const view = document.createElement('span');
      view.className = 'page-product-link';
      view.textContent = 'View product';

      content.append(category, heading, description, price, view);
      link.append(image, content);
      card.appendChild(link);
      container.appendChild(card);
    });
  }

  function renderCart() {
    const list = document.getElementById('pageCartList');
    if (!list) return;

    const status = document.getElementById('pageCartStatus');
    const items = readItems(status);
    const total = items.reduce((sum, item) => sum + item.quantity, 0);
    const count = document.getElementById('pageCartCount');
    const summaryCount = document.getElementById('pageCartSummaryCount');
    const emptyState = document.getElementById('pageCartEmpty');
    const actions = document.getElementById('pageCartActions');
    if (count) count.textContent = `${total} ${total === 1 ? 'item' : 'items'}`;
    if (summaryCount) summaryCount.textContent = String(total);
    if (actions) actions.hidden = !items.length;
    if (emptyState) emptyState.hidden = Boolean(items.length);
    list.hidden = !items.length;

    if (!items.length) {
      list.innerHTML = '';
      return;
    }

    list.innerHTML = items.map(({ id, quantity }) => {
      const product = products.find(item => item.id === id);
      return `
        <article class="page-cart-item">
          <img src="${escapeHTML(product.image)}" alt="${escapeHTML(product.imageAlt)}" loading="lazy">
          <div>
            <h2>${escapeHTML(product.name)}</h2>
            <p>${escapeHTML(product.categoryLabel)} · Price on enquiry</p>
            <div class="page-cart-controls" aria-label="Quantity controls for ${escapeHTML(product.name)}">
              <button type="button" data-page-quantity="-1" data-page-id="${escapeHTML(id)}" aria-label="Decrease quantity">−</button>
              <span>${quantity}</span>
              <button type="button" data-page-quantity="1" data-page-id="${escapeHTML(id)}" aria-label="Increase quantity">+</button>
            </div>
          </div>
          <button type="button" class="page-cart-remove" data-page-remove="${escapeHTML(id)}">Remove</button>
        </article>`;
    }).join('');

    list.onclick = event => {
      const quantityButton = event.target.closest('[data-page-quantity]');
      const removeButton = event.target.closest('[data-page-remove]');
      if (quantityButton) updateItem(quantityButton.dataset.pageId, Number(quantityButton.dataset.pageQuantity), status);
      if (removeButton) {
        const remaining = readItems(status).filter(item => item.id !== removeButton.dataset.pageRemove);
        if (saveItems(remaining, status)) renderCart();
      }
    };
  }

  function renderCheckout() {
    const form = document.getElementById('pageCheckoutForm');
    if (!form) return;

    const status = document.getElementById('pageCheckoutStatus');
    const items = readItems(status);
    const list = document.getElementById('pageCheckoutItems');
    const submit = document.getElementById('pageCheckoutSubmit');
    const method = document.getElementById('pageDeliveryMethod');
    const addressField = document.getElementById('pageAddressField');
    const address = document.getElementById('pageDeliveryAddress');
    const phoneInput = document.getElementById('pageCheckoutPhone');
    const sendLink = document.getElementById('pageSendWhatsApp');

    if (!items.length) {
      list.innerHTML = '<p class="page-empty">Your enquiry bag is empty. Add products before preparing an enquiry.</p>';
      submit.disabled = true;
    } else {
      list.innerHTML = items.map(({ id, quantity }) => {
        const product = products.find(item => item.id === id);
        return `<p>${escapeHTML(product.name)} — quantity: ${quantity} · Price to be confirmed</p>`;
      }).join('');
    }

    method.addEventListener('change', () => {
      const needsAddress = method.value === 'Delivery';
      addressField.hidden = !needsAddress;
      address.required = needsAddress;
      if (!needsAddress) address.value = '';
    });

    phoneInput.addEventListener('input', () => phoneInput.setCustomValidity(''));

    form.addEventListener('submit', event => {
      event.preventDefault();
      const currentItems = readItems(status);
      if (!currentItems.length) {
        status.textContent = 'Your enquiry bag is empty. Add a product before continuing.';
        return;
      }

      const data = new FormData(form);
      const name = String(data.get('name') || '').trim();
      const phone = String(data.get('phone') || '').trim();
      const phoneDigits = phone.replace(/\D/g, '').length;
      phoneInput.setCustomValidity(
        phoneDigits < 7 || phoneDigits > 15 || !/^[+\d\s().-]+$/.test(phone)
          ? 'Enter a valid phone number.'
          : ''
      );
      if (!form.reportValidity()) return;

      const email = String(data.get('email') || '').trim();
      const selectedMethod = String(data.get('deliveryMethod') || '');
      const selectedAddress = String(data.get('address') || '').trim();
      const notes = String(data.get('notes') || '').trim();
      const lines = [
        "Hello C'zars Cosmetics,",
        '',
        'I would like to enquire about the following products:',
        ...currentItems.map(({ id, quantity }, index) => {
          const product = products.find(item => item.id === id);
          return `${index + 1}. ${product.name} — quantity: ${quantity}`;
        }),
        '',
        `Name: ${name}`,
        `Phone: ${phone}`,
        `Email: ${email || 'Not provided'}`,
        `Preferred option: ${selectedMethod}`,
        ...(selectedMethod === 'Delivery' ? [`Delivery address: ${selectedAddress}`] : []),
        `Additional instructions: ${notes || 'None'}`,
        '',
        'Please confirm current prices, availability and any delivery details. This is an enquiry, not an order.'
      ];
      sendLink.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
      sendLink.hidden = false;
      status.textContent = 'Your enquiry message is ready. Review it in WhatsApp and choose whether to send it.';
    });
  }

  function setupContactForm() {
    const form = document.getElementById('pageContactForm');
    if (!form) return;
    const status = document.getElementById('pageContactStatus');

    form.addEventListener('submit', event => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      const subject = encodeURIComponent(`C'zars Cosmetics - ${String(data.get('topic') || 'General enquiry')}`);
      const body = encodeURIComponent(`Hello C'zars Cosmetics,\n\nName: ${String(data.get('name') || '').trim()}\nEmail: ${String(data.get('email') || '').trim()}\n\nEnquiry:\n${String(data.get('message') || '').trim()}\n\nSent through the C'zars Cosmetics website.`);
      status.textContent = 'Your email application is opening with your enquiry prepared. Review it there and send it when ready.';
      window.location.href = `mailto:Czarexfoliating@gmail.com?subject=${subject}&body=${body}`;
    });
  }

  const shop = document.getElementById('pageProductGrid');
  if (shop) renderShop();
  renderProductDetail();
  renderCart();
  renderCheckout();
  setupContactForm();
})();
