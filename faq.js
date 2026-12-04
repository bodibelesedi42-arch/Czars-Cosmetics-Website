'use strict';

(() => {
  const searchInput = document.getElementById('czFaqSearch');
  if (!searchInput) return;

  const clearButton = document.getElementById('czFaqClear');
  const resetButton = document.getElementById('czFaqReset');
  const emptyState = document.getElementById('czFaqEmpty');
  const questionCount = document.getElementById('czFaqCount');
  const heading = document.getElementById('czFaqHeading');
  const categoryButtons = [...document.querySelectorAll('.cz-faq-category')];
  const groups = [...document.querySelectorAll('.cz-faq-group')];
  const questions = [...document.querySelectorAll('.cz-faq-item')];
  const names = {
    all: 'Frequently asked questions',
    products: 'Products & Skincare',
    orders: 'Enquiries & Pricing',
    delivery: 'Delivery questions',
    support: 'Returns & Customer Support'
  };
  let activeCategory = 'all';

  if (!clearButton || !resetButton || !emptyState || !questionCount || !heading || !questions.length) {
    throw new Error('The FAQ page is missing required search, filter, or question elements.');
  }

  function normalise(value) {
    return String(value || '').toLocaleLowerCase().trim().replace(/\s+/g, ' ');
  }

  function closeAccordion(item) {
    const button = item.querySelector('.cz-faq-question');
    const answer = item.querySelector('.cz-faq-answer');
    if (!button || !answer) return;
    button.setAttribute('aria-expanded', 'false');
    answer.hidden = true;
  }

  function filterFAQs() {
    const searchTerm = normalise(searchInput.value);
    let visibleQuestions = 0;

    questions.forEach(item => {
      const question = item.querySelector('.cz-faq-question');
      const answer = item.querySelector('.cz-faq-answer');
      const text = normalise(`${question ? question.textContent : ''} ${answer ? answer.textContent : ''}`);
      const visible = (activeCategory === 'all' || item.dataset.category === activeCategory) &&
        (!searchTerm || text.includes(searchTerm));

      item.hidden = !visible;
      if (visible) {
        visibleQuestions += 1;
      } else {
        closeAccordion(item);
      }
    });

    groups.forEach(group => {
      group.hidden = !group.querySelector('.cz-faq-item:not([hidden])');
    });

    questionCount.textContent = `${visibleQuestions} ${visibleQuestions === 1 ? 'question' : 'questions'}`;
    emptyState.hidden = visibleQuestions !== 0;
    clearButton.hidden = !searchInput.value;
    heading.textContent = names[activeCategory] || names.all;
  }

  categoryButtons.forEach(button => {
    button.addEventListener('click', () => {
      activeCategory = button.dataset.category || 'all';
      categoryButtons.forEach(categoryButton => {
        const selected = categoryButton === button;
        categoryButton.classList.toggle('active', selected);
        categoryButton.setAttribute('aria-pressed', String(selected));
      });
      filterFAQs();
    });
  });

  searchInput.addEventListener('input', filterFAQs);
  searchInput.addEventListener('keydown', event => {
    if (event.key === 'Escape' && searchInput.value) {
      searchInput.value = '';
      filterFAQs();
    }
  });

  clearButton.addEventListener('click', () => {
    searchInput.value = '';
    filterFAQs();
    searchInput.focus();
  });

  function resetFilters() {
    searchInput.value = '';
    activeCategory = 'all';
    categoryButtons.forEach(button => {
      const selected = button.dataset.category === 'all';
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    questions.forEach(closeAccordion);
    filterFAQs();
  }

  resetButton.addEventListener('click', resetFilters);

  questions.forEach(item => {
    const button = item.querySelector('.cz-faq-question');
    const answer = item.querySelector('.cz-faq-answer');
    if (!button || !answer) return;

    button.addEventListener('click', () => {
      const open = button.getAttribute('aria-expanded') === 'true';
      const group = item.closest('.cz-faq-group');
      if (!open && group) {
        group.querySelectorAll('.cz-faq-item').forEach(otherItem => {
          if (otherItem !== item) closeAccordion(otherItem);
        });
      }
      button.setAttribute('aria-expanded', String(!open));
      answer.hidden = open;
    });
  });

  filterFAQs();
  window.CzarsFAQ = {
    reset: resetFilters,
    filter: filterFAQs
  };
})();
