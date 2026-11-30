const SVG_DIR      = "../output/svg/";
const GIF_DIR      = "../output/gif/";
const PDF_DIR      = "../output/pdf/";
const CSV_META_DIR = "../output/csv/metadata/";

// Données par molécule (un fichier par molécule dans chaque dossier)
const CSV_SIGMA_HF_DIR      = "../output/csv/sigma_HF/";       // à adapter à ton arborescence
const CSV_SIGMA_IP_CORR_DIR = "../output/csv/sigma_IP_corr/";  // à adapter

// Datasets complets
const CSV_FULL_DATASET_HF      = "../output/csv/casei_dataset_HF.csv";
const CSV_FULL_DATASET_IP_CORR = "../output/csv/casei_dataset_IP_corr.csv";

// Fichier des IP
const CSV_IP_DFT = "../output/csv/IP_dDFT.csv";

let meta = [];
let df   = [];
let temp = [];
let temp2 = [];          // était implicite (variable globale accidentelle)
let ipMap = {};          // { "methane_ch4": 14.2383, ... }
let currentKey = null;
function setText(id, value) {
  const el = document.getElementById(id);
  if (el) el.textContent = value;
  else console.warn(`#${id} introuvable`);
}

function setAttr(id, attr, value) {
  const el = document.getElementById(id);
  if (el) el.setAttribute(attr, value);
  else console.warn(`#${id} introuvable`);
}


function parseCSV(txt) {
  const lines = txt.trim().split("\n");
  if (lines.length < 2) return [];
  const headers = lines[0].split(";").map(h => h.trim());
  return lines.slice(1).map(line => {
    const vals = line.split(";");
    const obj = {};
    headers.forEach((h, i) => obj[h] = (vals[i] ?? "").trim());
    return obj;
  });
}


Promise.all([
  fetch("../output/csv/liste_all.csv").then(r => {
    if (!r.ok) throw new Error(`liste_all.csv : HTTP ${r.status}`);
    return r.text();
  }),
  fetch("../output/csv/dataset.csv").then(r => {
    if (!r.ok) throw new Error(`dataset.csv : HTTP ${r.status}`);
    return r.text();
  }),
  fetch(CSV_IP_DFT).then(r => {
    if (!r.ok) throw new Error(`IP_dDFT.csv : HTTP ${r.status}`);
    return r.text();
  })
]).then(([metaTxt, dfTxt, ipTxt]) => {
  meta = parseCSV(metaTxt);
  df   = parseCSV(dfTxt);

  parseCSV(ipTxt).forEach(r => {
    ipMap[r["molecule"].toLowerCase()] = parseFloat(r["IP"]);
  });

  console.log(`Chargé ${meta.length} molécules, ${Object.keys(ipMap).length} IP`);
  buildList(meta);
}).catch(e => {
  console.error("Erreur de chargement :", e);
});

function buildList(meta) {
  const ul = document.getElementById("mol-list");
  if (!ul) return;
  ul.innerHTML = "";
  meta.forEach(m => {
    const li = document.createElement("li");
    const name    = m.complete_name    || "";
    const formula = m.formula || "";
    li.textContent = formula
      ? `${name} — ${formula}`
      : (name || m.name_formula || "(sans nom)");

    const key = m.name_formula || name || formula;
    li.dataset.key = key;
    li.onclick = () => selectMolecule(key, li);
    ul.appendChild(li);
  });
}


