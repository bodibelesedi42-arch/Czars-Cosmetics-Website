'use strict';

(() => {
  const banner = document.getElementById('cookie-banner');
  const modal = document.getElementById('cookie-modal');
  const acceptButton = document.getElementById('cookie-accept');
  const rejectButton = document.getElementById('cookie-reject');
  const customiseButton = document.getElementById('cookie-customise');
  const saveButton = document.getElementById('cookie-save');
  const closeButton = document.getElementById('cookie-close');
  const settingsTrigger = document.getElementById('cookie-settings-trigger');
  const analyticsCheckbox = document.getElementById('analytics-cookies');
  const marketingCheckbox = document.getElementById('marketing-cookies');
  const bannerStatus = document.getElementById('cookie-banner-status');
  const modalStatus = document.getElementById('cookie-modal-status');
  const storageKey = 'czarsCookieConsent';
  const requiredElements = [
    banner,
    modal,
    acceptButton,
    rejectButton,
    customiseButton,
    saveButton,
    closeButton,
    settingsTrigger,
    analyticsCheckbox,
    marketingCheckbox,
    bannerStatus,
    modalStatus
  ];

  if (requiredElements.some(element => !element)) {
    throw new Error('Cookie preferences are missing a required page element.');
  }

  let lastFocusedElement = null;
  let storageUnavailable = false;

  function getConsent() {
    let saved;
    try {
      saved = window.localStorage.getItem(storageKey);
    } catch (error) {
      storageUnavailable = true;
      console.error('Cookie preferences could not be read from browser storage.', error);
      return null;
    }

    if (!saved) return null;

    let consent;
    try {
      consent = JSON.parse(saved);
    } catch (error) {
      console.warn('Saved cookie preferences could not be parsed and will be requested again.', error);
      return null;
    }

    if (
      !consent ||
      consent.essential !== true ||
      typeof consent.analytics !== 'boolean' ||
      typeof consent.marketing !== 'boolean'
    ) {
      console.warn('Saved cookie preferences are invalid and will be requested again.');
      return null;
    }

    return consent;
  }

  function setStatus(message) {
    bannerStatus.textContent = message;
    modalStatus.textContent = message;
  }

  function closePreferences() {
    modal.hidden = true;
    document.body.classList.remove('cookie-modal-open');
    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
      lastFocusedElement.focus();
    }
  }

  function saveConsent(analytics, marketing) {
    const consent = {
      essential: true,
      analytics,
      marketing,
      savedAt: new Date().toISOString()
    };

    try {
      window.localStorage.setItem(storageKey, JSON.stringify(consent));
    } catch (error) {
      storageUnavailable = true;
      console.error('Cookie preferences could not be saved to browser storage.', error);
      setStatus('We could not save your preferences in this browser. Check your browser storage settings and try again.');
      return false;
    }

    setStatus('');
    banner.hidden = true;
    modal.hidden = true;
    settingsTrigger.hidden = false;
    document.body.classList.remove('cookie-modal-open');
    return true;
  }

  function openPreferences(trigger) {
    lastFocusedElement = trigger || document.activeElement;
    const current = getConsent();
    analyticsCheckbox.checked = current ? current.analytics : false;
    marketingCheckbox.checked = current ? current.marketing : false;
    modal.hidden = false;
    document.body.classList.add('cookie-modal-open');
    closeButton.focus();
  }

  acceptButton.addEventListener('click', () => saveConsent(true, true));
  rejectButton.addEventListener('click', () => saveConsent(false, false));
  customiseButton.addEventListener('click', () => openPreferences(customiseButton));
  settingsTrigger.addEventListener('click', () => openPreferences(settingsTrigger));
  saveButton.addEventListener('click', () => {
    saveConsent(analyticsCheckbox.checked, marketingCheckbox.checked);
  });
  closeButton.addEventListener('click', closePreferences);

  modal.addEventListener('click', event => {
    if (event.target === modal) closePreferences();
  });

  modal.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      closePreferences();
      return;
    }

    if (event.key !== 'Tab') return;

    const focusable = [...modal.querySelectorAll('button, input, a[href]')]
      .filter(element => !element.disabled && element.getClientRects().length > 0);
    if (!focusable.length) {
      event.preventDefault();
      modal.focus();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  const consent = getConsent();
  if (consent) {
    settingsTrigger.hidden = false;
  } else {
    banner.hidden = false;
    if (storageUnavailable) {
      bannerStatus.textContent =
        'Browser storage is unavailable, so your choice may not be remembered on your next visit.';
    }
  }
})();
