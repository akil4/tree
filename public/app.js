import { createAutocomplete } from './autocomplete.js';
import { renderFocusedTree } from './tree-view.js';
import { createFamilyStore } from './family-store.js';
import { MAX_UPLOAD_BYTES } from './parser.js';

const store = createFamilyStore();

const datasetBadge = document.getElementById('datasetBadge');
const statusBanner = document.getElementById('statusBanner');
const warningBanner = document.getElementById('warningBanner');
const fileInput = document.getElementById('fileInput');
const dropZone = document.getElementById('dropZone');
const resetBtn = document.getElementById('resetBtn');
const swapBtn = document.getElementById('swapBtn');
const findBtn = document.getElementById('findBtn');
const resultSection = document.getElementById('resultSection');
const relationContext = document.getElementById('relationContext');
const relationLabel = document.getElementById('relationLabel');
const lcaBadge = document.getElementById('lcaBadge');
const relationDescription = document.getElementById('relationDescription');
const treeSvg = document.getElementById('treeSvg');

const personA = createAutocomplete(document.getElementById('personAContainer'), {
  inputId: 'personAInput',
  placeholder: 'Search first person...',
});

const personB = createAutocomplete(document.getElementById('personBContainer'), {
  inputId: 'personBInput',
  placeholder: 'Search second person...',
});

function showStatus(message, type = 'ok') {
  statusBanner.textContent = message;
  statusBanner.className = `status-banner ${type}`;
  statusBanner.hidden = false;
}

function hideStatus() {
  statusBanner.hidden = true;
}

const MAX_DISPLAYED_WARNINGS = 5;

function showWarnings(warnings) {
  warningBanner.replaceChildren();
  if (!warnings || warnings.length === 0) {
    warningBanner.hidden = true;
    return;
  }

  const title = document.createElement('strong');
  title.textContent = `${warnings.length} import ${warnings.length === 1 ? 'warning' : 'warnings'}:`;
  warningBanner.appendChild(title);

  const list = document.createElement('ul');
  list.className = 'warning-list';
  for (const msg of warnings.slice(0, MAX_DISPLAYED_WARNINGS)) {
    const li = document.createElement('li');
    li.textContent = msg;
    list.appendChild(li);
  }
  if (warnings.length > MAX_DISPLAYED_WARNINGS) {
    const li = document.createElement('li');
    li.textContent = `And ${warnings.length - MAX_DISPLAYED_WARNINGS} more.`;
    list.appendChild(li);
  }
  warningBanner.appendChild(list);
  warningBanner.hidden = false;
}

function hideWarnings() {
  warningBanner.hidden = true;
}

function loadPeople(preferDefaults = false) {
  const people = store.getPeople();

  datasetBadge.textContent = `${people.length} people loaded`;
  personA.setItems(people);
  personB.setItems(people);

  if (preferDefaults && people.length >= 2) {
    const hasSeedA = people.some((p) => p.id === 'P12');
    const hasSeedB = people.some((p) => p.id === 'P09');
    personA.setValue(hasSeedA ? 'P12' : people[0].id);
    personB.setValue(hasSeedB ? 'P09' : people[1].id);
    lookupRelationship();
  }
}

function lookupRelationship() {
  const fromId = personA.getValue();
  const toId = personB.getValue();

  if (!fromId || !toId) {
    showStatus('Please select both Person 1 and Person 2 from the dropdowns.', 'error');
    return;
  }

  hideStatus();
  try {
    const data = store.findRelationship(fromId, toId);

    relationContext.textContent = `${data.to.name} relative to ${data.from.name}:`;
    relationLabel.textContent = data.relationshipLabel;
    relationDescription.textContent = data.description;

    if (data.lca && data.from.id !== data.to.id) {
      lcaBadge.textContent = `Common Ancestor: ${data.lca.name}`;
      lcaBadge.hidden = false;
    } else {
      lcaBadge.hidden = true;
    }

    renderFocusedTree(treeSvg, data);
    resultSection.hidden = false;
  } catch (err) {
    showStatus(err.message || 'Could not compute relationship.', 'error');
  }
}

async function handleFileUpload(file) {
  if (!file) return;
  if (file.size > MAX_UPLOAD_BYTES) {
    showStatus('Uploaded file exceeds the 5 MB size limit.', 'error');
    return;
  }

  try {
    const bytes = await file.arrayBuffer();
    const body = store.loadSpreadsheetBytes(bytes);
    resultSection.hidden = true;
    loadPeople(true);
    showStatus(
      `Loaded ${body.count} people and ${body.partnerships} partner links from ${file.name} (session only — resets on refresh).`,
      'ok'
    );
    showWarnings(body.warnings);
  } catch (err) {
    hideWarnings();
    showStatus(err.message || 'Upload failed.', 'error');
  }
}

fileInput.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  handleFileUpload(file);
  fileInput.value = '';
});

dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('drag-over');
});

dropZone.addEventListener('dragleave', () => {
  dropZone.classList.remove('drag-over');
});

dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('drag-over');
  const file = e.dataTransfer?.files?.[0];
  handleFileUpload(file);
});

resetBtn.addEventListener('click', () => {
  store.resetSample();
  resultSection.hidden = true;
  loadPeople(true);
  hideWarnings();
  showStatus('Restored the 13-person test family dataset.', 'ok');
});

swapBtn.addEventListener('click', () => {
  const a = personA.getValue();
  const b = personB.getValue();
  personA.setValue(b);
  personB.setValue(a);
  if (a && b) lookupRelationship();
});

findBtn.addEventListener('click', lookupRelationship);

loadPeople(true);
