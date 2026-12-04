'use strict';

(() => {
  const form = document.getElementById('czCustomerContactForm');
  if (!form) return;

  const whatsappNumber = '447577967600';
  const fields = {
    name: document.getElementById('czContactName'),
    email: document.getElementById('czContactEmail'),
    phone: document.getElementById('czContactPhone'),
    subject: document.getElementById('czContactSubject'),
    order: document.getElementById('czContactOrder'),
    message: document.getElementById('czContactMessage'),
    website: document.getElementById('czContactWebsite'),
    consent: document.getElementById('czContactConsent')
  };
  const status = document.getElementById('czContactFormStatus');
  const characterCount = document.getElementById('czContactCharacterCount');

  if (!status || !characterCount || Object.values(fields).some(field => !field)) {
    throw new Error('The contact form is missing a required field or status element.');
  }

  function showError(fieldName, message) {
    const error = form.querySelector(`[data-error-for="${fieldName}"]`);
    const field = fields[fieldName];
    if (error) error.textContent = message;
    if (field) {
      field.classList.toggle('is-invalid', Boolean(message));
      field.setAttribute('aria-invalid', String(Boolean(message)));
    }
  }

  function clearErrors() {
    form.querySelectorAll('.cz-contact-field-error').forEach(error => {
      error.textContent = '';
    });
    Object.values(fields).forEach(field => {
      if (!field || field === fields.website) return;
      field.classList.remove('is-invalid');
      field.setAttribute('aria-invalid', 'false');
    });
  }

  function showStatus(message, type, linkHref) {
    status.replaceChildren();
    status.className = `cz-contact-form-status is-visible is-${type}`;
    status.appendChild(document.createTextNode(message));

    if (linkHref) {
      const link = document.createElement('a');
      link.href = linkHref;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Open prepared WhatsApp enquiry';
      status.append(document.createElement('br'), link);
    }
  }

  function clearStatus() {
    status.replaceChildren();
    status.className = 'cz-contact-form-status';
  }

  function validateForm() {
    clearErrors();
    const values = {
      name: fields.name.value.trim(),
      email: fields.email.value.trim(),
      phone: fields.phone.value.trim(),
      subject: fields.subject.value,
      order: fields.order.value.trim(),
      message: fields.message.value.trim()
    };
    let valid = true;

    if (values.name.length < 2) {
      showError('name', 'Please enter your full name.');
      valid = false;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
      showError('email', 'Please enter a valid email address.');
      valid = false;
    }

    const phoneDigits = values.phone.replace(/\D/g, '').length;
    if (values.phone && (
      !/^[+()\d\s.-]+$/.test(values.phone) ||
      phoneDigits < 7 ||
      phoneDigits > 15
    )) {
      showError('phone', 'Please enter a valid phone number.');
      valid = false;
    }

    if (!values.subject) {
      showError('subject', 'Please select an enquiry type.');
      valid = false;
    }

    if (values.message.length < 10) {
      showError('message', 'Please provide a little more detail.');
      valid = false;
    }

    if (values.message.length > 3000) {
      showError('message', 'Your message is too long.');
      valid = false;
    }

    if (!fields.consent.checked) {
      showError('consent', 'Please agree before continuing.');
      valid = false;
    }

    return valid ? values : null;
  }

  function buildMessage(values) {
    return [
      "C'ZARS COSMETICS — CUSTOMER ENQUIRY",
      '------------------------------------',
      '',
      `Name: ${values.name}`,
      `Email: ${values.email}`,
      `Phone: ${values.phone || 'Not provided'}`,
      `Enquiry: ${values.subject}`,
      `Order reference: ${values.order || 'Not provided'}`,
      '',
      'MESSAGE:',
      values.message,
      '',
      "Prepared through the C'zars Cosmetics website. Please confirm product details and availability."
    ].join('\n');
  }

  function updateCharacterCount() {
    characterCount.textContent = String(fields.message.value.length);
  }

  fields.message.addEventListener('input', () => {
    updateCharacterCount();
    if (fields.message.classList.contains('is-invalid')) showError('message', '');
  });

  ['name', 'email', 'phone', 'subject', 'order'].forEach(fieldName => {
    const field = fields[fieldName];
    field.addEventListener('input', () => {
      if (field.classList.contains('is-invalid')) showError(fieldName, '');
    });
    field.addEventListener('change', () => {
      if (field.classList.contains('is-invalid')) showError(fieldName, '');
    });
  });

  fields.consent.addEventListener('change', () => showError('consent', ''));

  form.addEventListener('submit', event => {
    event.preventDefault();
    clearStatus();

    if (fields.website.value.trim()) {
      showStatus('Your enquiry could not be processed.', 'error');
      return;
    }

    const values = validateForm();
    if (!values) {
      showStatus('Please check the highlighted fields and try again.', 'error');
      const firstInvalid = form.querySelector('.is-invalid');
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    const message = buildMessage(values);
    const whatsappUrl = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
    const openedWindow = window.open(whatsappUrl, '_blank');
    if (openedWindow) openedWindow.opener = null;

    showStatus(
      openedWindow
        ? 'WhatsApp should open with your enquiry prepared. Review the message and choose Send when ready. If it does not open, use the link below.'
        : 'Your enquiry is ready. Use the link below to open it in WhatsApp and review it before choosing Send.',
      openedWindow ? 'success' : 'error',
      whatsappUrl
    );
  });

  updateCharacterCount();
  window.CzarsContact = {
    validate: validateForm,
    clearErrors,
    updateCharacterCount
  };
})();
