function formatMeta(person) {
  const parts = [];
  if (person.birthYear) parts.push(`b. ${person.birthYear}`);
  const parents = [person.fatherName, person.motherName].filter(Boolean).join(', ');
  if (parents) {
    const prefix = person.gender === 'Male' ? 's/o' : person.gender === 'Female' ? 'd/o' : 'c/o';
    parts.push(`${prefix} ${parents}`);
  }
  parts.push(`ID: ${person.id}`);
  return parts.join(' • ');
}

export function createAutocomplete(container, { inputId, placeholder, onSelect }) {
  let items = [];
  let filtered = [];
  let selectedId = '';
  let activeIndex = -1;

  const input = document.createElement('input');
  input.type = 'text';
  input.id = inputId;
  input.className = 'ac-input';
  input.placeholder = placeholder || 'Search name...';
  input.autocomplete = 'off';

  const clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.className = 'ac-clear';
  clearBtn.textContent = '×';
  clearBtn.title = 'Clear selection';
  clearBtn.hidden = true;

  const list = document.createElement('ul');
  list.className = 'ac-list';
  list.hidden = true;

  container.append(input, clearBtn, list);

  function renderList() {
    list.replaceChildren();
    if (filtered.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'ac-item';
      const span = document.createElement('span');
      span.className = 'ac-meta';
      span.textContent = 'No matching people';
      empty.appendChild(span);
      list.appendChild(empty);
      list.hidden = false;
      return;
    }

    filtered.forEach((person, idx) => {
      const li = document.createElement('li');
      li.className = idx === activeIndex ? 'ac-item active' : 'ac-item';

      const nameEl = document.createElement('span');
      nameEl.className = 'ac-name';
      nameEl.textContent = person.name;

      const metaEl = document.createElement('span');
      metaEl.className = 'ac-meta';
      metaEl.textContent = formatMeta(person);

      li.append(nameEl, metaEl);
      li.addEventListener('mousedown', (e) => {
        e.preventDefault();
        choose(person);
      });
      list.appendChild(li);
    });

    list.hidden = false;
  }

  function filterItems(query) {
    const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) {
      filtered = items.slice(0, 40);
    } else {
      filtered = items
        .filter((p) => {
          const hay = `${p.name} ${p.fatherName} ${p.motherName} ${p.birthYear || ''} ${p.id}`.toLowerCase();
          return tokens.every((t) => hay.includes(t));
        })
        .slice(0, 40);
    }
    activeIndex = filtered.length > 0 ? 0 : -1;
  }

  function choose(person) {
    selectedId = person.id;
    input.value = `${person.name}${person.birthYear ? ` (${person.birthYear})` : ''}`;
    clearBtn.hidden = false;
    list.hidden = true;
    if (onSelect) onSelect(person);
  }

  input.addEventListener('focus', () => {
    filterItems(selectedId ? '' : input.value);
    renderList();
  });

  input.addEventListener('input', () => {
    selectedId = '';
    clearBtn.hidden = input.value.length === 0;
    filterItems(input.value);
    renderList();
  });

  input.addEventListener('keydown', (e) => {
    if (list.hidden) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (filtered.length > 0) {
        activeIndex = (activeIndex + 1) % filtered.length;
        renderList();
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (filtered.length > 0) {
        activeIndex = (activeIndex - 1 + filtered.length) % filtered.length;
        renderList();
      }
    } else if (e.key === 'Enter' && activeIndex >= 0 && filtered[activeIndex]) {
      e.preventDefault();
      choose(filtered[activeIndex]);
    } else if (e.key === 'Escape') {
      list.hidden = true;
    }
  });

  input.addEventListener('blur', () => {
    list.hidden = true;
  });

  clearBtn.addEventListener('click', () => {
    selectedId = '';
    input.value = '';
    clearBtn.hidden = true;
    input.focus();
  });

  return {
    setItems(newItems) {
      items = newItems;
      if (selectedId && !items.some((p) => p.id === selectedId)) {
        selectedId = '';
        input.value = '';
        clearBtn.hidden = true;
      }
    },
    setValue(id) {
      const match = items.find((p) => p.id === id);
      if (match) {
        choose(match);
      } else {
        selectedId = '';
        input.value = '';
        clearBtn.hidden = true;
      }
    },
    getValue() {
      return selectedId;
    },
  };
}