document.addEventListener("DOMContentLoaded", () => {
  const search = document.getElementById("search");
  if (!search) return;
  search.addEventListener("input", e => {
    const q = e.target.value.toLowerCase();
    document.querySelectorAll("#mol-list li").forEach(li => {
      li.style.display = li.textContent.toLowerCase().includes(q) ? "" : "none";
    });
  });
});
async function selectMolecule(key, li) {
  currentKey = key;
  document.querySelectorAll("#mol-list li").forEach(el => el.classList.remove("active"));
  if (li) li.classList.add("active");

  const cleanKey = key.toLowerCase().trim().replace(/\s+/g, '_');
  const f = encodeURIComponent(cleanKey);

  const m = meta.find(x => x.name_formula === key);
  const molName = m ? `${m.complete_name} ${m.formula}`.trim() : key;
  setText("mol_title", molName);
  setAttr("plot", "src", `${SVG_DIR}${f}.svg`);
  setAttr("struc_gif", "src", `${GIF_DIR}${f}.gif`);

  // --- IP depuis IP_dDFT.csv ---
  const ipVal = ipMap[cleanKey];
  const molIP = (ipVal !== undefined && !isNaN(ipVal))
    ? `${ipVal.toFixed(2)} eV`
    : "n/a";

  // --- Légendes ---
  document.getElementById("plot-caption").innerHTML = `
    Download this plot
    <a href="${SVG_DIR}${f}.svg" download>[svg]</a>
    <a href="${PDF_DIR}${f}.pdf" download>[pdf]</a>`;

  document.getElementById("gif-caption").innerHTML = `
    3D structure of the molecule. Animation made with
    <a target="_blank" href="https://xyzrender.readthedocs.io/en/latest/index.html">xyzrender</a>.
    Download this animation <a href="${GIF_DIR}${f}.gif" download>[gif]</a>`;

  // --- Téléchargements ---
  document.getElementById("DL_bouton").innerHTML = `
    Download the dataset of this molecule:
    <a href="${CSV_SIGMA_IP_CORR_DIR}${f}.csv" download>[IP corrected csv]</a>
    <a href="${CSV_SIGMA_HF_DIR}${f}.csv" download>[HF csv]</a><br>
    Download the full dataset of this website:
    <a href="${CSV_FULL_DATASET_IP_CORR}" download>[IP corrected csv]</a>
    <a href="${CSV_FULL_DATASET_HF}" download>[dataset HF]</a>
`;

  document.getElementById("DL_pyscf").innerHTML = `
    Calculated orbital characteristics of ${molName}. Calculated vertical first Ionization Potential (IP) : <b>${molIP}</b><br>
    This calculation was made using the &Delta;DFT (or  &Delta;SCF) method. See the dedicated paper of this website for more informations. <br>
    The rows with <b>OCC = 0</b> represent virtual orbitals, and aren't taken into account when calculating &sigma;.<br>
    The last row with OCC &ne; 0 represents the HOMO (Highest Occupied Molecular Orbital) whereas the first one with OCC = 0 represents the LUMO (Lowest Unoccupied Molecular Orbital).<br>
    Download this table <a href="${CSV_META_DIR}${f}.csv" download>[csv]</a>`;

  // --- Tableau sigma : fichier IP_corr de la molécule ---
  try {
    const resp = await fetch(`${CSV_SIGMA_IP_CORR_DIR}${f}.csv`);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    temp = parseCSV(await resp.text());
  } catch (e) {
    console.error(`Impossible de charger ${f}.csv (IP_corr) :`, e);
    temp = [];
  }

  let html = "<table><tr><th>T [eV]</th><th>σ [cm²]</th></tr>";
  temp.forEach(r => {
    html += `<tr><td>${r["T"] ?? "—"}</td><td>${r["sigma"] ?? "—"}</td></tr>`;
  });
  html += "</table>";
  const rendu = document.getElementById("rendu");
  if (rendu) rendu.innerHTML = html;

  // --- Tableau orbitales ---
  try {
    const resp = await fetch(`${CSV_META_DIR}${f}.csv`);
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    temp2 = parseCSV(await resp.text());
  } catch (e) {
    console.error(`Impossible de charger ${f}.csv (meta) :`, e);
    temp2 = [];
  }

  let html2 = "<table><tr><th>No Orbit</th><th>OCC</th><th>Orbital energy [eV]</th><th>Kinetic orbital energy [eV]</th></tr>";
  temp2.forEach(r => {
    const occ = parseFloat(r["Occs"]);
    const cls = (occ === 0) ? ' class="virtual"' : '';
    html2 += `<tr${cls}><td>${r["no_orb"] ?? "—"}</td><td>${r["Occs"] ?? "—"}</td><td>${r["B"] ?? "—"}</td><td>${r["Kin_E"] ?? "—"}</td></tr>`;
  });
  html2 += "</table>";
  const rendu2 = document.getElementById("rendu2");
  if (rendu2) rendu2.innerHTML = html2;
}