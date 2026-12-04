'use strict';

(() => {
  const STORAGE_KEY = 'czarsEnquiryItems';
  const WHATSAPP_NUMBER = '447577967600';
  const EMAIL_ADDRESS = 'Czarexfoliating@gmail.com';
  const currentPath = window.location.pathname.split('/').pop().toLowerCase() || 'index.html';

  const navigationLinks = [
    { label: 'Home', url: 'index.html' },
    { label: 'Our Story', url: 'about.html' },
    { label: 'Shop', url: 'shop.html' },
    { label: 'FAQs', url: 'faq.html' },
    { label: 'Contact', url: 'contact.html' }
  ];

  const footerGroups = [
    {
      title: 'Explore',
      links: [
        { label: 'Home', url: 'index.html' },
        { label: 'Our Story', url: 'about.html' },
        { label: 'Shop All', url: 'shop.html' },
        { label: 'FAQs', url: 'faq.html' }
      ]
    },
    {
      title: 'Customer Care',
      links: [
        { label: 'Contact Us', url: 'contact.html' },
        { label: 'Enquiry Bag', url: 'cart.html' },
        { label: 'Delivery Information', url: 'delivery.html' },
        { label: 'Privacy Policy', url: 'privacy.html' },
        { label: 'Terms', url: 'terms.html' }
      ]
    }
  ];

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[character]);
  }

  function isActive(url) {
    return currentPath === url || (currentPath === 'product.html' && url === 'shop.html');
  }

  function renderNavigation() {
    const mount = document.getElementById('czHeaderMount');
    if (!mount) return;

    const links = navigationLinks.map(item => `
      <a href="${escapeHTML(item.url)}"
         class="cz-universal-nav-link${isActive(item.url) ? ' active' : ''}"
         ${isActive(item.url) ? 'aria-current="page"' : ''}>
        ${escapeHTML(item.label)}
      </a>
    `).join('');

    mount.innerHTML = `
      <header class="cz-universal-header" id="top">
        <div class="cz-universal-header-inner">
          <a href="index.html" class="cz-universal-brand" aria-label="C'zars Cosmetics home">
            <img class="cz-universal-logo" src="assets/images/czars-logo-v4-horizontal.svg" alt="C'zars Cosmetics">
          </a>
          <nav class="cz-universal-nav" id="czUniversalNav" aria-label="Main navigation">
            ${links}
          </nav>
          <div class="cz-universal-header-actions">
            <a href="cart.html" class="cz-universal-bag" id="${currentPath === 'index.html' ? 'openEnquiry' : 'czUniversalBagLink'}"
               aria-label="Open your enquiry bag"
               ${currentPath === 'cart.html' || currentPath === 'checkout.html' ? 'aria-current="page"' : ''}>
              <span class="cz-universal-bag-icon" aria-hidden="true">♧</span>
              <span class="cz-universal-bag-text">Enquiry bag</span>
              <span class="cz-universal-bag-count" id="czUniversalBagCount" aria-label="0 items in enquiry bag">0</span>
            </a>
            <a href="shop.html" class="cz-universal-shop-button">Discover</a>
            <button type="button" class="cz-universal-menu-toggle" id="czUniversalMenuToggle"
                    aria-label="Open navigation menu" aria-expanded="false" aria-controls="czUniversalNav">
              <span></span><span></span><span></span>
            </button>
          </div>
        </div>
      </header>
    `;

    initialiseNavigation();
    updateBagCount();
  }

  function initialiseNavigation() {
    const header = document.getElementById('top');
    const toggle = document.getElementById('czUniversalMenuToggle');
    const nav = document.getElementById('czUniversalNav');
    if (!header || !toggle || !nav) return;

    function closeMenu() {
      nav.classList.remove('is-open');
      toggle.classList.remove('is-active');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Open navigation menu');
      document.body.classList.remove('cz-menu-open');
    }

    toggle.addEventListener('click', () => {
      const open = toggle.getAttribute('aria-expanded') !== 'true';
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
      toggle.classList.toggle('is-active', open);
      nav.classList.toggle('is-open', open);
      document.body.classList.toggle('cz-menu-open', open);
    });

    nav.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape') closeMenu();
    });
    document.addEventListener('click', event => {
      if (nav.classList.contains('is-open') && !header.contains(event.target)) closeMenu();
    });

    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        header.classList.toggle('is-scrolled', window.scrollY > 35);
        ticking = false;
      });
    }, { passive: true });
    header.classList.toggle('is-scrolled', window.scrollY > 35);
  }

  function getBagCount() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (!Array.isArray(saved)) throw new TypeError('Saved enquiry bag is not a list.');
      return saved.reduce((total, item) => {
        const quantity = typeof item === 'string' ? 1 : Number(item && item.quantity);
        return total + (Number.isInteger(quantity) && quantity > 0 ? quantity : 0);
      }, 0);
    } catch (error) {
      console.warn('Saved enquiry bag count could not be loaded.', error);
      return null;
    }
  }

  function updateBagCount() {
    const counter = document.getElementById('czUniversalBagCount');
    if (!counter) return;
    const count = getBagCount();
    counter.textContent = count === null ? '—' : count > 99 ? '99+' : String(count);
    counter.setAttribute(
      'aria-label',
      count === null ? 'Enquiry bag count unavailable' : `${count} items in enquiry bag`
    );
    counter.classList.toggle('has-items', count !== null && count > 0);
  }

  function renderFooter() {
    const mount = document.getElementById('czFooterMount');
    if (!mount) return;

    const groups = footerGroups.map(group => `
      <div class="cz-footer-links-column">
        <h3>${escapeHTML(group.title)}</h3>
        ${group.links.map(item => `<a href="${escapeHTML(item.url)}">${escapeHTML(item.label)}</a>`).join('')}
      </div>
    `).join('');

    mount.innerHTML = `
      <footer class="cz-universal-footer">
        <div class="cz-footer-main">
          <div class="cz-footer-brand-column">
            <a href="index.html" class="cz-footer-brand" aria-label="C'zars Cosmetics home">
              <img class="cz-footer-logo" src="assets/images/czars-logo-v4-horizontal.svg" alt="C'zars Cosmetics">
            </a>
            <p class="cz-footer-description">
              Explore the C'zars Cosmetics collection of everyday skincare and personal-care products.
            </p>
            <a href="https://wa.me/${WHATSAPP_NUMBER}?text=Hello%20C%27zars%20Cosmetics"
               target="_blank" rel="noopener noreferrer" class="cz-footer-whatsapp">Speak to our team →</a>
          </div>
          ${groups}
          <div class="cz-footer-contact-column">
            <h3>Stay Connected</h3>
            <p>Have a question? We would love to hear from you.</p>
            <a href="https://wa.me/${WHATSAPP_NUMBER}" target="_blank" rel="noopener noreferrer">WhatsApp Us</a>
            <a href="mailto:${escapeHTML(EMAIL_ADDRESS)}">${escapeHTML(EMAIL_ADDRESS)}</a>
          </div>
        </div>
        <div class="cz-footer-bottom">
          <p>© ${new Date().getFullYear()} C'zars Cosmetics. All rights reserved.</p>
          <div class="cz-footer-bottom-links">
            <a href="privacy.html">Privacy</a><a href="terms.html">Terms</a>
          </div>
          <a href="#top" class="cz-back-to-top">Back to top ↑</a>
        </div>
      </footer>
    `;
  }

  function initialiseGlobalEvents() {
    window.addEventListener('czars:cart-updated', updateBagCount);
    window.addEventListener('storage', event => {
      if (event.key === STORAGE_KEY) updateBagCount();
    });
    window.addEventListener('pageshow', updateBagCount);
    window.addEventListener('focus', updateBagCount);
  }

  function initialise() {
    renderNavigation();
    renderFooter();
    initialiseGlobalEvents();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initialise);
  } else {
    initialise();
  }

  window.CzarsNavigation = {
    refresh: initialise,
    updateBagCount,
    getBagCount,
    currentPage: currentPath
  };
})();
