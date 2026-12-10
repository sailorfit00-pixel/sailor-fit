// =============================================================
//  Diario "Oggi" — inserisci cosa mangi, l'app ti dice cosa ti manca
//  Ogni data ha: tipo di giornata (allenamento) + pasti mangiati.
//  I suggerimenti (ricette e alimenti) partono da quello che resta.
// =============================================================

let dataDiario = oggiISO(); // giorno visualizzato
// «oggi» può cambiare con l'app aperta (mezzanotte, o le 4 per chi cena tardi; o un orario dopo le 22 appena salvato):
// se stavi guardando oggi, la vista segue il giorno nuovo (prima restava sul giorno di prima e i comandi lo chiamavano «domani»)
let _oggiVisto = dataDiario;
function allineaOggi() {
  const o = oggiISO(); if (o === _oggiVisto) return false;
  const seguiva = dataDiario === _oggiVisto; _oggiVisto = o;
  if (seguiva) { dataDiario = o; return true; }
  return false;
}
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && allineaOggi() && typeof renderOggi === "function") renderOggi(); });
// Riaprendo l'app (rimasta in sottofondo almeno 1 minuto) si torna sempre su Oggi, al giorno di oggi: prima restava sul giorno
// che stavi guardando (es. domani, mentre segnavi i pasti di domani). Un salto veloce in un'altra app (meno di 1 minuto) non cambia nulla.
// Non si tocca niente se c'è qualcosa da salvare (pasto con modifiche, profilo cambiato) o se sei nel questionario.
const RITORNO_OGGI_MS = 60 * 1000;
let _nascostaAlle = 0;
function tornaAOggiRiaprendo() {
  const m = document.getElementById("modal");
  if (m && !m.hidden) {
    if (document.body.classList.contains("qz-aperto") || document.body.classList.contains("qz-primo") || m.classList.contains("modal-qz")) return;
    if (typeof profiloModificato === "function" && profiloModificato()) return;
    // ricettario (elenco, scheda di una ricetta, passo «Quante porzioni?», ricetta che stai scrivendo): è da consultazione mentre cucini,
    // se il telefono si blocca riaprendo la ritrovi lì
    if (document.querySelector("#modal-content #lista-ricette, #modal-content [data-agg-passo], #modal-content [data-agg-passo-torna], #modal-content .r-ing, #modal-content .wiz-fondo")) return;
    const c = typeof liberoCtx !== "undefined" ? liberoCtx : null;
    if (c && c.vivo && document.querySelector("#modal-content .lib-corpo, #modal-content [data-pasto-salva]")) {
      const nuovi = (c.items || []).some(x => x.nuovo) || (c.piattiNuovi || []).length;
      if (nuovi || (typeof pastoDaSalvare === "function" && pastoDaSalvare(c)) || document.querySelector("#modal-content [data-pasto-salva]")) return;
    }
    if (typeof closeModal === "function") closeModal();
    if (!m.hidden) return;   // il pannello ha chiesto qualcosa: resta lì
  }
  if (vistaHome === "oggi" && dataDiario === oggiISO() && !(typeof giornoSelSett !== "undefined" && giornoSelSett)) return;   // già su oggi: la pagina resta dov'era
  vaiA("oggi");
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") { _nascostaAlle = Date.now(); return; }
  const via = _nascostaAlle ? Date.now() - _nascostaAlle : 0; _nascostaAlle = 0;
  if (via >= RITORNO_OGGI_MS) { try { tornaAOggiRiaprendo(); } catch (e) {} }
});

// Ordine "nel tempo" dei pasti e quota indicativa di ciascuno sulla giornata
// "spuntino" è quello del pomeriggio (pre-workout): così i pasti già salvati restano al loro posto
// "sera": il sesto pasto, dopo cena, solo per chi lo sceglie nel questionario (con il nome che gli dà: «spuntino serale», «tisana e biscotti»…)
const ORDINE_TEMPO = ["colazione", "mattina", "pranzo", "spuntino", "cena", "sera"];
const ORDINE_BASE = ORDINE_TEMPO.filter(p => p !== "sera");   // i cinque pasti di sempre (chi non ha scelto niente)
const QUOTA_PASTO = { colazione: 0.22, mattina: 0.08, pranzo: 0.30, spuntino: 0.12, cena: 0.28, sera: 0.07 };
const ICONA_PASTO = { colazione: "☕", mattina: "🍎", pranzo: "🍽️", spuntino: "🍌", cena: "🌙", sera: "🌛" };
const NOME_PASTO = { colazione: "colazione", mattina: "spuntino", pranzo: "pranzo", spuntino: "merenda", cena: "cena", sera: "spuntino serale" };
const nomeSera = () => { const n = typeof leggiProfilo === "function" && String(leggiProfilo().nomeSera || "").trim(); return n ? n.charAt(0).toLowerCase() + n.slice(1) : NOME_PASTO.sera; };
// gli spuntini (mattina, pomeriggio, dopo cena): ricette e quantità da spuntino
const eSpuntino = (p) => p === "mattina" || p === "spuntino" || p === "sera";
// dopo cena qualcosa di leggero e dolce (yogurt, frutta, una tisana con biscotti): niente uova, legumi, salumi, pesce o snack salati
const NON_SERA = /uov|albume|tonno|bresaola|prosciutto|tacchino|pollo|salmone|sgombro|ceci|lenticch|fagiol|edamame|hummus|crackers|taralli|chips|feta|formaggio|pomodor|carot|cetriol|olive|caff|proteine vegetali|proteine in polvere|maltodestrine|gel energetico/i;
const adattoSera = (nomi) => !NON_SERA.test([].concat(nomi).join("|"));
const pastoRicetta = (p) => p === "mattina" || p === "sera" ? "spuntino" : p;   // le ricette della mattina e del dopo cena sono gli spuntini
// I nomi dei pasti sono sempre gli stessi (04/12: niente più «pre-workout» come nome): spuntino la mattina, merenda il pomeriggio.
// Le regole per prima e dopo l'allenamento valgono lo stesso (preWorkout/postWorkout), qualunque sia il nome.
const nomePasto = (p, data) => p === "sera" ? nomeSera() : (NOME_PASTO[p] || p);   // «merenda»: non si confonde con lo spuntino della mattina
const NomePasto = (p, data) => { const n = nomePasto(p, data); return n.charAt(0).toUpperCase() + n.slice(1); };
// giorno con sport: lo spuntino del pomeriggio è il pre-workout
const conSport = (data) => funzioneAttiva("allenamenti") && sportDelTipo(giornoDiario(data).tipo).some(id => id !== "camminata");   // allenamenti spenti: mai pre-workout né post-workout   // una semplice camminata non cambia i pasti (niente pre-workout)
// a che ora ti alleni: quello scelto per quel giorno, altrimenti il tuo orario abituale (Profilo);
// senza orario abituale (i profili di prima): di sera tranne il sabato mattina
const orarioAllen = (data) => {
  const g = giornoDiario(data).orario; if (g) return g;   // scelto per quel giorno in Oggi
  const pf = typeof leggiProfilo === "function" ? leggiProfilo() : {};
  if (typeof pf.allenOra === "number") return pf.allenOra < 14 ? "mattina" : "sera";   // il tuo orario abituale: prima delle 14 conta come mattina
  return pf.allenOrario || (indiceSettimana(data) === 5 ? "mattina" : "sera");
};

// -------- I tuoi orari dei pasti (Profilo) --------
// ore decimali (13.5 = 13:30); senza orari salvati valgono questi, quelli di sempre
const ORARI_DEFAULT = { colazione: 8, mattina: 11, pranzo: 13.5, spuntino: 16, cena: 20.5, sera: 22.5 };
function orariPasti() {
  const o = (typeof leggiProfilo === "function" && leggiProfilo().orari) || {};
  const out = {}; ORDINE_TEMPO.forEach(p => { out[p] = typeof o[p] === "number" ? o[p] : ORARI_DEFAULT[p]; });
  return out;
}
// un pasto è «passato» un'ora e mezza dopo il suo orario (il pranzo due), ma al più tardi quando inizia il pasto dopo
function sogliePasti() {
  const o = orariPasti();
  return ORDINE_TEMPO.map((p, i) => { const dopo = ORDINE_TEMPO[i + 1]; const s = o[p] + (p === "pranzo" ? 2 : 1.5); return dopo ? Math.min(s, o[dopo]) : s; });
}
const fmtOra = (h) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;
const oraDa = (s) => { const m = String(s || "").match(/^(\d{1,2}):(\d{2})/); return m ? +m[1] + +m[2] / 60 : null; };
// il pre-workout con il tuo orario abituale: lo spuntino che mangi per ultimo prima di allenarti,
// se tra lui e l'allenamento non c'è un pasto principale (alle 15 con lo spuntino alle 14 → lo spuntino; alle 7:30 con lo spuntino alle 11 → nessuno)
// La colazione è il pre-workout se ti alleni entro un'ora e mezza da quando la fai (colazione alle 6:30, allenamento alle 7): leggera e digeribile
const PRE_COLAZIONE_ORE = 1.5;
function spuntinoPreDa(pasti, orari, h) {
  const prima = pasti.filter(p => orari[p] < h).sort((a, b) => orari[a] - orari[b]);
  const ultimo = prima[prima.length - 1];
  if (ultimo === "colazione" && h - orari.colazione <= PRE_COLAZIONE_ORE) return "colazione";
  return ultimo === "mattina" || ultimo === "spuntino" ? ultimo : null;
}
// Gli allenamenti di un giorno, con l'ora di ciascuno: quella scelta in Oggi per quel giorno, altrimenti l'ora abituale dello sport (Profilo),
// altrimenti l'orario abituale di prima (uno per tutti). Due sport a meno di un'ora e mezza l'uno dall'altro sono un allenamento solo.
// La camminata non conta (non cambia i pasti). Senza nessun orario: null (vale la regola di sempre, mattina/sera).
const STESSO_ALLEN_ORE = 1.5;
function sessioniAllen(data) {
  if (!conSport(data)) return [];
  const g = giornoDiario(data), pf = typeof leggiProfilo === "function" ? leggiProfilo() : {};
  const ids = sportDelTipo(g.tipo).filter(id => id !== "camminata");
  const ore = ids.map(id => { const sp = (pf.sport || []).find(x => x.id === id) || {}, h = g.ore && typeof g.ore[id] === "number" ? g.ore[id] : g.orario ? null : typeof sp.ora === "number" ? sp.ora : typeof pf.allenOra === "number" ? pf.allenOra : null; return { id, h }; });   // (g.orario: mattina/sera scelto in Oggi con le versioni di prima)
  if (ore.every(x => x.h === null)) return null;
  const dflt = ore.find(x => x.h !== null).h;
  const lista = ore.map(x => x.h === null ? { id: x.id, h: dflt } : x).sort((a, b) => a.h - b.h), out = [];
  lista.forEach(x => { const u = out[out.length - 1]; if (u && x.h - u.fine <= STESSO_ALLEN_ORE) { u.ids.push(x.id); u.fine = x.h; } else out.push({ ids: [x.id], h: x.h, fine: x.h }); });
  return out;
}
// i pasti prima degli allenamenti di quel giorno (uno per allenamento: "colazione", "mattina", "spuntino"), e quelli dopo
function pastiPre(data) {
  if (!conSport(data)) return [];
  const s = sessioniAllen(data);
  if (s === null) return [orarioAllen(data) === "sera" ? "spuntino" : "mattina"];   // senza orari: la regola di sempre
  const m = momentiGiorno(data), o = orariPasti();
  return [...new Set(s.map(x => spuntinoPreDa(m, o, x.h) || spuntinoDurante(m, o, x.h)).filter(Boolean))];
}
function pastiPost(data) {
  if (!conSport(data)) return [];
  const s = sessioniAllen(data);
  if (s === null) return [orarioAllen(data) === "sera" ? "cena" : "pranzo"];
  const m = momentiGiorno(data), o = orariPasti(), pre = pastiPre(data);
  return [...new Set(s.map(x => m.find(p => o[p] >= x.h && !(p === spuntinoDurante(m, o, x.h) && pre.includes(p)))).filter(p => p && !pre.includes(p)))];   // un pasto che è già il «prima» dell'allenamento dopo resta leggero
}
// «Consigli sugli orari dell'allenamento» (funzione facoltativa, Profilo → Funzionalità dell'app): i nomi dei pasti restano sempre
// quelli (spuntino, merenda) e ogni pasto vicino all'allenamento ha sotto il suo consiglio, in base a quante ore mancano.
// Uno spuntino che cade all'inizio dell'allenamento (dall'ora d'inizio a mezz'ora dopo) è quello di prima: il consiglio dice «Alle …».
// (Più tardi no: con l'allenamento alle 15 la merenda delle 16 arriva a fine allenamento ed è il recupero.)
// Ma se anticiparlo lo porta a meno di un'ora e mezza da un pasto (pranzo 13:30, equitazione 15:30, merenda 16 → sarebbe alle 14:30):
// il pasto fa già da «prima» e lo spuntino si mangia dopo l'allenamento, come recupero («💪 Dopo l'allenamento»).
// Servono gli orari degli allenamenti (in Oggi o abituali nel Profilo): senza nessun orario niente consigli.
function consigliOrari() { return typeof funzioneAttiva === "function" && funzioneAttiva("orariAllen"); }
const ANTICIPO_SPUNTINO_ORE = 1;   // lo spuntino che cade all'inizio dell'allenamento: da mangiare un'ora prima di cominciare
const DURANTE_ORE = 0.5;           // fin quando, dopo l'inizio, uno spuntino «cade durante» l'allenamento
const DISTANZA_PASTO_ORE = 1.5;    // lo spuntino anticipato deve stare almeno a questa distanza dal pasto prima
// (vale per tutti, anche senza la funzione: è il calcolo dei pasti; i consigli scritti sotto i pasti invece solo con la funzione accesa)
const spuntinoInizio = (pasti, orari, h) => pasti.find(p => (p === "mattina" || p === "spuntino") && orari[p] >= h && orari[p] <= h + DURANTE_ORE) || null;
function spuntinoDurante(pasti, orari, h) {   // lo spuntino all'inizio dell'allenamento che si può anticipare (diventa il «prima»)
  const sp = spuntinoInizio(pasti, orari, h); if (!sp) return null;
  const pasto = pasti.filter(p => !eSpuntino(p) && orari[p] < h).sort((a, b) => orari[b] - orari[a])[0];   // l'ultimo pasto (colazione, pranzo, cena) prima dell'allenamento
  return !pasto || h - ANTICIPO_SPUNTINO_ORE - orari[pasto] >= DISTANZA_PASTO_ORE ? sp : null;
}
// lo spuntino di recupero dopo l'allenamento: mezz'ora dopo la fine (inizio + durata dello sport, dal Profilo o scelta quel giorno),
// arrotondato alla mezz'ora, ma almeno 2 ore prima del pasto principale dopo (la cena). Se non ci sta: null («Appena finisci»).
const RECUPERO_DOPO_ORE = 0.5, PRIMA_DELLA_CENA_ORE = 2, MIN_PER_KM = 6;
function fineAllenamento(data, sess) {
  const pf = typeof leggiProfilo === "function" ? leggiProfilo() : {}, dur = typeof durateDelTipo === "function" ? durateDelTipo(giornoDiario(data).tipo) : {};
  const minuti = Math.max(...sess.ids.map(id => { const sp = (pf.sport || []).find(x => x.id === id) || {};
    const v = typeof durataSport === "function" ? durataSport(sp, dur[id]) : (sp.min || 60); return sp.perKm ? v * MIN_PER_KM : v; }));
  return sess.fine + minuti / 60;
}
function oraSpuntinoDopo(data, sess, m, o) {
  const fine = fineAllenamento(data, sess), h = Math.ceil((fine + RECUPERO_DOPO_ORE) * 2 - 0.001) / 2;
  const cena = m.filter(p => !eSpuntino(p) && o[p] > sess.h).sort((a, b) => o[a] - o[b])[0];
  return cena && h > o[cena] - PRIMA_DELLA_CENA_ORE ? null : h;
}
const oraBreve = (h) => h % 1 ? fmtOra(h) : String(h);   // «alle 16», «alle 16:30»
const PASTI_FEMMINILI = ["colazione", "spuntino", "cena"];   // la colazione, la merenda, la cena (lo spuntino della mattina e il pranzo: maschili)
// il consiglio sotto un pasto: { tipo: "pre" | "post", testo } oppure null. Frasi corte: devono stare in una riga anche su un telefono piccolo
function consiglioOrario(data, p) {
  if (!consigliOrari() || !conSport(data)) return null;
  const s = sessioniAllen(data); if (!s || !s.length) return null;
  const m = momentiGiorno(data), o = orariPasti(), t = o[p], pre = pastiPre(data);
  const agg = (ms, fs) => PASTI_FEMMINILI.includes(p) ? fs : ms;
  const dur = s.find(x => spuntinoDurante(m, o, x.h) === p && pre.includes(p));
  if (dur) return { tipo: "pre", testo: `⚡ Alle ${oraBreve(Math.max(0, dur.h - ANTICIPO_SPUNTINO_ORE))} · pochi grassi` };
  const dopo = s.find(x => x.h > t), ore = dopo ? dopo.h - t : 99;
  const durante = s.find(x => spuntinoInizio(m, o, x.h) === p);
  if (postWorkout(data, p) && durante) {   // cadeva durante, troppo vicino al pasto prima per anticiparlo: si mangia dopo, a un'ora precisa
    const h = oraSpuntinoDopo(data, durante, m, o);
    return { tipo: "post", testo: h === null ? "💪 Appena finisci" : `💪 Alle ${oraBreve(h)} · recupero` };
  }
  if (postWorkout(data, p)) return { tipo: "post", testo: ore <= 3 ? "💪 Recupero leggero" : "💪 Proteine e carboidrati" };
  if (pre.includes(p)) return { tipo: "pre", testo: p === "colazione" ? "⚡ Leggera e digeribile" : "⚡ Pochi grassi" };
  if (ore <= 3 && !eSpuntino(p)) return { tipo: "pre", testo: `⚡ ${agg("Leggero", "Leggera")}: dopo ti alleni` };
  return null;
}
// «prima» in giallo, «dopo» nel colore dell'app; con l'app gialla o pesca il «prima» è azzurro (due gialli non si distinguono)
const consiglioOrarioHTML = (data, p) => { const c = consiglioOrario(data, p); if (!c) return "";
  const alt = c.tipo === "pre" && ["giallo", "pesca"].includes((typeof leggiProfilo === "function" && leggiProfilo().colore) || "");
  return `<span class="pr-consiglio ${c.tipo}${alt ? " alt" : ""}">${esc(c.testo)}</span>`; };
// compatibilità: il primo pre-workout del giorno
const slotPre = (data) => pastiPre(data)[0] || null;
const preSera = (data) => pastiPre(data).includes("spuntino");      // il pre-workout è lo spuntino del pomeriggio
const preMattina = (data) => pastiPre(data).includes("mattina");    // il pre-workout è lo spuntino della mattina
const preColazione = (data) => pastiPre(data).includes("colazione");   // ti alleni subito dopo colazione
// il pasto prima dell'allenamento (più carboidrati, pochi grassi, ricette pre-workout)
const preWorkout = (data, pasto) => (pasto === "spuntino" && preSera(data)) || (pasto === "mattina" && preMattina(data)) || (pasto === "colazione" && preColazione(data));
// il pasto subito dopo l'allenamento: il primo dei tuoi pasti che viene dopo; senza orari la regola di sempre (cena la sera, pranzo la mattina)
const pastoPost = (data) => pastiPost(data)[0] || null;
const postWorkout = (data, pasto) => pastiPost(data).includes(pasto);
// i pasti di un giorno: nei giorni di riposo il pre-workout non c'è
// (resta solo se quel giorno c'è già qualcosa salvato lì, es. i vecchi spuntini del pomeriggio)
function momentiTutti(data) {
  // i pasti che fai (questionario/Profilo); senza scelta tutti e cinque. Un pasto che quel giorno ha già qualcosa resta comunque
  const scelti = typeof leggiProfilo === "function" && leggiProfilo().pasti;
  if (!Array.isArray(scelti) || !scelti.length) return ORDINE_BASE;   // lo spuntino del pomeriggio c'è sempre, anche nei giorni di riposo (se lo salti resta tratteggiato)
  const conCibo = new Set(((leggiDiarioSolaLettura()[data] || {}).pasti || []).map(p => p.pasto));
  return ORDINE_TEMPO.filter(p => scelti.includes(p) || conCibo.has(p));
}
const momentiGiorno = momentiTutti;

// -------- Dati --------
function leggiDiario() { try { return JSON.parse(localStorage.getItem("mp_diario")) || {}; } catch (e) { return {}; } }
// lettura veloce SOLA LETTURA (si rilegge solo se il diario è cambiato): per chi deve solo guardare, mai modificare l'oggetto che torna
let _rawLS = null, _objLS = {};
function leggiDiarioSolaLettura() { try { const raw = localStorage.getItem("mp_diario") || ""; if (raw !== _rawLS) { _objLS = raw ? (JSON.parse(raw) || {}) : {}; _rawLS = raw; } return _objLS; } catch (e) { return {}; } }
function salvaDiario(d) { localStorage.setItem("mp_diario", JSON.stringify(d)); }
// copia del solo giorno richiesto (si può modificare e poi salvare con scriviGiorno): il diario intero si rilegge solo se è cambiato,
// non a ogni chiamata (con mesi di diario rileggerlo ogni volta rallentava l'apertura)
function giornoDiario(data) {
  const g0 = leggiDiarioSolaLettura()[data];
  const d = g0 ? JSON.parse(JSON.stringify(g0)) : {};
  return { tipo: d.tipo || tipoDefault(data), pasti: d.pasti || [], ...(d.orario ? { orario: d.orario } : {}), ...(d.ore && typeof d.ore === "object" ? { ore: d.ore } : {}), ...(Array.isArray(d.mangiati) && d.mangiati.length ? { mangiati: d.mangiati } : {}) };
}
function scriviGiorno(data, g) { const ora = Date.now(); (g.pasti || []).forEach(p => { if (!p.ts) p.ts = ora; });   // quando è stato aggiunto: serve a mostrare per primo l'ultimo arrivato
  const d = leggiDiario(); d[data] = g; salvaDiario(d); }
// Lunedì = 0 … Domenica = 6 (come la settimana del piano)
const indiceSettimana = (data) => (new Date(data + "T12:00").getDay() + 6) % 7;
function tipoDefault(data) { return leggiTipi()[indiceSettimana(data)] || "riposo"; }
// obiettivo del giorno: quello del tipo di giornata, o quello del budget settimanale se attivo (settimana.js)
const targetData = (data) => typeof targetEffettivo === "function" ? targetEffettivo(data) : TIPI_GIORNATA[giornoDiario(data).tipo].target;
function totaliData(data) { return sommaMacro(giornoDiario(data).pasti); }
const esclusoIdx = (escl, k) => escl instanceof Set ? escl.has(k) : k === escl;   // un indice oppure un insieme di indici (tutti i piatti di un momento)
function mancaData(data, escludiIdx = null) {
  const T = targetData(data);
  const pasti = giornoDiario(data).pasti.filter((_, k) => !esclusoIdx(escludiIdx, k));
  const t = sommaMacro(pasti);
  const r = {};
  MACRO_K.forEach(k => { r[k] = Math.round(T[k] - t[k]); });
  return r;
}

// Quota di un pasto sul totale del giorno (i pasti di quel giorno fanno sempre il 100%)
function quotaPasto(data, pasto) {
  const m = momentiGiorno(data);
  if (!m.includes(pasto)) return 0;
  // con l'allenamento di mattina il pre-workout è lo spuntino della mattina: prende la quota del pre-workout, la merenda quella piccola
  return (quotaBase(data, pasto) || 0) / m.reduce((s, p) => s + quotaBase(data, p), 0);
}
function quotaBase(data, p) {
  const scambia = (p === "mattina" || p === "spuntino") && typeof preMattina === "function" && preMattina(data) && !preSera(data);   // (con due allenamenti, mattina e pomeriggio, sono pre-workout tutti e due)
  const q = scambia ? QUOTA_PASTO[p === "mattina" ? "spuntino" : "mattina"] : QUOTA_PASTO[p];
  // colazione subito prima dell'allenamento: più leggera, e quello che toglie va al pasto dopo (che deve farti recuperare)
  if (q && (p === "colazione" || p === "mattina" || p === "pranzo") && typeof preColazione === "function" && preColazione(data)) {
    if (p === "colazione") return q - SPOSTA_PRE_COLAZIONE;
    const post = pastoPost(data);
    if (post === "mattina") { if (p === "mattina" || (p === "pranzo" && momentiGiorno(data).includes("pranzo"))) return q + SPOSTA_PRE_COLAZIONE / 2; }   // dopo c'è uno spuntino: metà a lui, metà al pranzo (uno spuntino da 500 kcal non è uno spuntino)
    else if (p === post) return q + SPOSTA_PRE_COLAZIONE;
  }
  return q;
}
const SPOSTA_PRE_COLAZIONE = 0.08;
// Il pre-workout prende più carboidrati e pochi grassi: si digerisce meglio prima di allenarsi.
// Grassi: al massimo il 25% delle kcal del pasto (in una giornata normale sono ~30%). Le linee guida (ACSM/AND/DC 2016) chiedono
// un pasto «relativamente povero di grassi e fibre» senza dare grammi: il 25% è «meno del solito» in modo misurabile.
// G ≤ 25% di (4P + 4C + 9G)  ⇔  G ≤ (4P + 4C) / 27. Quello che il pre-workout non prende passa agli altri pasti.
const PESO_MACRO_PRE = { carboidrati: 1.3 };
const QUOTA_KCAL_GRASSI_PRE = 0.25;
// un alimento che da solo ha più del 25% delle kcal dai grassi (bevanda e yogurt di soia, frutta secca, olio…): nel pre-workout non si aggiunge né si fa crescere
const grassoPerPre = (nome) => { const a = (window.ALIMENTI || {})[nome]; return !!a && a[3] * 9 > a[0] * QUOTA_KCAL_GRASSI_PRE; };
const grassiMaxPre = (proteine, carboidrati) => (4 * proteine + 4 * carboidrati) * QUOTA_KCAL_GRASSI_PRE / (9 * (1 - QUOTA_KCAL_GRASSI_PRE));
// peso dei grassi del pre-workout nella ripartizione: quanto serve perché la sua parte «da manuale» stia nel 25%
function pesoGrassiPre(data, pasto) {
  const T = targetData(data), tutti = momentiGiorno(data);
  const q = Object.fromEntries(tutti.concat(pasto).map(p => [p, quotaBase(data, p) || 0]));
  const parte = (k) => { const w = (p) => q[p] * (k === "grassi" ? 1 : pesoMacro(data, p, k)); return (T[k] || 0) * w(pasto) / (tutti.reduce((s, p) => s + w(p), 0) || 1); };
  const G = parte("grassi");
  return G > 0 ? Math.min(1, grassiMaxPre(parte("proteine"), parte("carboidrati")) / G) : 1;
}
const pesoMacro = (data, pasto, k) => {
  if (!preWorkout(data, pasto)) return 1;
  if (k === "grassi") return pesoGrassiPre(data, pasto);
  return PESO_MACRO_PRE[k] || 1;
};
// Quanto spetta a «pasto» di ciò che manca (manca), insieme ai pasti che restano (restanti).
// Ogni pasto ha la sua parte normale della giornata. Se prima hai mangiato meno del previsto, l'avanzo va soprattutto alla cena
// (la sera è quando la fame si sente di più): così il pranzo non si «mangia» i carboidrati della cena.
// Se invece prima hai mangiato di più, si toglie a tutti in proporzione, come prima.
let PESO_AVANZO_CENA = 3;
function ripartisciMancante(data, pasto, restanti, manca) {
  const tutti = momentiGiorno(data), gruppo = [pasto, ...restanti], T = targetData(data), r = {};
  MACRO_K.forEach(k => {
    const pesi = new Map(), w = (p) => { if (!pesi.has(p)) pesi.set(p, (quotaBase(data, p) || (p === pasto ? 0.2 : 0)) * pesoMacro(data, p, k)); return pesi.get(p); };   // calcolati una volta sola (il peso dei grassi del pre-workout costa)
    const sommaTutti = tutti.reduce((s, p) => s + w(p), 0) || 1, sommaGruppo = gruppo.reduce((s, p) => s + w(p), 0) || 1;
    const normale = (p) => (T[k] || 0) * w(p) / sommaTutti;   // la parte del pasto in una giornata «da manuale»
    const avanzo = manca[k] - gruppo.reduce((s, p) => s + normale(p), 0);
    if (avanzo <= 0 || _compilaGiorni > 0 || !restanti.includes("cena") && pasto !== "cena") { r[k] = Math.max(0, Math.round(manca[k] * w(pasto) / sommaGruppo)); return; }
    const wa = (p) => w(p) * (p === "cena" ? PESO_AVANZO_CENA : 1), sommaA = gruppo.reduce((s, p) => s + wa(p), 0) || 1;
    r[k] = Math.max(0, Math.round(normale(pasto) + avanzo * wa(pasto) / sommaA));
  });
  return r;
}
// Carboidrati che restano alla cena se in questo pasto ne aggiungi «piu» (per l'avviso nei consigli furbi); null se la cena non c'è o è già fatta
function carboCenaDopo(data, pasto, escludiIdx, piu) {
  if (pasto === "cena" || !momentiGiorno(data).includes("cena")) return null;
  const g = giornoDiario(data), fatti = new Set(g.pasti.filter((_, k) => !esclusoIdx(escludiIdx, k)).map(p => p.pasto));
  if (fatti.has("cena")) return null;
  const saltato = (p) => data === oggiISO() && pastoPassato(data, p);
  const manca = mancaData(data, escludiIdx), dopo = {};
  MACRO_K.forEach(k => { dopo[k] = (manca[k] || 0) - ((piu && piu[k]) || 0); });
  const restanti = momentiGiorno(data).filter(p => p !== pasto && p !== "cena" && !fatti.has(p) && !saltato(p));
  return ripartisciMancante(data, "cena", restanti, dopo).carboidrati;
}
const TETTO_PASTI_SALTATI = 1.3;
// Obiettivo di un pasto = quota di ciò che manca, divisa tra i pasti non ancora mangiati
function targetPastoDiario(data, pasto, escludiIdx = null) {
  const g = giornoDiario(data);
  const manca = mancaData(data, escludiIdx);
  const fatti = new Set(g.pasti.filter((_, k) => !esclusoIdx(escludiIdx, k)).map(p => p.pasto));
  // un pasto di oggi già passato e vuoto è saltato: la sua quota va ai pasti che restano (non "ruba" calorie)
  const saltato = (p) => data === oggiISO() && pastoPassato(data, p);
  const restanti = momentiGiorno(data).filter(p => p !== pasto && !fatti.has(p) && !saltato(p));
  const r = ripartisciMancante(data, pasto, restanti, manca);
  // …ma senza esagerare: con la colazione e lo spuntino saltati il pranzo diventava di 1500 kcal. Ogni pasto prende al massimo il 30% in più
  // della sua parte normale (come se i pasti saltati ci fossero ancora); quello che avanza resta da completare (consigli, idee), non finisce tutto in un piatto
  const saltati = momentiGiorno(data).filter(p => p !== pasto && !fatti.has(p) && saltato(p));
  if (saltati.length && !saltato(pasto)) {
    const normale = ripartisciMancante(data, pasto, restanti.concat(saltati), manca);
    MACRO_K.forEach(k => { r[k] = Math.min(r[k], Math.round((normale[k] || 0) * TETTO_PASTI_SALTATI)); });
  }
  // le kcal seguono i macro del pasto (per il pre-workout cambiano un po')
  if (preWorkout(data, pasto)) r.grassi = Math.min(r.grassi, Math.round(grassiMaxPre(r.proteine, r.carboidrati)));   // il 25% vale anche sull'obiettivo finale (con ciò che resta della giornata)
  if (preWorkout(data, pasto)) r.kcal = Math.min(Math.round(r.proteine * 4 + r.carboidrati * 4 + r.grassi * 9), Math.max(0, manca.kcal));   // mai più di ciò che resta davvero nella giornata
  return r;
}

// Obiettivo di quello che resta da aggiungere a un pasto: la sua quota intera meno ciò che c'è già dentro (es. colazione 352 kcal con un cappuccino da 35 → ne restano ~317).
// A pasto vuoto è la quota normale. Serve per dare porzioni e idee giuste quando AGGIUNGI qualcosa a un pasto già scritto.
function targetResiduoPasto(data, pasto) {
  const g = giornoDiario(data), idx = new Set(g.pasti.map((p, k) => p.pasto === pasto ? k : -1).filter(k => k >= 0));
  if (!idx.size) return targetPastoDiario(data, pasto);
  const Tq = targetPastoDiario(data, pasto, idx), gia = sommaMacro(g.pasti.filter((_, k) => idx.has(k))), r = {};
  ["kcal", "proteine", "carboidrati", "grassi"].forEach(k => { r[k] = Math.max(0, Math.round((Tq[k] || 0) - (gia[k] || 0))); });
  return r;
}
// Prossimo pasto da fare: in base all'ora (oggi) e a quelli già inseriti
function etichettaMomento(data, momento) {
  return nomePasto(momento, data);
}
// ora attuale (decimale); per provare l'app si può forzare con window.__ora
const oraDecimale = () => typeof window.__ora === "number" ? window.__ora : new Date().getHours() + new Date().getMinutes() / 60 + (typeof dopoMezzanotte === "function" && dopoMezzanotte() ? 24 : 0);   // dopo mezzanotte (chi mangia tardi): 0:30 = 24:30 del giorno prima
// i tuoi orari: colazione 8–8:30, spuntino 11–11:30, pranzo 13:30–14:30, pre-workout 16–16:30 (allenamento ~18), cena 20:30–21:30.
// Un momento resta "in corso" fino a un po' dopo il suo orario, poi passa al successivo
const indiceOra = () => { const h = oraDecimale(); return sogliePasti().filter(s => h >= s).length; };   // quanti pasti sono già passati (con i tuoi orari: dopo le 22 anche la cena)
// un pasto è "passato" se è di un giorno precedente, o di oggi ma di un momento già trascorso: lì non si propongono cambi a ciò che hai già mangiato
// (solo per l'orario: serve a sapere se la spunta «Ho mangiato» si può ancora toccare)
function pastoPassatoOrario(data, pasto) {
  const oggi = oggiISO();
  if (data < oggi) return true;
  if (data > oggi) return false;
  const i = ORDINE_TEMPO.indexOf(pasto);
  return i >= 0 && i < indiceOra();
}
// un pasto segnato a mano «Ho mangiato» (spunta in Oggi) conta come passato anche prima dell'orario, se ha almeno un piatto
function pastoSegnato(data, pasto) {
  const g = leggiDiarioSolaLettura()[data];
  return !!(g && Array.isArray(g.mangiati) && g.mangiati.includes(pasto) && (g.pasti || []).some(p => p.pasto === pasto));
}
function pastoPassato(data, pasto) { return pastoPassatoOrario(data, pasto) || pastoSegnato(data, pasto); }
function prossimoPasto(data) {
  const fatti = new Set(giornoDiario(data).pasti.map(p => p.pasto));
  const liberi = momentiGiorno(data).filter(p => !fatti.has(p));
  if (!liberi.length) return null;
  if (data === oggiISO()) {
    const ora = indiceOra();
    const dopo = liberi.find(p => ORDINE_TEMPO.indexOf(p) >= ora);
    return dopo || null;   // un pasto saltato (già passato e vuoto) non è "il prossimo": resta solo tratteggiato
  }
  return data < oggiISO() ? null : liberi[0];
}

// -------- Inserimento / modifica di un pasto --------
// `pastoIniz` null = "aggiungi altro": si sceglie il pasto dai bottoni
// Le cose "sciolte" (non da una ricetta) di uno stesso pasto stanno in UN solo piatto libero, così "Già mangiato" è un elenco di alimenti,
// non un insieme di blocchi secondo quando le hai aggiunte. Le ricette restano blocchi a sé.
function aggiungiIngredienteA(piatto, ing) {
  const e = (piatto.ingredienti || []).find(x => x.nome === ing.nome && (x.unita || "g") === (ing.unita || "g"));
  if (e) e.qta = (+e.qta || 0) + (+ing.qta || 0);
  else (piatto.ingredienti = piatto.ingredienti || []).push(clone(ing));
}
// Una ricetta resta la ricetta anche se ne cambi gli ingredienti (`prima` = gli ingredienti di prima del cambio):
// - cambi un ingrediente che non è nel nome, ne togli uno che non è nel nome o ne aggiungi uno → il nome resta («Pancake proteici»)
// - cambi un ingrediente che è nel nome → cambia la parola nel nome («Pollo con basmati» → «Coniglio con basmati»)
// - togli un ingrediente che è nel nome → il piatto si divide: ciò che resta diventa alimenti singoli («Yogurt greco e datteri» senza datteri → yogurt)
function rinominaLibero(p, prima) {
  if (p.ricetta) {
    const r = typeof ricettaDaNome === "function" ? ricettaDaNome(p.ricetta) : null, A = window.ALIMENTI || {};
    if (r) {
      const conta = (lista) => (lista || []).filter(i => i.unita !== "q.b." && A[i.nome] && grammiIng(i) > 0).map(i => i.nome);   // q.b. e alimenti sconosciuti non contano
      let nome = String(p.nome || "").replace(/\s*\(con [^)]*\)\s*$/, "");
      const senza = ((nome.match(/\s*\(senza ([^)]*)\)\s*$/) || [])[1] || "").split(", ").filter(Boolean);   // ingredienti del nome già tolti
      nome = nome.replace(/\s*\(senza [^)]*\)\s*$/, "");
      if (!nome.trim() || /^✍️/.test(nome)) nome = r.nome;   // piatti rinominati con l'elenco degli ingredienti dalle versioni vecchie: torna il nome della ricetta
      if (prima && typeof ingredienteNelNome === "function") {
        const vecchi = conta(prima), nuovi = conta(p.ingredienti), sNuovi = new Set(nuovi), sVecchi = new Set(vecchi);
        // stesso posto, alimento diverso = sostituzione (il cambio avviene sul posto); conta solo se il numero di ingredienti è lo stesso
        const coppie = vecchi.length === nuovi.length ? vecchi.map((v, k) => [v, nuovi[k]]).filter(([v, n]) => v !== n && !sNuovi.has(v) && !sVecchi.has(n)) : [];
        const sostituiti = new Set(coppie.map(x => x[0]));
        const tolti = vecchi.filter(v => !sNuovi.has(v) && !sostituiti.has(v));
        // tolto un ingrediente del nome: resta la ricetta (il riquadro resta aperto per altre modifiche) e il nome lo dice, «(senza broccoli)»
        tolti.filter(v => ingredienteNelNome(nome, v)).forEach(v => { const t = v.toLowerCase(); if (!senza.includes(t)) senza.push(t); });
        coppie.forEach(([v, n]) => { const x = nomeConSostituzione(nome, v, n); if (x) nome = x; });
      }
      const ancora = new Set((p.ingredienti || []).map(i => String(i.nome).toLowerCase()));
      const senzaOra = senza.filter(t => !ancora.has(t));   // rimesso? allora non è più «senza»
      if (senzaOra.length) nome += ` (senza ${senzaOra.join(", ")})`;
      if (p.ricetta) {
        const base = new Set(((r._orig || r).ingredienti || []).filter(i => i.unita !== "q.b." && A[i.nome]).map(i => i.nome));
        const att = new Set((p.ingredienti || []).filter(i => i.unita !== "q.b." && A[i.nome]).map(i => i.nome));
        if (!(base.size === att.size && [...att].every(n => base.has(n)))) delete p.nPezzi;   // non è più la ricetta com'era: niente contatore porzioni (la ricetta resta per i passaggi e i macro)
        p.nome = nome; aggiornaMacro(p); return;
      }
    } else { delete p.ricetta; delete p.nPezzi; }   // ricetta che non esiste più: piatto di ingredienti singoli
  }
  p.nome = "✍️ " + nomeAutomatico((p.ingredienti || []).map(i => ({ nome: i.nome, cercato: i.cercato, qta: grammiIng(i) || i.qta, unita: i.unita === "g" && i.vis ? i.vis : i.unita })));   // contati a pezzi (vis): il nome resta «12 mandorle», non solo «mandorle»
  aggiornaMacro(p);
}
// fonde i piatti liberi di un momento in uno solo, sulla giornata già caricata; vero se ha cambiato qualcosa
function unisciPastiLiberiIn(g, momento) {
  const liberi = g.pasti.filter(p => p.pasto === momento && !p.ricetta);
  if (liberi.length < 2) return false;
  const base = liberi[0], altri = new Set(liberi.slice(1));
  liberi.slice(1).forEach(p => (p.ingredienti || []).forEach(i => aggiungiIngredienteA(base, i)));
  g.pasti = g.pasti.filter(p => !altri.has(p));
  delete base.auto;   // piatto fuso con cose tue: non è più solo dell'app
  rinominaLibero(base);
  return true;
}
function unisciPastiLiberi(data, momento) {
  const g = giornoDiario(data);
  if (unisciPastiLiberiIn(g, momento)) scriviGiorno(data, g);
}
// Nomi ricette accorciati e quantità davanti ("3 Pancake proteici"): i pasti già registrati si aggiornano una volta sola
// Dopo aver ripristinato un backup (anche di una versione vecchia) i dati si adattano a quella nuova:
// tipi di giornata con le chiavi di una volta, numeri salvati male, macro dei pasti ricalcolati con gli alimenti di adesso
function adattaDatiRipristinati() {
  if (localStorage.getItem("mp_adatta") !== "1") return;
  localStorage.removeItem("mp_adatta");
  try {
    const dati = leggiDiario(); let cambiato = false;
    Object.values(dati).forEach(g => {
      if (!g || typeof g !== "object") return;
      if (!Array.isArray(g.pasti)) { g.pasti = []; cambiato = true; }
      if (typeof VECCHI_TIPI !== "undefined" && VECCHI_TIPI[g.tipo] && VECCHI_TIPI[g.tipo] !== g.tipo) { g.tipo = VECCHI_TIPI[g.tipo]; cambiato = true; }
      g.pasti.forEach(p => {
        if (!p || typeof p !== "object") return;
        const prima = [p.kcal, p.proteine, p.carboidrati, p.grassi].join("|");
        if (Array.isArray(p.ingredienti) && p.ingredienti.length) aggiornaMacro(p);
        else ["kcal", "proteine", "carboidrati", "grassi"].forEach(k => { p[k] = Number.isFinite(+p[k]) ? +p[k] : 0; });
        if (prima !== [p.kcal, p.proteine, p.carboidrati, p.grassi].join("|")) cambiato = true;
      });
    });
    if (cambiato) salvaDiario(dati);
  } catch (e) {}
}
// «Non gradisco i peperoni»: nei dati già salvati (pasti, ricette tue, piano, varianti) diventano zucchine. Si può rifare a ogni avvio: se non c'è più niente da cambiare non fa nulla.
const NO_ALIMENTO = { da: "Peperoni", a: "Zucchine" };
function migraNoPeperoni() {
  const testoVecchio = /Manzo saltato con peperoni e riso/g, nomeNuovo = "Manzo saltato con zucchine e riso";
  // 1) testi salvati (ricette tue, piano, varianti, in casa): si sostituisce il nome dell'alimento e della ricetta
  ["mp_ricette_custom", "mp_piano", "mp_varianti", "mp_incasa", "mp_incasa_q", "mp_ricette"].forEach(k => {
    try {
      const t = localStorage.getItem(k); if (!t) return;
      const n = t.replace(/"Peperoni"/g, '"Zucchine"').replace(testoVecchio, nomeNuovo);
      if (n !== t) localStorage.setItem(k, n);
    } catch (e) {}
  });
  // 2) diario: gli ingredienti «Peperoni» diventano «Zucchine» (se ci sono già si sommano), i macro si ricalcolano, i nomi si aggiornano
  try {
    const dati = leggiDiario(); let cambiato = false;
    Object.values(dati).forEach(g => (g && g.pasti || []).forEach(p => {
      if (!p || !Array.isArray(p.ingredienti) || !p.ingredienti.some(i => i && i.nome === NO_ALIMENTO.da)) { if (p && p.nome && p.nome.includes("Manzo saltato con peperoni e riso")) { p.nome = p.nome.replace(testoVecchio, nomeNuovo); cambiato = true; } return; }
      p.ingredienti.forEach(i => { if (i.nome === NO_ALIMENTO.da) { i.nome = NO_ALIMENTO.a; if (i.cercato) i.cercato = NO_ALIMENTO.a; } });
      const unite = [];
      p.ingredienti.forEach(i => { const e = unite.find(x => x.nome === i.nome && (x.unita || "g") === (i.unita || "g")); if (e) e.qta = (+e.qta || 0) + (+i.qta || 0); else unite.push(i); });
      p.ingredienti = unite;
      if (p.ricetta === "Manzo saltato con peperoni e riso") p.ricetta = nomeNuovo;
      if (p.nome) p.nome = p.nome.replace(testoVecchio, nomeNuovo);
      aggiornaMacro(p);
      if (!p.ricetta && typeof rinominaLibero === "function") rinominaLibero(p);   // i pasti scritti da te: il nome segue gli ingredienti
      cambiato = true;
    }));
    if (cambiato) salvaDiario(dati);
  } catch (e) {}
}
// «Pasta di semola» si chiama ora «Pasta» (e «Pasta di semola cotta» → «Pasta cotta»): i dati già salvati prendono il nome nuovo, una volta sola
function migraPastaSemola() {
  if (localStorage.getItem("mp_migr_pasta") || typeof rinominaAlimentoTuo !== "function") return;
  let tuoi = {}; try { tuoi = JSON.parse(localStorage.getItem("mp_alimenti_custom")) || {}; } catch (e) {}
  [["Pasta di semola cotta", "Pasta cotta"], ["Pasta di semola", "Pasta"]].forEach(([v, n]) => {
    if (n in tuoi) return;   // hai già un alimento tuo con quel nome: non lo tocco
    const c = ["mp_diario", "mp_ricette_custom", "mp_ricette", "mp_piano", "mp_varianti", "mp_spesa_extra", "mp_spesa_presi", "mp_unita", "mp_incasa", "mp_incasa_q", "mp_codici", "mp_alimenti_pz", "mp_alimenti_custom"];
    if (c.some(k => (localStorage.getItem(k) || "").includes(JSON.stringify(v)))) rinominaAlimentoTuo(v, n);
  });
  localStorage.setItem("mp_migr_pasta", "1");
}
function migraNomiRicette() {
  const A = window.ALIAS_RICETTE || {}; if (!Object.keys(A).length) return;
  let cambiato = false;
  const d = leggiDiario();
  Object.values(d).forEach(g => (g.pasti || []).forEach(p => {
    const vecchioNome = p.ricetta;
    if (p.ricetta && A[p.ricetta]) { p.ricetta = A[p.ricetta]; cambiato = true; }
    const r = p.ricetta && ricette.find(x => x.nome === p.ricetta);
    // wrap: le vecchie «2 metà di Wrap…» ora sono «1 wrap» (le quantità degli ingredienti restano quelle: erano già per quelle metà)
    if (r && r._orig && r._orig.pezzo === "wrap" && r._orig.porzioni === 1 && p.nPezzi && /metà/i.test(p.nome || "")) { p.nPezzi = Math.max(0.5, p.nPezzi / 2); cambiato = true; }
    if (r && r._orig && p.nPezzi) { const nn = nomeRicettaConPezzi(r, p.nPezzi); if (p.nome !== nn) { p.nome = nn; cambiato = true; } }
    else if (r && !r._orig && vecchioNome !== p.ricetta && p.nome === vecchioNome) { p.nome = p.ricetta; cambiato = true; }
  }));
  if (cambiato) salvaDiario(d);
  try { localStorage.removeItem("mp_preferiti"); } catch (e) {}   // i Preferiti non esistono più
}
// Elenco di idee (ricette per il pasto), massimo tre alla volta. Prima le ricette che scegli più spesso (dal diario), poi ciò che hai in casa e le migliori per il pasto, poi i dolci. ↻ mostra le tre successive.
// escludiIdx: pasto già segnato che si sta modificando (il suo obiettivo è quello di quel pasto, e la sua ricetta non si ripropone)
function ideeBloccoHTML(c, titolo, escludiIdx = null) {
  if (!funzioneAttiva("ricette")) return "";   // senza ricette niente idee di piatti
  const data = c.data, esistente = escludiIdx !== null && escludiIdx !== undefined;
  const restaIdee = Math.round(mancaData(data).kcal);   // kcal che restano oggi: le idee che le superano si segnano e vanno in fondo
  if (!c._idee || c._ideePasto !== c.pasto || c._ideeResta !== restaIdee) {
    const attuale = esistente ? (giornoDiario(data).pasti[escludiIdx] || {}).ricetta : null;
    const casa = esistente ? [] : ricetteInCasa(data, c.pasto, 3);
    const inCasaNomi = new Set(casa.map(x => x.r.nome));
    const cons = casa.concat(ricetteConsigliate(data, c.pasto, 12, esistente ? escludiIdx : null).filter(x => !inCasaNomi.has(x.r.nome) && x.r.nome !== attuale && !ricettaEsclusa(x.r)));   // niente tonno (mercurio)
    const dolci = esistente ? [] : dolciConsigliati(data, c.pasto).filter(x => !new Set(cons.slice(0, 3).map(y => famigliaDolce(y.r)).filter(Boolean)).has(famigliaDolce(x.r)));
    const scelte = new Map();   // quante volte hai mangiato ogni ricetta
    try { Object.values(leggiDiario()).forEach(g => (g.pasti || []).forEach(q => { if (q.ricetta) scelte.set(q.ricetta, (scelte.get(q.ricetta) || 0) + 1); })); } catch (e) {}
    const pool = cons.concat(dolci).map((x, k) => ({ x, k, n: scelte.get(x.r.nome) || 0 }));
    pool.sort((a, b) => (b.n >= 2 ? b.n : 0) - (a.n >= 2 ? a.n : 0) || a.k - b.k);   // le più scelte (almeno 2 volte) in testa, il resto nell'ordine di prima
    pool.forEach(o => { o.sf = Math.round(o.x.tot.kcal - restaIdee); });
    pool.sort((a, b) => (a.sf > 15 ? 1 : 0) - (b.sf > 15 ? 1 : 0));   // quelle che sforano le kcal di oggi in fondo (l'ordinamento resta stabile)
    c._idee = pool.map(({ x, sf }) => `<button class="riga-ricetta" data-oggi-ricetta="${esc(x.r.nome)}">
          <span class="rr-nome">${esc(x.r.nome)}</span>
          ${macroStileHTML(x.tot)}${sf > 15 ? `<span class="rr-sfora" aria-label="Sopra di ${sf} kcal oggi">+${sf}</span>` : ""}
        </button>`);
    c._ideePasto = c.pasto; c._ideeResta = restaIdee;
  }
  const tutte = c._idee, n = tutte.length;
  if (!n) return "";
  const da = ((c.ideeGiro || 0) * 3) % n, mostra = Array.from({ length: Math.min(3, n) }, (_, k) => tutte[(da + k) % n]);
  return `<h4 class="cosa-testa"><span>${titolo}</span>${n > 3 ? `<button class="cosa-altre" data-idee-altre aria-label="Altre idee">${ICONA_ALTRE}</button>` : ""}</h4><div class="sugg-ricette">${mostra.join("")}</div>`;
}
// Pannello del pasto: UN solo schermo. Le righe (cose libere + ingredienti delle ricette, ognuna con − quantità + unità cestino)
// sono salvate nel diario a ogni modifica (vedi `commit` e `rirenderLibero`). Le ricette hanno solo un'intestazione con le porzioni.
// `idx` resta per compatibilità: se è un piatto, si apre il pasto di quel piatto.
function caricaItemiVivi(data, momento) {
  const g = giornoDiario(data), items = [], gruppi = [];
  const mappa = (p, grp) => (p.ingredienti || []).filter(x => (window.ALIMENTI || {})[x.nome] && grammiIng(x) > 0)
    .map(x => Object.assign({ nome: x.nome, qta: Math.round(grammiIng(x) * 10) / 10, lock: true, cercato: x.cercato, grp, t: +x.t || +p.ts || 0 }, x.vis ? { unita: x.vis } : {}));
  const lib = g.pasti.find(p => p.pasto === momento && !p.ricetta);
  if (lib) items.push(...mappa(lib, null));
  let n = 0;
  g.pasti.forEach(p => { if (p.pasto !== momento || !p.ricetta) return; gruppi.push({ n, ricetta: p.ricetta, nome: nomeConQuantita(p), nPezzi: p.nPezzi, intatta: !!pastoRicettaIntatta(p) }); items.push(...mappa(p, n)); n++; });
  return { items, gruppi };
}
// ===== Pasto aperto: aggiungere e modificare con una regola sola =====
// Aggiungere (ricerca, idee, recenti, consigli, Ripeti): prima la quantità in «Da aggiungere», poi «✓ Aggiungi» → è già salvato.
// Modificare ciò che c'era (quantità, unità, porzioni, cestino): «✓ Salva» conferma, «Annulla» torna com'era; chiudendo senza salvare l'app chiede.
// c._giorno0 è la «foto» del giorno quando hai aperto il pasto (più le aggiunte confermate): serve a sapere se c'è qualcosa da salvare e a tornare indietro.
function fotoPasto(c) { c._giorno0 = JSON.stringify(leggiDiario()[c.data] || null); }
function firmaPastoDiario(giorno, pasto) {
  const A = window.ALIMENTI || {};
  return JSON.stringify(((giorno && giorno.pasti) || []).filter(p => p.pasto === pasto)
    .map(p => (p.ricetta ? "R:" + p.ricetta : "L") + "|" + (p.ingredienti || []).filter(i => A[i.nome] && grammiIng(i) > 0).map(i => i.nome + ":" + Math.round(grammiIng(i) * 10) / 10 + ":" + (i.vis || "")).sort().join(","))
    .filter(x => !/^L\|$/.test(x)).sort());
}
function pastoDaSalvare(c) {
  if (!c || !c.vivo || c._giorno0 === undefined) return false;
  return firmaPastoDiario(JSON.parse(c._giorno0), c.pasto) !== firmaPastoDiario(leggiDiario()[c.data], c.pasto);
}
function tornaAllaFoto(c) { const d = leggiDiario(); if (c._giorno0 === "null") delete d[c.data]; else d[c.data] = JSON.parse(c._giorno0); salvaDiario(d); }
// un'aggiunta confermata entra anche nella foto: non è una modifica da salvare
function aggiuntaNellaFoto(c, fn) {
  if (c._giorno0 === undefined) return;
  const g = c._giorno0 === "null" ? { tipo: giornoDiario(c.data).tipo, pasti: [] } : JSON.parse(c._giorno0);
  g.pasti = g.pasti || []; fn(g); c._giorno0 = JSON.stringify(g);
}
// la riga di un alimento singolo come la scrive il diario (la stessa del salvataggio del pasto)
const rigaDiarioDi = (x) => Object.assign({ nome: x.nome, qta: Math.round(x.qta * 10) / 10, unita: "g", lock: true, cercato: x.cercato || x.nome }, x.unita && x.unita !== "g" ? { vis: x.unita } : {});
// nella foto: alimenti singoli aggiunti (o sommati a uno che c'era già) al piatto libero del momento
function cibiNellaFoto(c, cibi, somma) {
  aggiuntaNellaFoto(c, (g) => {
    let p = g.pasti.find(x => x.pasto === c.pasto && !x.ricetta);
    if (!p) { p = { nome: "", pasto: c.pasto, passaggi: [], ingredienti: [] }; g.pasti.push(p); }
    cibi.forEach(x => { const gia = p.ingredienti.find(i => i.nome === x.nome); if (gia && somma) gia.qta = Math.round(x.qta * 10) / 10; else p.ingredienti.push(rigaDiarioDi(x)); });
    rinominaLibero(p);
  });
}
// porzioni di un piatto-ricetta (anche non ancora aggiunto): − / ＋ come nell'intestazione della ricetta; vero se è cambiato
function cambiaPorzioniPiatto(p, delta) {
  const r = p && pastoRicettaIntatta(p); if (!r) return false;
  const passo = passoPezzi(r._orig), singola = !aPezzi(r._orig), nuovo = prossimoPasso(p.nPezzi, delta, passo);
  if (nuovo === p.nPezzi) return false;
  if (singola) { const f = nuovo / p.nPezzi; p.ingredienti = p.ingredienti.map(i => Object.assign({}, i, { qta: Math.round(i.qta * f * 10) / 10 })); }
  else { const m = versioneAPezzi(r._orig, nuovo); p.ingredienti = m.ingredienti.filter(i => (window.ALIMENTI || {})[i.nome]).map(i => ({ nome: i.nome, qta: Math.round(grammiIng(i)), unita: "g", lock: true, cercato: i.nome })); }
  p.nPezzi = nuovo; p.nome = nomeRicettaConPezzi(r, nuovo); delete p.auto; aggiornaMacro(p);
  return true;
}
// un piatto di un altro giorno (Ripeti, mangiati di recente) va in «Da aggiungere»: le ricette intere, gli alimenti singoli come righe
function piattiDaAggiungere(c, voci) {
  voci.forEach(orig => {
    const copia = clone(orig); copia.pasto = c.pasto; delete copia.auto; delete copia.ts;
    if (copia.ricetta) { (c.piattiNuovi = c.piattiNuovi || []).push(copia); return; }
    (copia.ingredienti || []).filter(i => (window.ALIMENTI || {})[i.nome] && grammiIng(i) > 0).forEach(i => aggiungiAlimento(c, i.nome, Math.round(grammiIng(i) * 10) / 10, true, Object.assign({ cercato: i.cercato || i.nome }, i.vis ? { unita: i.vis } : {})));
  });
}
// ricarica le righe dal diario e ridisegna il pannello sul posto (resta lo scorrimento)
function ricaricaViva(c) {
  if (!c || liberoCtx !== c) return;
  const r = caricaItemiVivi(c.data, c.pasto), pend = (c.items || []).filter(x => x.nuovo);
  c.items = r.items.concat(pend); c.gruppi = r.gruppi;   // quelli «da aggiungere» restano
  rirenderLibero();
}
function apriPastoDiario(data, idx = null, pastoIniz = null) {
  const g0 = giornoDiario(data);
  if (idx !== null && g0.pasti[idx]) pastoIniz = g0.pasti[idx].pasto;
  if (!pastoIniz) return;
  unisciPastiLiberi(data, pastoIniz);
  const ctx = {
    pasto: pastoIniz, data, vivo: true,
    gruppiAperti: new Set(),   // quali ricette sono aperte (di default tutte chiuse): resta mentre lavori nel pasto
    vociAperte: new Set(),     // quali ingredienti scritti a mano sono aperti (per nome)
    target: () => targetPastoDiario(data, liberoCtx.pasto, indiciPastoDi(liberoCtx)),   // l'obiettivo è quello di tutto il pasto: le sue righe non contano come "già mangiato"
    // ogni modifica alle righe va subito nel diario: il piatto libero e ogni ricetta del momento; senza righe un piatto sparisce
    commit: (c) => {
      const gg = giornoDiario(data), A = window.ALIMENTI || {};
      const riga = (x) => Object.assign({ nome: x.nome, qta: Math.round(x.qta * 10) / 10, unita: "g", lock: true, cercato: x.cercato || x.nome }, x.unita && x.unita !== "g" ? { vis: x.unita } : {}, x.t ? { t: x.t } : {});   // vis = l'unità con cui l'hai scritto (pz, cucchiaio…)
      const senzaT = ({ t, ...r }) => r;   // l'ora non conta per capire se una riga è cambiata
      const norm = (p) => JSON.stringify((p.ingredienti || []).filter(i => A[i.nome] && grammiIng(i) > 0).map(i => Object.assign({ nome: i.nome, qta: Math.round(grammiIng(i) * 10) / 10, unita: "g", lock: true, cercato: i.cercato || i.nome }, i.vis ? { vis: i.vis } : {})));
      let cambiato = false, struttura = false;
      const oraAgg = Date.now(); c.items.forEach(x => { if (x.t == null) x.t = oraAgg; });   // le righe appena aggiunte portano l'ora: in "Già mangiato" l'ultima va in cima
      // piatto libero
      const righeLib = c.items.filter(x => x.grp == null && !x.nuovo && +x.qta > 0 && A[x.nome]).map(riga);   // i «da aggiungere» non sono ancora nel diario
      const k = gg.pasti.findIndex(p => p.pasto === c.pasto && !p.ricetta);
      if (!righeLib.length) { if (k >= 0) { gg.pasti.splice(k, 1); cambiato = true; struttura = true; } }
      else {
        let p = k >= 0 ? gg.pasti[k] : null;
        if (!p) { p = { nome: "", pasto: c.pasto, passaggi: [], ingredienti: righeLib }; gg.pasti.push(p); rinominaLibero(p); cambiato = true; struttura = true; }
        else if (norm(p) !== JSON.stringify(righeLib.map(senzaT))) { p.ingredienti = righeLib; delete p.auto; rinominaLibero(p); cambiato = true; }   // l'hai toccato tu: non è più «compilato dall'app»
      }
      // ricette: i gruppi si riconoscono dall'ordine tra i piatti-ricetta del momento
      const ric = gg.pasti.filter(p => p.pasto === c.pasto && p.ricetta);
      const apertiTs = new Set(ric.filter((p, n) => c.gruppiAperti && c.gruppiAperti.has(n)).map(p => p.ts));   // le ricette aperte restano aperte anche se cambiano posto o nome
      ric.forEach((p, n) => {
        const righe = c.items.filter(x => x.grp === n && +x.qta > 0 && A[x.nome]).map(riga);
        if (!righe.length) { gg.pasti.splice(gg.pasti.indexOf(p), 1); cambiato = true; struttura = true; return; }
        if (norm(p) === JSON.stringify(righe.map(senzaT))) return;
        const rimasti = (p.ingredienti || []).filter(i => !A[i.nome] || grammiIng(i) <= 0);   // q.b. e simili restano com'erano
        const ingrPrima = p.ingredienti;
        p.ingredienti = righe.concat(rimasti); delete p.auto;
        const ricettaPrima = p.ricetta, nPrima = p.nPezzi;
        rinominaLibero(p, ingrPrima);   // cambi un ingrediente del nome → cambia il nome; togli un ingrediente del nome → il piatto si divide; il resto lascia il nome
        if (!p.ricetta || p.ricetta !== ricettaPrima || p.nPezzi !== nPrima) struttura = true;
        cambiato = true;
      });
      if (!cambiato) return;
      scriviGiorno(data, gg);
      renderOggi();
      if (struttura) {   // è cambiata la struttura dei piatti (ricetta tolta o diventata libera): si ricarica il raggruppamento
        unisciPastiLiberi(data, c.pasto);
        const r = caricaItemiVivi(data, c.pasto), pend = c.items.filter(x => x.nuovo);
        c.items = r.items.concat(pend); c.gruppi = r.gruppi; c._ult = JSON.stringify(c.items);   // quelli da aggiungere restano
        if (c.gruppiAperti) {   // le ricette possono aver cambiato posto: resta aperta quella che lo era (la si riconosce dall'ora in cui è stata aggiunta)
          c.gruppiAperti.clear();
          giornoDiario(data).pasti.filter(p => p.pasto === c.pasto && p.ricetta).forEach((p, n) => { if (p.ts && apertiTs.has(p.ts)) c.gruppiAperti.add(n); });
        }
      } else c.gruppi = caricaItemiVivi(data, c.pasto).gruppi;   // le intestazioni seguono lo stato (il contatore porzioni c'è solo se la ricetta è intatta)
    },
    intestazione: () => liberoCtx.items.length ? "" : liberoCtx.obiettivo(),   // con delle righe la riga "ti restano" sta sotto il risultato
    // pasto vuoto: stessa testata del pasto pieno («Obiettivo · 0 kcal / 299 kcal», sotto P C G con gli obiettivi)
    obiettivo: () => { const T = liberoCtx.target(), z = { kcal: 0, proteine: 0, carboidrati: 0, grassi: 0 };
      return `<p class="pm-tot lib-obiettivo"><span>Obiettivo</span><span class="pm-kcal"><b>0 kcal</b><em> / ${Math.round(T.kcal)} kcal</em></span></p><div class="r-macro lib-ob-macro">${macroHaObiettivoHTML(z, T, true)}</div>`; },
    // quando il pasto è vuoto: idee dal ricettario (i mangiati di recente si aprono toccando la barra di ricerca)
    idee: () => { const ric = ideeBloccoHTML(liberoCtx, "💡 Idee", null); return consiglioFurboHTML(liberoCtx, { kcal: 0, proteine: 0, carboidrati: 0, grassi: 0 }) + (ric || alimentiIdeaHTML(liberoCtx)); },   // nessuna ricetta che ci stia: almeno gli alimenti singoli giusti
    tutteRicette: true,
    titolo: () => `${ICONA_PASTO[ctx.pasto]} ${NomePasto(ctx.pasto, data)}${data === oggiISO() ? "" : data === addGiorniISO(oggiISO(), -1) ? " di ieri" : data === addGiorniISO(oggiISO(), 1) ? " di domani" : " · " + fmtGiornoLungo(data)}`,   // un altro giorno (detto «ieri a cena…» o scelto con le frecce): si vede quale
  };
  const r = caricaItemiVivi(data, pastoIniz);
  ctx.gruppi = r.gruppi;
  ctx._creatoOra = !r.items.length;   // aperto vuoto: quello che salvi ora non si blocca subito (il 🔒 arriva quando lo riapri)
  fotoPasto(ctx);   // com'era all'apertura: per sapere se ci sono modifiche da salvare
  apriEditorPasto(ctx, r.items, "", false);
}
// − / ＋ delle porzioni di una ricetta, nell'intestazione del suo gruppo: cambia le quantità nel diario e ridisegna sul posto
function cambiaPezziViva(n, delta) {
  const c = liberoCtx; if (!c || !c.vivo) return;
  const g = giornoDiario(c.data), p = g.pasti.filter(x => x.pasto === c.pasto && x.ricetta)[n];
  if (!cambiaPorzioniPiatto(p, delta)) return;   // anche i pasti vecchi con ¼ tornano su multipli di mezza porzione
  scriviGiorno(c.data, g); renderOggi();
  ricaricaViva(c);
}
// cestino dell'intestazione: toglie la ricetta intera (con Annulla)
function togliRicettaViva(n) {
  const c = liberoCtx; if (!c || !c.vivo) return;
  const g = giornoDiario(c.data), p = g.pasti.filter(x => x.pasto === c.pasto && x.ricetta)[n];
  if (!p) return;
  const copia = clone(p), nome = nomeVisibile(p);
  c.items = c.items.filter(x => x.grp !== n);
  rirenderLibero();   // il salvataggio toglie il piatto e ricarica i gruppi; è una modifica: «✓ Salva» la conferma, «Annulla» la rimette
  void copia; void nome;
}

// Ingredienti di una ricetta in grammi (pz -> g, q.b. esclusi), con porzioni adattate
// Una ricetta adattata all'obiettivo del pasto: { items (in grammi), nome, tot }
// - ricette a porzioni (pancake…): si sceglie quanti pezzi mangiare
// - le altre: si adattano carboidrati e grassi
// fonte di proteine (carne, pesce, tofu…) oltre una porzione ragionevole per un pasto
const fonteEsagerata = (i) => { const a = (window.ALIMENTI || {})[i.nome]; if (!a || a[1] < 12) return false;
  const max = (typeof GRAMMI_MAX_FONTI !== "undefined" && GRAMMI_MAX_FONTI[i.nome]) || 250; return i.qta > max * 1.1; };
// Ricetta scritta da te (non quelle dell'app, né la versione «più fit» di una ricetta dell'app): la porzione è quella che hai scritto
const dosiComeScritte = (r) => !!(r && r.custom && !r.adatta && !r._orig);
function porzioneSuMisura(r, target) {
  let m, nome = r.nome;
  if (r._orig) {
    // numero di pezzi (per difetto o per eccesso) che si avvicina di più all'obiettivo
    const k0 = pezziPer(r._orig, target.kcal);
    const passo = passoPezzi(r._orig);
    // mai più pezzi della ricetta intera (12 nuggets, 4 fette di frittata): il resto del pasto lo completano altri alimenti
    // ricette «a porzioni» (senza pezzo, es. udon per 3): al massimo 2 porzioni nello stesso pasto
    const aPorzioni = !r._orig.pezzo || r._orig.pezzo === "porzione";
    const maxPz = r._orig.porzioni > 0 ? (aPorzioni ? Math.min(2, r._orig.porzioni) : r._orig.porzioni) : (aPorzioni ? 2 : Infinity);
    let cand = [k0 - passo, k0, k0 + passo].filter(x => x >= passo && x <= maxPz);
    if (!cand.length) cand = [Math.max(passo, Math.floor(maxPz / passo) * passo)];
    const unico = r._orig.porzioni === 1;   // pezzo intero (1 wrap): non si raddoppia solo per arrivare alle kcal del pasto
    const k = (unico ? [passo, passo * 2] : cand.length ? cand : [passo]).filter(x => !unico || x === passo || calcolaMacro(versioneAPezzi(r._orig, x)).kcal <= target.kcal * 1.15)   // (se l'obiettivo del pasto non è valido si parte da 1 pezzo)
      .map(x => ({ x, p: punteggioPasto(calcolaMacro(versioneAPezzi(r._orig, x)), target) }))
      .sort((a, b) => a.p - b.p)[0].x;
    m = versioneAPezzi(r._orig, k);
    nome = nomeRicettaConPezzi(r, k);
  } else if (dosiComeScritte(r)) {
    m = r;   // le tue ricette: 1 porzione = le dosi che hai scritto, non si adattano (se è troppa, l'anteprima suggerisce ½ porzione)
  } else {
    const sc = fattoriScala({ kcal: 0, proteine: 0, carboidrati: 0, grassi: 0 }, [r], target);
    m = scalaPasto(r, sc.fc, sc.fg);
  }
  const items = m.ingredienti
    .filter(i => i.unita !== "q.b." && (window.ALIMENTI || {})[i.nome])
    .map(i => ({ nome: i.nome, qta: Math.round(grammiIng(i)), lock: true }));
  const tot = calcolaMacro(m);
  // ricetta singola: il contatore parte da 1
  const kSingola = !r._orig ? 1 : null;   // ricetta singola: 1 porzione = quella già adattata al tuo obiettivo (due sarebbero troppe calorie)
  return { items, nome, tot, k: r._orig ? m.nPezzi : kSingola };
}
// Ricetta a porzioni collegata a un pasto (per il − N pancake +)
// Ricetta con il contatore delle porzioni: quelle a teglia (pancake, banana bread…) e anche le singole (brownie al microonde, pollo al limone), che contano ¼ di porzione alla volta
// Nessuna ricetta è esclusa (tonno e skyr li mangi): il tonno in scatola si limita con la penalità in ricetteConsigliate e con tonnoOk
const ricettaEsclusa = (r) => typeof ricettaConEsclusi === "function" && ricettaConEsclusi(r);   // con i cibi che hai escluso (dieta, allergie, cose che non mangi) nel Profilo;   // nessuna ricetta è esclusa: il tonno in scatola resta solo meno frequente (penalità in ricetteConsigliate)
const ricettaAPezzi = (nome) => {
  const t = ricette.find(x => x.nome === nome && x._orig);
  if (t) return t;
  const r = nome && ricette.find(x => x.nome === nome);
  return r ? { nome: r.nome, _orig: r } : undefined;
};
// Ricetta singola: le quantità di adesso portate a k porzioni (gli ingredienti aggiunti da te restano come sono)
function scalaSingola(c, r, k2) {
  const nomiR = new Set(r._orig.ingredienti.map(i => i.nome)), f = k2 / (c.nPezzi || 1);
  return c.items.map(x => nomiR.has(x.nome) ? Object.assign({}, x, { qta: Math.round(x.qta * f * 10) / 10 }) : x);
}
// Un pasto già segnato è ancora "la ricetta col contatore" se ha gli stessi ingredienti della ricetta (le quantità possono cambiare)
function pastoRicettaIntatta(p) {
  const r = p && p.ricetta && p.nPezzi ? ricettaAPezzi(p.ricetta) : null;
  if (!r) return null;
  const base = new Set(r._orig.ingredienti.filter(i => i.unita !== "q.b." && (window.ALIMENTI || {})[i.nome]).map(i => i.nome));
  const att = new Set((p.ingredienti || []).map(i => i.nome));
  if (base.size !== att.size) return null;
  for (const n of att) if (!base.has(n)) return null;
  return r;
}
function cambiaPezzi(delta) {
  const c = liberoCtx, r = c && ricettaAPezzi(c.ricetta);
  if (!r || !c.nPezzi) return;
  const passo = passoPezzi(r._orig);
  if (!aPezzi(r._orig)) {   // ricetta singola: da 1 porzione adattata si scende o sale di ½ (senza limite), scalando le quantità di ora
    const k2 = prossimoPasso(c.nPezzi, delta, passo);   // sempre su multipli di mezza porzione
    if (k2 === c.nPezzi) return;
    c.items = scalaSingola(c, r, k2); c.nPezzi = k2; c.nome = nomeRicettaConPezzi(r, k2);
    rirenderLibero(); return;
  }
  const k = prossimoPasso(c.nPezzi, delta, passo);
  const m = versioneAPezzi(r._orig, k);
  const nomiRicetta = new Set(r._orig.ingredienti.map(i => i.nome));
  const extra = c.items.filter(x => !nomiRicetta.has(x.nome)); // es. mirtilli aggiunti ai pancake
  c.nPezzi = k;
  c.nome = nomeRicettaConPezzi(r, k);
  c.items = m.ingredienti.filter(i => (window.ALIMENTI || {})[i.nome]).map(i => ({ nome: i.nome, qta: Math.round(grammiIng(i)), lock: true })).concat(extra);
  rirenderLibero();
}
function ingredientiRicettaInGrammi(r, target) { return porzioneSuMisura(r, target).items; }
// Sceglie un'idea dal ricettario: il pasto viene aggiunto subito
// Tocco sulla ricetta: se si conta a pezzi (pancake, girelle, fette…) si apre il pasto con il selettore dei pezzi,
// così scegli quanti mangiarne PRIMA di aggiungerlo. Il ＋ aggiunge subito; le ricette senza pezzi si aggiungono subito.
// la ricetta appena aggiunta si vede già aperta, con i suoi ingredienti (senza un secondo tocco)
function apriRicettaNuova(c, i) {
  if (!c || !c.gruppiAperti || i < 0) return;
  c.gruppiAperti.add(giornoDiario(c.data).pasti.slice(0, i).filter(p => p.pasto === c.pasto && p.ricetta).length);
}
function usaRicettaNellEditor(nomeRicetta) {
  const c = liberoCtx;
  if (!c || !c.vivo) return;
  if (c.bozza && typeof salvaBozzaAperta === "function") salvaBozzaAperta();   // prima si salva la bozza: ricaricando dal diario le righe non confermate andrebbero perse
  const snapUsa = JSON.stringify(giornoDiario(c.data));
  const iNuova = aggiungiRicettaIn(c.data, c.pasto, nomeRicetta);
  if (iNuova < 0) return;   // la ricetta entra nel pasto: le sue righe compaiono nell'elenco
  apriRicettaNuova(c, iNuova);
  renderOggi(); ricaricaViva(c);
  mostraToast("Aggiunto", "Annulla", () => { if (liberoCtx !== c) return; scriviGiorno(c.data, JSON.parse(snapUsa)); renderOggi(); ricaricaViva(c); });
  const sh = document.querySelector(".modal-sheet"); if (sh) sh.scrollTop = 0;
}

// Avviso temporaneo in basso, con un'azione facoltativa (es. Annulla)
let _toastTimer = null;
function mostraToast(testo, etichetta, azione, tutto, extra) {   // extra: un secondo tasto (rosso) che chiude e basta, es. «Annulla» accanto a «Cambia»
  let t = document.getElementById("toast");
  if (!t) { t = document.createElement("div"); t.id = "toast"; t.className = "toast"; document.body.appendChild(t); }
  t.innerHTML = `<span>${esc(testo)}</span>${etichetta ? `<button${etichetta === "Annulla" ? ' class="t-rosso"' : ""}>${esc(etichetta)}</button>` : ""}${extra ? `<button class="t-rosso" data-t-extra>${esc(extra)}</button>` : ""}`;
  t.classList.remove("ok"); t.classList.add("on");
  const chiudi = () => { t.classList.remove("on"); clearTimeout(_toastTimer); };
  t.onclick = null; t.classList.toggle("tocca", !!(tutto && azione));
  if (tutto && azione) t.onclick = () => { chiudi(); azione(); };           // tutto il banner è un tasto
  else if (etichetta) t.querySelector("button").onclick = () => { chiudi(); azione && azione(); };
  const ex = t.querySelector("[data-t-extra]"); if (ex) ex.onclick = () => chiudi();
  clearTimeout(_toastTimer);
  _toastTimer = setTimeout(chiudi, etichetta || extra ? 3500 : 2200);   // un messaggio semplice dura poco; con «Annulla» un po' di più
}

// Ultimi pasti diversi mangiati in quel momento della giornata (ultimi 30 giorni)
const nomePulito = (n) => String(n || "").replace(/^✍️\s*/, "");
// Il nome di un pasto come si legge in Oggi: una ricetta a porzioni è solo "Banana bread" (le porzioni si vedono aprendo il pasto)
// Nella riga di Oggi: la quantità davanti ("1 wrap di…", "2 fette di…") per le ricette a pezzi ancora intatte
const nomeConQuantita = (p) => { const r = p && p.ricetta && p.nPezzi && pastoRicettaIntatta(p); return r && r._orig && aPezzi(r._orig) ? nomeRicettaConPezzi(r, p.nPezzi) : nomeVisibile(p); };
const nomeVisibile = (p) => p && p.ricetta && p.nPezzi ? nomePulito(p.ricetta) : nomePulito(p && p.nome);

function pastiRecenti(data, pasto, n = 3) {
  const d = leggiDiario();
  const visti = new Set(giornoDiario(data).pasti.map(p => p.nome));
  const per = {};   // nome → quante volte l'hai mangiato in questo momento negli ultimi 30 giorni, e l'ultima volta
  Object.keys(d).filter(x => x !== data && x < addGiorniISO(data, 1) && x >= addGiorniISO(data, -30)).sort().reverse().forEach(x => {
    (d[x].pasti || []).forEach((p, idx) => {
      if (p.pasto !== pasto || visti.has(p.nome)) return;
      if (per[p.nome]) per[p.nome].volte++; else per[p.nome] = { data: x, idx, p, volte: 1 };
    });
  });
  // prima quelli che mangi più spesso, a parità i più recenti
  return Object.values(per).sort((a, b) => (b.volte - a.volte) || (a.data < b.data ? 1 : -1)).slice(0, n).map(({ data, idx, p }) => ({ data, idx, p }));
}
// Un pasto del diario contiene qualcosa che hai escluso nel Profilo?
const pastoConEsclusi = (p) => typeof alimentoEscluso === "function" && (p.ingredienti || []).some(i => i.nome && alimentoEscluso(i.nome));
// «Mangiati di recente» in questo momento della giornata (ultimi 30 giorni): gli alimenti singoli con l'ultima porzione
// e le ricette intere (non i loro ingredienti sciolti), con la porzione dell'ultima volta.
// Prima i più frequenti, a parità i più recenti; senza quello che hai escluso nel Profilo e senza le ricette già nel pasto
function alimentiRecentiPasto(data, pasto, n = 3) {
  const d = leggiDiarioSolaLettura(), per = {};
  const ricetteOggi = new Set(((d[data] || {}).pasti || []).filter(p => p.pasto === pasto && p.ricetta).map(p => p.ricetta));
  Object.keys(d).filter(x => x < data && x >= addGiorniISO(data, -30)).sort().reverse().forEach(x => {
    (d[x].pasti || []).forEach((p, idx) => {
      if (p.pasto !== pasto) return;
      if (p.ricetta) {   // una ricetta: si propone intera
        if (ricetteOggi.has(p.ricetta) || !(p.kcal > 0) || pastoConEsclusi(p)) return;
        const k = "§" + p.ricetta;
        if (per[k]) per[k].volte++; else per[k] = { ricetta: p.ricetta, p, data: x, idx, volte: 1 };
        return;
      }
      (p.ingredienti || []).forEach(i => {
        if (!i.nome || i.unita === "q.b." || (typeof alimentoEscluso === "function" && alimentoEscluso(i.nome))) return;
        const g = Math.round(grammiIng(i)); if (!(g > 0) || !(window.ALIMENTI || {})[i.nome] && !(typeof alimentiTuoi === "function" && alimentiTuoi()[i.nome])) return;
        if (per[i.nome]) per[i.nome].volte++; else per[i.nome] = { nome: i.nome, g, data: x, volte: 1 };   // la prima volta che lo incontro è la più recente: quella porzione
      });
    });
  });
  return Object.values(per).sort((a, b) => (b.volte - a.volte) || (a.data < b.data ? 1 : -1)).slice(0, n);
}
// Il pasto intero più recente di questo momento (tutte le sue voci: bresaola + pizza proteica…), da ripetere con un tocco.
// Niente pasti vuoti (0 kcal) né con cibi che hai escluso
function pastoDaRipetere(data, pasto) {
  const d = leggiDiarioSolaLettura();
  const giorni = Object.keys(d).filter(x => x < data && x >= addGiorniISO(data, -30)).sort().reverse();
  for (const x of giorni) {
    const voci = (d[x].pasti || []).filter(p => p.pasto === pasto);
    if (!voci.length || voci.some(pastoConEsclusi)) continue;
    const kcal = voci.reduce((s, p) => s + (+p.kcal || 0), 0);
    if (kcal > 0) return { data: x, voci, kcal };
  }
  return null;
}
// «Mangiati di recente» nel pasto aperto (al massimo 3): un tocco e l'alimento o la ricetta entra con la porzione dell'ultima volta; a pasto vuoto anche «Ripeti» del pasto intero
function recentiHTML(c, compatto) {
  if (!c || !c.data || !c.pasto) return "";
  const cibi = alimentiRecentiPasto(c.data, c.pasto, 3);
  const rip = !compatto && c.vivo ? pastoDaRipetere(c.data, c.pasto) : null;
  if (!cibi.length && !rip) return "";
  const nomi = (v) => v.map(p => typeof nomeVisibile === "function" ? nomeVisibile(p) : p.nome).join(" · ");
  return `<h4 class="rec-testa">🕒 Mangiati di recente</h4><div class="rec-lista">
    ${cibi.map(x => {
      if (x.ricetta) return `<button class="rec-riga" data-oggi-recente="${x.data}|${x.idx}" data-rec-ricetta="${esc(x.ricetta)}"><span class="rec-nome">${esc(x.p.nPezzi > 1 ? nomeConQuantita(x.p) : nomeVisibile(x.p))}<small>ricetta · ${Math.round(x.p.kcal || 0)} kcal</small></span><span class="rec-piu" aria-label="Aggiungi">＋</span></button>`;
      const k = Math.round(macroAlimento(x.nome, x.g).kcal);
      return `<button class="rec-riga" data-lib-add="${esc(x.nome)}" data-lib-g="${x.g}" data-lib-fisso="1"><span class="rec-nome">${esc(x.nome)}<small>${x.g} g · ${k} kcal</small>${typeof giaNelPastoHTML === "function" ? giaNelPastoHTML(c, x.nome) : ""}</span><span class="rec-piu" aria-label="Aggiungi">＋</span></button>`; }).join("")}
    ${rip ? `<button class="rec-riga rec-ripeti" data-oggi-ripeti="${rip.data}"><span class="rec-nome">↻ Ripeti ${(n => `${{ spuntino: "lo", pranzo: "il", "pre-workout": "il" }[n] || "la"} ${esc(n)}`)(nomePasto(c.pasto, rip.data))} di ${fmtQuando(rip.data, c.data)}<small>${esc(nomi(rip.voci))} · ${Math.round(rip.kcal)} kcal</small></span></button>` : ""}
  </div>`;
}
// «I tuoi soliti» sempre visibili nel pasto (30/11, variante A): in cima «↻ Come ieri» (solo a pasto vuoto: rifà il pasto intero),
// sotto al massimo 3 alimenti che mangi più spesso in questo pasto, con la porzione dell'ultima volta. Un tocco: entrano in «Da aggiungere»
function solitiHTML(c) {
  if (!c || !c.data || !c.pasto) return "";
  const dentro = new Set((c.items || []).map(i => i.nome));
  const cibi = alimentiRecentiPasto(c.data, c.pasto, 8).filter(x => x.ricetta || !dentro.has(x.nome)).slice(0, 3);
  const rip = !(c.items || []).length && c.vivo ? pastoDaRipetere(c.data, c.pasto) : null;
  if (!cibi.length && !rip) return "";
  // cosa c'era: i nomi delle ricette, e per i piatti scritti a mano i loro alimenti (non «colazione»)
  const nomi = (v) => v.flatMap(p => p.ricetta ? [p.ricetta] : (p.ingredienti || []).map(i => i.nome)).join(", ").toLowerCase();
  const quando = rip ? fmtQuando(rip.data, c.data) : "";
  // in pezzi solo se tornano interi o mezzi (1 banana, 2 fette di pane); altrimenti in grammi (niente «8,3 pz» di mandorle)
  const dose = (n, g) => { const t = typeof etichettaDose === "function" ? etichettaDose(n, g) : ""; const v = parseFloat(String(t).replace(",", "."));
    return t && !/\s(g|ml)$/.test(t) && Math.abs(v * 2 - Math.round(v * 2)) > 0.05 ? `${Math.round(g)} g` : (t || `${Math.round(g)} g`); };
  return `<div class="soliti">${rip ? `<button class="rec-riga rec-ripeti" data-oggi-ripeti="${rip.data}"><span class="rec-nome">↻ Come ${quando === "ieri" ? "ieri" : esc(quando)}<small>${esc(nomi(rip.voci))} · ${Math.round(rip.kcal)} kcal</small></span><span class="rec-piu" aria-label="Aggiungi">＋</span></button>` : ""}
    ${cibi.length ? `<h4 class="rec-testa">⭐ I tuoi soliti</h4><div class="rec-lista">${cibi.map(x => {
      if (x.ricetta) return `<button class="rec-riga" data-oggi-recente="${x.data}|${x.idx}" data-rec-ricetta="${esc(x.ricetta)}"><span class="rec-nome">${esc(x.p.nPezzi > 1 ? nomeConQuantita(x.p) : nomeVisibile(x.p))}<small>ricetta · ${Math.round(x.p.kcal || 0)} kcal</small></span><span class="rec-piu" aria-label="Aggiungi">＋</span></button>`;
      return `<button class="rec-riga" data-lib-add="${esc(x.nome)}" data-lib-g="${x.g}" data-lib-fisso="1"><span class="rec-nome">${esc(x.nome)}<small>${dose(x.nome, x.g)} · ${Math.round(macroAlimento(x.nome, x.g).kcal)} kcal</small></span><span class="rec-piu" aria-label="Aggiungi">＋</span></button>`; }).join("")}</div>` : ""}</div>`;
}
function addGiorniISO(iso, n) { const d = new Date(iso + "T12:00"); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); }
function fmtQuando(iso, rispetto) {
  const g = Math.round((new Date(rispetto + "T12:00") - new Date(iso + "T12:00")) / 86400000);
  return g === 1 ? "ieri" : g > 1 ? `${g} giorni fa` : fmtData(iso);
}
// Reinserisce un pasto già mangiato (stesse quantità) con un tocco
// rif: «data|indice» per una voce sola (una ricetta dei recenti), oppure solo «data» per tutte le voci di quel pasto
function ripetiPasto(rif) {
  const c = liberoCtx;
  if (!c || !c.vivo) return;
  const [dataOrig, idx] = rif.split("|");
  const pastiOrig = (leggiDiario()[dataOrig] || {}).pasti || [];
  const voci = idx === undefined ? pastiOrig.filter(p => p.pasto === c.pasto) : [pastiOrig[+idx]].filter(Boolean);
  if (!voci.length) return;
  piattiDaAggiungere(c, voci);   // come ogni aggiunta: prima in «Da aggiungere» (quantità e porzioni si possono cambiare), poi «✓ Aggiungi»
  const inp = document.getElementById("lib-input"); if (inp) { inp.value = ""; inp.blur(); }
  if (typeof ricalcolaLibero === "function") ricalcolaLibero();
  rirenderLibero(); const sh = document.querySelector(".modal-sheet"); if (sh) sh.scrollTop = 0;
}

// -------- Suggerimenti in base a ciò che manca --------
// Quanto un pasto si discosta dalla sua quota (più basso = meglio). Rispetto alla
// giornata: le proteine in più pesano poco (in dimagrimento vanno bene) e i
// grassi del singolo pasto contano meno, perché si compensano negli altri pasti.
// proteine in più: in dimagrimento vanno bene (pesano poco); per chi mantiene o mette massa tolgono posto ai carboidrati
let _pesoProtRaw = null, _pesoProt = 0.3;
function pesoProteineInPiu() {
  const raw = localStorage.getItem("mp_profilo");
  if (raw !== _pesoProtRaw) { _pesoProtRaw = raw; let d = 15; try { const p = JSON.parse(raw) || {}; d = typeof p.deficit === "number" ? p.deficit : 15; } catch (e) {} _pesoProt = d > 0 ? 0.3 : 0.8; }
  return _pesoProt;
}
function punteggioPasto(t, T) {
  const rel = (a, b) => b > 0 ? (a - b) / b : 0;
  const p = rel(t.proteine, T.proteine);
  // se carboidrati o grassi di oggi sono già finiti (obiettivo del pasto ~0) ogni grammo in più pesa: prima non contava nulla
  const carbo = T.carboidrati >= 8 ? Math.abs(rel(t.carboidrati, T.carboidrati)) : t.carboidrati / 15;
  const grassi = T.grassi >= 3 ? Math.abs(rel(t.grassi, T.grassi)) * 0.5 : t.grassi / 8;
  return Math.abs(rel(t.kcal, T.kcal)) * 2
       + (p < 0 ? -p * 1.5 : p * pesoProteineInPiu())
       + carbo
       + grassi;
}
// I dolci proteici di casa (pancake, cinnamon rolls, banana bread, brownie) compaiono sempre tra i suggerimenti
// di colazione e spuntini, adattati alle kcal del pasto: una sola proposta per tipo (la versione che calza meglio)
const FAMIGLIE_DOLCI = [["pancake", /pancake/i], ["rolls", /cinnamon/i], ["bread", /banana bread/i], ["brownie", /brownie/i]];
const famigliaDolce = (r) => { const f = FAMIGLIE_DOLCI.find(([, re]) => re.test(r.nome)); return f ? f[0] : null; };
function dolciConsigliati(data, pasto) {
  if (!["colazione", "mattina", "spuntino", "sera"].includes(pasto)) return [];
  const T = targetResiduoPasto(data, pasto);
  if (T.kcal < 120) return [];
  const migliori = {};
  ricette.forEach(r => {
    const f = famigliaDolce(r); if (!f) return;
    if (f === "pancake" && !r.porzioni) return;
    if (ricettaEsclusa(r)) return; // i pancake di casa: quelli a porzioni (farina integrale, senza burro né zuccheri)
    const ps = porzioneSuMisura(r, T);
    const p = punteggioPasto(ps.tot, T);
    if (!migliori[f] || p < migliori[f].p) migliori[f] = { r, p, tot: ps.tot, nome: ps.nome };
  });
  return FAMIGLIE_DOLCI.map(([f]) => migliori[f]).filter(Boolean);
}
// Ricette del pasto che puoi fare con quello che hai comprato (spuntato nella lista della spesa): tutto in casa, o manca una cosa sola
function ricetteInCasa(data, pasto, n = 3) {
  const pantry = typeof leggiInCasa === "function" ? leggiInCasa() : [];
  if (!pantry.length) return [];
  const T = targetPastoDiario(data, pasto);
  if (T.kcal < 120) return [];
  const viste = new Set();
  return ricette
    .filter(r => r.pasto === pastoRicetta(pasto) && !viste.has(r.nome) && viste.add(r.nome))
    .filter(r => !ricettaEsclusa(r))
    .map(r => ({ r, a: analizzaDispensa(r._orig || r, pantry) }))
    .filter(x => x.a.matched >= 2 && x.a.mancanti.length <= 1)
    .map(x => { const ps = porzioneSuMisura(x.r, T); return { r: x.r, p: punteggioPasto(ps.tot, T) + x.a.mancanti.length * 0.6, tot: ps.tot, nome: ps.nome, mancanti: x.a.mancanti }; })
    .sort((a, b) => a.p - b.p)
    .slice(0, n);
}
const PESANTI_PRE = /Semi di|Mandorle|Noci|Nocciole|Pistacchi|Anacardi|Burro|Avocado|Frutta secca|Granola|Pancetta|Salsiccia|Formaggio|Mascarpone|Panna/;
// Ricette del ricettario che, adattate, si avvicinano di più all'obiettivo del pasto
// ricette da accompagnamento (si mangiano con qualcos'altro): restano nel ricettario, ma non si propongono come pranzo o cena
const RICETTE_ACCOMPAGNAMENTO = /^(?:pane|focaccia|focaccine|grissini|crackers|taralli|piadina|piadine)\b/i;
function ricetteConsigliate(data, pasto, n = 3, escludiIdx = null) {
  const T = escludiIdx !== null && escludiIdx !== undefined ? targetPastoDiario(data, pasto, escludiIdx) : targetResiduoPasto(data, pasto);   // aggiungendo a un pasto già scritto contano solo le kcal che restano a quel pasto
  if (T.kcal < 120) return [];
  const giaMangiate = new Set(giornoDiario(data).pasti.map(p => p.ricetta).filter(Boolean));
  const basiOggi = giornoDiario(data).pasti.map(p => rilevaBaseProt(p)).filter(Boolean);
  const viste = new Set();
  return ricette
    .filter(r => (r.pasto === pastoRicetta(pasto) || (pasto === "colazione" && r.pasto === "spuntino" && r.preworkout && preColazione(data))) && !viste.has(r.nome) && viste.add(r.nome))
    .filter((r, i, arr) => pasto === "colazione" ? !preColazione(data) || r.preworkout || !PESANTI_PRE.test(((r._orig || r).ingredienti || []).map(x => x.nome).join("|"))   // prima di allenarti: niente semi, frutta secca, burri, avocado
      : !preWorkout(data, pasto) ? (pasto === "sera" ? !r.preworkout && adattoSera(((r._orig || r).ingredienti || []).map(x => x.nome)) : pasto === "mattina" ? !r.preworkout : true) : (!arr.some(x => x.preworkout) || r.preworkout))
    .filter(r => !ricettaEsclusa(r))
    .filter(r => !((pasto === "pranzo" || pasto === "cena") && RICETTE_ACCOMPAGNAMENTO.test(r.nome)))   // pane e focacce accompagnano un piatto: non sono un pranzo o una cena da sole (4 fette di focaccia come pranzo)
    .map(r => {
      const ps = porzioneSuMisura(r, T);
      let p = punteggioPasto(ps.tot, T);
      if (giaMangiate.has(r.nome)) p += 1;
      if ((r._orig || r).ingredienti.some(i => TONNO_SCATOLA.test(i.nome))) p += [0.15, 0.5, 4][Math.min(2, tonnoUltimi7(data))];   // tonno in scatola: al massimo 2 volte a settimana (mercurio) e meglio la varietà: un po' penalizzato anche se non l'hai mangiato, molto dopo 2 volte
      if (r.base && basiOggi.includes(r.base)) p += (pasto === "pranzo" || pasto === "cena") ? 2 : 0.4; // varietà: a pranzo e a cena non la stessa proteina della giornata (pollo e pollo)
      const esagerata = ps.items.some(fonteEsagerata);   // 333 g di gamberi o 300 g di lenticchie secche in un pasto
      if (esagerata) p += 5;
      return { r, p, tot: ps.tot, nome: ps.nome, esagerata };
    })
    .sort((a, b) => a.p - b.p)
    // tra quelle "buone" (vicine alla migliore) se ne pescano n a rotazione:
    // cambiano da un giorno all'altro ma restano le stesse se riapri lo stesso pasto
    .filter((x, i, arr) => i < n || x.p <= arr[0].p + 0.75)
    .slice(0, Math.max(12, n))
    .map(x => ({ x, h: hashStr(data + pasto + x.r.nome) }))
    .sort((a, b) => a.h - b.h)
    .slice(0, n)
    .map(y => y.x)
    .sort((a, b) => a.p - b.p);
}
// In quanti giorni, negli ultimi 7 (oggi compreso), hai mangiato tonno in scatola
const TONNO_SCATOLA = /^Tonno (in scatola|sott)/;   // il tonno in scatola si limita (mercurio); il fresco no
function tonnoUltimi7(data) {
  const dati = leggiDiario(); let giorni = 0;
  for (let k = 0; k < 7; k++) {
    const dd = addGiorniISO(data, -k);
    if (((dati[dd] || {}).pasti || []).some(p => (p.ingredienti || []).some(i => TONNO_SCATOLA.test(i.nome)))) giorni++;
  }
  return giorni;
}
// Quanto tonno in scatola (g) negli ultimi 7 giorni, oggi compreso. Consigliato: al massimo 160 g a settimana (2 scatolette: il tonno in scatola italiano è per lo più pinna gialla; FDA/EPA indicano 1 porzione da ~113 g per pinna gialla/albacore e 2–3 per il light)
const TONNO_MAX_SETT_G = 160;
function grammiTonnoSettimana(data) {
  const dati = leggiDiario(); let g = 0;
  for (let k = 0; k < 7; k++) ((dati[addGiorniISO(data, -k)] || {}).pasti || []).forEach(p => (p.ingredienti || []).forEach(i => { if (TONNO_SCATOLA.test(i.nome)) g += grammiIng(i) || 0; }));
  return Math.round(g);
}
// il tonno in scatola si propone solo se resti sotto il limite settimanale (scriverlo a mano si può sempre: in quel caso compare un ⚠ sulla riga)
const tonnoOk = (data) => grammiTonnoSettimana(data) < TONNO_MAX_SETT_G;
// il tonno del pasto aperto che non è ancora nel diario: tutta la bozza, oppure le righe appena aggiunte (scritte o dette)
const tonnoNonSalvato = (c) => (c.items || []).filter(x => TONNO_SCATOLA.test(x.nome) && (c.bozza || x.nuovo)).reduce((s, x) => s + (grammiIng(x) || +x.qta || 0), 0);
// tonno in 7 giorni contando anche il pasto aperto (come l'avviso ⚠ sulla riga) e, se data, la quantità nuova di una riga:
// un consiglio «porta il tonno a 200 g» o «aggiungi tonno» si dà solo se poi resti nel consigliato (prima l'avviso diceva «troppo» e il consiglio «di più»)
function tonnoSettimanaConPasto(c, riga, nuovaQta) {
  let tot = grammiTonnoSettimana(c.data);
  tot += tonnoNonSalvato(c);
  if (riga && nuovaQta != null) { const g0 = grammiIng(riga) || +riga.qta || 0, g1 = grammiIng(Object.assign({}, riga, { qta: nuovaQta })) || nuovaQta; tot += g1 - g0; }
  return Math.round(tot);
}
const tonnoStaNelConsigliato = (c, riga, nuovaQta) => tonnoSettimanaConPasto(c, riga, nuovaQta) <= TONNO_MAX_SETT_G;
// al posto del tonno: pesce magro con le stesse proteine
function alternativeTonno(it, k) {
  const A = window.ALIMENTI || {}, tonno = A[it.nome]; if (!tonno) return [];
  return ["Merluzzo", "Nasello", "Branzino", "Orata", "Gamberi"].filter(n => A[n]).slice(0, 4)
    .map(n => ({ nome: n, g: Math.max(20, Math.round((+it.qta || grammiIng(it)) * tonno[1] / A[n][1] / 5) * 5) }));
}
// ⚠ sulla riga del tonno scritto a mano: testo di una riga, o "" se sei nei limiti
function avvisoTonnoRiga(c, it) {
  if (!c || !c.data || !it || !TONNO_SCATOLA.test(it.nome)) return "";
  let tot = grammiTonnoSettimana(c.data);
  tot += tonnoNonSalvato(c);   // quello appena scritto o detto non è ancora nel diario
  return tot > TONNO_MAX_SETT_G ? `Tonno: ${tot} g in 7 giorni · consigliati max ${TONNO_MAX_SETT_G} g` : "";
}
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// Nota di fine giornata (quando tutti i pasti sono inseriti)
// Avvisi sui macro della giornata: carboidrati o grassi oltre l'obiettivo, proteine ancora indietro
function situazioneMacro(data) {
  const T = targetData(data), m = mancaData(data), g = giornoDiario(data);
  if (!g.pasti.length) return null;
  const sopraC = -m.carboidrati > Math.max(10, T.carboidrati * 0.05);
  const sopraG = -m.grassi > Math.max(5, T.grassi * 0.1);
  const indietroP = m.proteine > Math.max(20, T.proteine * 0.2);
  const finitiC = m.carboidrati <= 5, finitiG = m.grassi <= 2;
  // proteine e carboidrati già al loro obiettivo ma calorie ancora da mangiare: sono tutte da grassi (1 g = 9 kcal)
  const raggiunti = m.proteine <= 5 && m.carboidrati <= 8 && m.kcal >= 150 && m.grassi >= 8;
  return { T, m, sopraC, sopraG, indietroP, finitiC, finitiG, raggiunti };
}
// Gli avvisi sono come notifiche: li leggi, tocchi OK e per quell'argomento non tornano più fino a domani.
// Tre argomenti: carboidrati (sia "quasi finiti" sia "oltre"), grassi, proteine. Si mostrano solo per oggi.
const leggiAvvisiVisti = () => { try { return JSON.parse(localStorage.getItem("mp_avvisi")) || {}; } catch (e) { return {}; } };
const avvisoVisto = (data, k, ora) => { const v = leggiAvvisiVisti()[data] || {}; if (k === "carbo" && v.carbo0 !== undefined) return true;
  if (v[k] === undefined) return false;
  return !(typeof ora === "number" && Math.abs(ora) > Math.abs(+v[k]) * 1.15 + 20 && k !== "ritmo");   // se la cosa peggiora di più del 15% (+20 di margine) l'avviso torna
}; // carbo0: nome usato nella versione precedente
// la giornata è "programmata" quando ci sono colazione, pranzo e cena (gli spuntini sono facoltativi)
const giornataPronta = (data) => { const f = new Set(giornoDiario(data).pasti.map(p => p.pasto)); return ["colazione", "pranzo", "cena"].every(p => f.has(p)); };
const sopraKcal = (m) => m.kcal < 0;   // qualsiasi sforamento delle calorie conta come «sopra»
// «⚠ Sopra di N kcal oggi» quando le kcal già registrate nel giorno + quelle che stai per aggiungere (kcalExtra) superano l'obiettivo: si vede mentre componi, con l'anello coperto dal pannello
function sopraGiornoHTML(data, kcalExtra) {
  try { const oltre = Math.round((+kcalExtra || 0) - mancaData(data).kcal); return oltre >= 1 ? `<span class="avv-giorno">⚠ Sopra di ${oltre} kcal${data === oggiISO() ? " oggi" : ""}</span>` : ""; } catch (e) { return ""; }
}
// Quanto di ciò che manca ci sta davvero nelle kcal rimaste (1 g di proteine o carboidrati = 4 kcal, 1 g di grassi = 9): 10 g di grassi con 68 kcal non si possono colmare
function mancantiColmabili(m) { const k = Math.max(0, m.kcal); return { proteine: Math.min(m.proteine, k / 4), carboidrati: Math.min(m.carboidrati, k / 4), grassi: Math.min(m.grassi, k / 9) }; }
function mancaGiornata(data) {   // cosa manca e cosa è sopra rispetto agli obiettivi di tutta la giornata
  const T = targetData(data), m = mancaData(data), c = mancantiColmabili(m), manca = [], sopra = [];
  if (m.proteine > 10 && c.proteine >= 6) manca.push(`${Math.round(c.proteine)} g di proteine`);
  if (m.carboidrati > 15 && c.carboidrati >= 10) manca.push(`${Math.round(c.carboidrati)} g di carboidrati`); else if (-m.carboidrati > Math.max(10, T.carboidrati * 0.05)) sopra.push(`carboidrati +${Math.round(-m.carboidrati)} g`);
  if (m.grassi > 8 && c.grassi >= 3.5) manca.push(`${Math.round(c.grassi)} g di grassi`); else if (-m.grassi > Math.max(5, T.grassi * 0.1)) sopra.push(`grassi +${Math.round(-m.grassi)} g`);
  if (sopraKcal(m)) sopra.push(`kcal +${Math.round(-m.kcal)}`);
  if (!manca.length && !sopra.length && m.kcal > 150) manca.push(`${Math.round(m.kcal)} kcal`);
  const testo = [manca.length ? `Mancano ${manca.join(" · ")}` : "", sopra.length ? `${manca.length ? "sopra: " : "Sopra: "}${sopra.join(" · ")}` : ""].filter(Boolean).join(" — ");
  // calorie a posto ma un macro molto sotto (es. grassi −13 g con le proteine oltre): non è «in linea», si propone di riequilibrare
  if (!sopra.length && !sopraKcal(m) && !(m.proteine > 10)) {
    const squil = [];   // il macro è molto sotto e le kcal rimaste ne coprirebbero meno di 6 decimi: la giornata non è davvero «in linea»
    if (m.grassi >= Math.max(8, T.grassi * 0.25) && c.grassi < m.grassi * 0.6) squil.push({ macro: "grassi", g: Math.round(m.grassi) });
    if (m.carboidrati >= Math.max(20, T.carboidrati * 0.15) && c.carboidrati < m.carboidrati * 0.6) squil.push({ macro: "carboidrati", g: Math.round(m.carboidrati) });
    if (squil.length) return { manca, sopra, squil, squilibrio: true, testo: `Calorie ok · ${squil.map(s => `${s.macro} −${s.g} g`).join(" · ")}`, m, T, ok: false };
  }
  return { manca, sopra, testo, m, T, ok: !manca.length && !sopra.length };
}
// Durante la giornata conta il totale delle kcal, non il singolo pasto: si avvisa solo quando quello che resta
// non basta più (o non permette le proteine) per i pasti ancora da fare. `m` è la situazione da dare alle mosse.
function scartoPasti(data) {
  const T = targetData(data), g = giornoDiario(data), real = mancaData(data);
  const vuoti = momentiGiorno(data).filter(p => !g.pasti.some(x => x.pasto === p) && !pastoPassato(data, p));
  if (!vuoti.length) return { m: real, voce: null };
  const quota = vuoti.reduce((s, p) => s + T.kcal * quotaPasto(data, p), 0);
  const stretto = real.kcal < quota * 0.6;                                                   // restano meno del 60% di ciò che servirebbe ai pasti che mancano
  const proteineDure = real.proteine > 15 && real.proteine * 4 > real.kcal * 0.5;            // le proteine che mancano da sole riempirebbero metà delle kcal rimaste
  const voce = stretto ? { v: real.kcal, testo: `Restano ${Math.max(0, real.kcal)} kcal per ${vuoti.length === 1 ? "l'ultimo pasto" : "gli altri pasti"}`, t: `⚠️ <b>Restano ${Math.max(0, real.kcal)} kcal</b> per ${vuoti.length === 1 ? "l'ultimo pasto" : "gli altri pasti"}` }
    : proteineDure ? { v: real.proteine, testo: `Proteine: ${real.proteine} g in ${real.kcal} kcal`, t: `💪 Proteine <b>${real.proteine} g</b> in ${real.kcal} kcal` } : null;
  const m = stretto ? Object.assign({}, real, { kcal: Math.min(-1, Math.round(real.kcal - quota)) }) : real;   // «sopra» rispetto a ciò che servirebbe: parte la modalità leggera
  return { m, voce };
}
// -------- Movimento consigliato quando sfori le kcal: camminata per poco, allenamento per tanto; un tocco = l'hai fatto, finisce tra gli sport di oggi --------
// Si reintegra la quota del Profilo (es. 80%) delle kcal bruciate: i minuti sono quelli che riportano il giorno in pari.
// l'obiettivo sale a gradini di 50 kcal: si cerca la durata più corta che porta davvero l'obiettivo sopra quanto hai mangiato
function durataPerRientro(data, id, stima, passo, eccesso) {
  const tipo = giornoDiario(data).tipo, ids = sportDelTipo(tipo), dur = durateDelTipo(tipo), ora = TIPI_GIORNATA[tipo].target.kcal;
  for (let v = Math.max(passo, stima - 2 * passo), n = 0; n < 60; v += passo, n++) {
    const d = Object.assign({}, dur, { [id]: v });
    if (TIPI_GIORNATA[chiaveTipo(ids.concat(id), d)].target.kcal - ora >= eccesso) return v;
  }
  return stima;
}
function proposteMovimento(data) {
  if (data !== oggiISO() || !sopraKcal(mancaData(data))) return [];
  const eccesso = -mancaData(data).kcal, pf = leggiProfilo(), q = (pf.recupero || 80) / 100, peso = pf.peso || 59;
  if (eccesso < 30) return [];                                   // sforo minimo: non vale la pena
  const fatti = new Set(sportDelTipo(giornoDiario(data).tipo));
  const r5 = (x) => Math.max(5, Math.round(x / 5) * 5);
  const out = [];
  // senza palestra (si fanno ovunque, anche nel weekend): ognuna con la durata massima che ha senso; le alternative sono a scelta
  const MAX = { camminata: 90, bici: 75, ballo: 40, corpolibero: 45 };   // minuti
  leggiSport().filter(sp => (MAX[sp.id] || sp.id === "corsa") && !fatti.has(sp.id)).forEach(sp => {
    if (sp.perKm) {
      const km = durataPerRientro(data, sp.id, Math.max(1, Math.round(eccesso / (peso * q) * 2) / 2), 0.5, eccesso);
      if (km <= 10) out.push({ id: sp.id, nome: sp.nome, icona: sp.icona, val: km, txt: `${fmtKm(km)} km` });
    } else {
      const min = durataPerRientro(data, sp.id, r5(eccesso / (sp.kMin * peso * q)), 5, eccesso);
      if (min <= MAX[sp.id]) out.push({ id: sp.id, nome: sp.nome, icona: sp.icona, val: min, txt: `${min}′` });
    }
  });
  const cam = leggiSport().find(sp => sp.id === "camminata");
  if (!out.length && cam && !fatti.has("camminata")) out.push({ id: "camminata", nome: cam.nome, icona: cam.icona, val: 60, txt: "60′" });   // sforo enorme: almeno un'ora di camminata, il resto si aggiusta con i pasti
  return out;
}
function camminataHTML(data) {
  const p = proposteMovimento(data);
  if (!p.length) return "";
  const eccesso = Math.round(-mancaData(data).kcal);
  const verbo = (x) => x.id === "camminata" ? `<b>Cammina ${x.txt.replace("′", " min")}</b>` : x.id === "corsa" ? `<b>Corri ${x.txt}</b>` : `<b>${esc(x.nome)} ${x.txt.replace("′", " min")}</b>`;
  return `<div class="sugg-ricette avviso-muovi">${p.map(x => `<button type="button" class="var-furbo lib-furbo" data-muovi="${x.id}:${x.val}">${x.icona} ${verbo(x)}<em>−${eccesso} kcal</em></button>`).join("")}</div>`;
}
function segnaMovimento(id, val) {
  const data = oggiISO(), g = giornoDiario(data), prima = g.tipo;
  const ids = sportDelTipo(prima), dur = durateDelTipo(prima);
  ids.push(id); dur[id] = +val;
  g.tipo = chiaveTipo(ids, dur);
  scriviGiorno(data, g);
  if (!document.getElementById("modal").hidden) closeModal();
  renderOggi();
  avviso("Movimento segnato", "Annulla", () => { const x = giornoDiario(data); x.tipo = prima; scriviGiorno(data, x); renderOggi(); });
}
function avvisiMacroHTML(data) {
  if (data < oggiISO()) return "";
  const s = situazioneMacro(data); if (!s) return "";
  const voci = [];
  const pronta = giornataPronta(data), mg = pronta ? mancaGiornata(data) : null;
  if (!pronta) {
  if (s.sopraC) voci.push({ k: "carbo", v: -s.m.carboidrati, t: `⚠️ Carboidrati <b>+${-s.m.carboidrati} g</b>` });
  else if (s.finitiC && !s.raggiunti) voci.push({ k: "carbo", v: 0, t: `🌾 Carboidrati finiti` });
  if (s.sopraG) voci.push({ k: "grassi", v: -s.m.grassi, t: `⚠️ Grassi <b>+${-s.m.grassi} g</b>` });
  if (s.raggiunti) voci.push({ k: "grassiResto", v: s.m.kcal, t: `🥑 Restano <b>${s.m.kcal} kcal</b>: grassi buoni` });
  }
  if (!pronta && sopraKcal(mancaData(data))) voci.push({ k: "manca", v: Math.round(mancaData(data).kcal), t: `⚠️ <b>Sopra di ${-mancaData(data).kcal} kcal</b>` });
  if (!pronta && !sopraKcal(mancaData(data))) { const sp = scartoPasti(data); if (sp.voce) voci.push({ k: "ritmo", v: sp.voce.v, t: sp.voce.t }); }   // durante la giornata: pasti fatti fuori quota
  if (pronta && !mg.ok) voci.push({ k: "manca", v: Math.round(mancaData(data).kcal), t: `🎯 <b>${esc(mg.testo)}</b>` });
  const PRIORITA = { manca: 0, ritmo: 1, carbo: 2, grassi: 3, grassiResto: 4 };   // un avviso alla volta: il più importante; l'informativo «carboidrati quasi finiti» (senza azione) non si mostra più
  const daMostrare = voci.filter(x => !(x.k === "carbo" && x.v === 0) && !avvisoVisto(data, x.k, x.v)).sort((p, q) => (PRIORITA[p.k] ?? 9) - (PRIORITA[q.k] ?? 9)).slice(0, 1);
  return daMostrare.length ? `<div class="oggi-avvisi">${daMostrare.map(x => (x.k === "manca" || x.k === "ritmo" || ((x.k === "carbo" || x.k === "grassi") && x.v > 0))
    ? `<p class="avviso avviso-tocca" data-avviso-cosa="${x.k}" role="button"><span>${x.t}</span><span class="avviso-freccia">›</span><button class="avviso-ok" data-avviso-ok="${x.k}" data-v="${x.v}" hidden>OK</button></p>`
    : `<p class="avviso"><span>${x.t}</span><button class="avviso-ok" data-avviso-ok="${x.k}" data-v="${x.v}">OK</button></p>`).join("")}</div>` : "";
}
// -------- "Cosa aggiungo?": dall'avviso delle proteine, idee per i prossimi pasti, e scegli tu dove metterle --------
function aggiungiAlimentoAlPasto(data, pasto, nome, grammi) {
  const g = giornoDiario(data);
  const p = { nome, pasto, passaggi: [], ingredienti: [{ nome, qta: grammi, unita: "g", lock: true, cercato: nome }] };
  aggiornaMacro(p);
  g.pasti.push(p); scriviGiorno(data, g);
  return g.pasti.length - 1;
}
function aggiungiRicettaIn(data, pasto, nomeRicetta) {
  const r = ricette.find(x => x.nome === nomeRicetta && x.pasto === pastoRicetta(pasto)) || ricette.find(x => x.nome === nomeRicetta);
  if (!r) return -1;
  const ps = porzioneSuMisura(r, targetResiduoPasto(data, pasto));
  const g = giornoDiario(data);
  const p = { nome: ps.nome, pasto, passaggi: [], ricetta: r.nome, nPezzi: ps.k, ingredienti: ps.items.map(x => ({ nome: x.nome, qta: qtaPezziInteri(x.nome, unitaDi({ nome: x.nome }), x.qta), unita: "g", lock: true, cercato: x.cercato })) };   // tortilla, piadina…: pezzi interi
  aggiornaMacro(p);
  g.pasti.push(p); scriviGiorno(data, g);
  return g.pasti.length - 1;
}
let cosaGiro = {};   // per ogni pasto, quante volte hai toccato ↻ (altre idee)
const ICONA_ALTRE = `<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M17.65 6.35A7.96 7.96 0 0 0 12 4C7.58 4 4.01 7.58 4.01 12S7.58 20 12 20c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>`;
// le mosse possibili su un pasto già scritto: quelle del "consiglio furbo" che riempiono quello che manca (mai sopra calorie e macro della giornata)
function mosseCosaAggiungere(data, p, m) {
  const T = targetData(data);
  const cm = mancantiColmabili(m), mP = m.proteine > 10 && cm.proteine >= 6, mC = m.carboidrati > 15 && cm.carboidrati >= 10, mG = m.grassi > 8 && cm.grassi >= 3.5;   // si propone solo ciò che nelle kcal rimaste si può davvero colmare
  const oC = -m.carboidrati > Math.max(10, T.carboidrati * 0.05), oG = -m.grassi > Math.max(5, T.grassi * 0.1), oK = sopraKcal(m);
  const solo = !mP && !mC && !mG && !oC && !oG && !oK;
  // utile: aggiunge ciò che manca, oppure toglie ciò che è sopra
  const utile = (d) => (mP && d.proteine >= Math.min(5, cm.proteine * 0.6)) || (mC && d.carboidrati >= Math.min(8, Math.max(3, cm.carboidrati * 0.35))) || (mG && d.grassi >= Math.min(5, cm.grassi * 0.5)) || (oC && d.carboidrati <= -6) || (oG && d.grassi <= -4) || (oK && d.kcal <= -20) || (solo && d.kcal >= 60);
  const out = [];
  const ctx = { data, pasto: p, items: [], target: () => targetPastoDiario(data, p) };
  let e = null; try { e = elencoConsigli(ctx, { kcal: 0, proteine: 0, carboidrati: 0, grassi: 0 }); } catch (er) {}
  // sforamento: alleggerire i pasti già scritti (riduci o togli) ciò che pesa di più su carboidrati, grassi e calorie, senza perdere le proteine che servono
  if (oC || oG || oK) {
    const A = window.ALIMENTI || {}, r5 = (x) => Math.round(x / 5) * 5;
    const eccesso = (d) => (oC ? Math.min(-d.carboidrati, -m.carboidrati) * 1.5 : 0) + (oG ? Math.min(-d.grassi, -m.grassi) * 3 : 0) + (oK ? Math.min(-d.kcal, -m.kcal) * 0.15 : 0) - (mP ? Math.max(0, -d.proteine) * 2.5 : Math.max(0, -d.proteine) * 0.5);
    const ridu = [];
    try { ingredientiPastoTutti(data, p).forEach(r => {
      if (!A[r.nome] || r.qta < 15) return;
      const mac = (g) => macroAlimento(r.nome, g);   // kcal 4/4/9 come nel diario
      const cur = mac(r.qta);
      let best = null;
      const eccTot = (oC ? -m.carboidrati * 1.5 : 0) + (oG ? -m.grassi * 3 : 0) + (oK ? -m.kcal * 0.15 : 0);
      const condimento = A[r.nome][3] >= 30 || r.qta < 25;   // olio, frutta secca, burro… si possono anche togliere; riso, pasta, carne si riducono soltanto
      for (const f of [0.8, 0.65, 0.5, 0.35, 0]) {
        const nuova = f ? (typeof qtaConsiglio === "function" ? qtaConsiglio(r.nome, r5(r.qta * f)) : qtaPezziInteri(r.nome, "pz", r5(r.qta * f))) : 0; if (f && (nuova < 5 || nuova >= r.qta)) continue;
        if ((f < 0.5 && f > 0 || f === 0) && !condimento) continue;
        const n = mac(nuova), d = { kcal: n.kcal - cur.kcal, proteine: n.proteine - cur.proteine, carboidrati: n.carboidrati - cur.carboidrati, grassi: n.grassi - cur.grassi };
        const kPf = A[r.nome][1] * 4 / Math.max(1, A[r.nome][0]);   // quanta parte delle calorie sono proteine: riso e pasta ne hanno poche, pollo e pesce molte
        if (!utile(d) || -d.proteine > (kPf >= 0.25 ? (mP ? 2 : Math.max(0, -m.proteine) + 3) : 10)) continue;   // togliere proteine che servono non va bene (a meno che siano poche, di riso o pasta: si recuperano altrove)
        const v = eccesso(d);
        best = { nuova, d, v, f };
        if (v >= eccTot * 0.5) break;   // la riduzione più piccola che sistema metà dello sforamento
      }
      if (best && best.v > 0) ridu.push({ r, ...best });
    }); } catch (er) {}
    ridu.sort((a, b) => b.v - a.v).forEach(x => {
      const nome = esc(x.r.nome.toLowerCase());
      out.push(x.nuova ? { key: `${p}|por|${x.r.rif[0]}|${x.r.rif[1]}|${x.nuova}`, testa: `Porta <b>${nome}</b> da ${Math.round(x.r.qta)} a <b>${x.nuova} g</b>`, d: x.d }
        : { key: `${p}|tol|${x.r.rif[0]}|${x.r.rif[1]}`, testa: `Togli <b>${nome}</b> (${Math.round(x.r.qta)} g)`, d: x.d });
    });
  }
  // verdura: nei pasti principali ci deve essere una fonte di fibre (non prima dell'allenamento), pesa pochissimo
  if (!oK && (p === "pranzo" || p === "cena") && !(typeof preWorkout === "function" && preWorkout(data, p))) {   // sopra le kcal non si aggiunge nemmeno la verdura
    const X = window.NUTRIENTI_EXTRA || {}, A2 = window.ALIMENTI || {};
    const righe = (() => { try { return ingredientiRegistrati(ctx); } catch (er) { return []; } })();
    if (righe.length && !righe.some(r => /zucchin|spinac|brocc|insalat|pomodor|carot|finocch|peperon|cetriol|rucola|asparag|fagiolin|cavol|melanzan|funghi|zucca|radicchio|bietol|cipoll|lattuga|verdur|ceci|lentic|fagioli|piselli|edamame|carciof|porri|sedano|rapa|spugnole|bimi/i.test(r.nome))) {
      const liberi = VERDURE_CONSIGLI.filter(v => A2[v] && !righe.some(r => r.nome === v));
      const n = liberi.length ? liberi[hashStr(data + p) % liberi.length] : null;
      if (n) out.push({ key: `${p}|agg|${n}|150`, testa: `Aggiungi <b>150 g di ${esc(n.toLowerCase())}</b>`, d: macroAlimento(n, 150), verdura: true });
    }
  }
  (e ? e.scelte : []).filter(a => a.tipo !== "verdura" && utile(a.d)).forEach(a => {
    if (a.tipo === "aggiungi") out.push({ key: `${p}|agg|${a.n}|${a.g}`, testa: `Aggiungi <b>${a.g} g di ${esc(a.n.toLowerCase())}</b>`, d: a.d });
    else if (a.tipo === "porta") out.push({ key: `${p}|por|${a.r.rif[0]}|${a.r.rif[1]}|${a.nuova}`, testa: `Porta <b>${esc(a.r.nome.toLowerCase())}</b> da ${Math.round(a.r.qta)} a <b>${a.nuova} g</b>`, d: a.d });
    else if (a.tipo === "cambia") out.push({ key: `${p}|cam|${a.r.rif[0]}|${a.r.rif[1]}|${a.a}|${a.g || 0}`, testa: `Cambia <b>${esc(a.r.nome.toLowerCase())}</b> (${Math.round(a.r.qta)} g) con <b>${a.g ? a.g + " g di " : ""}${esc(a.a.toLowerCase())}</b>`, d: a.d });
  });
  // macro quasi a posto ma restano kcal: piccoli completamenti (grassi per primi), mai oltre quello che resta; nel pre-workout niente grassi
  if (solo && m.kcal >= 60) out.push(...piccoliCompletamenti(data, p, m));
  return out.filter((x, i, a) => a.findIndex(y => y.key === x.key) === i);
}
// Piccoli completamenti: poche kcal da riempire (macro a posto, oppure qualche grammo di grassi/carboidrati/proteine che manca).
// Quantità piccole (anche 5 g di olio o 4 anacardi), mai oltre le kcal che restano; prima ciò che colma il macro che manca. Nel pre-workout niente grassi.
const POOL_COMPLETAMENTI = [
  ["Olio EVO", [3, 5, 8, 10], "g"], ["Anacardi", [5, 7, 9, 11, 15], "n"], ["Mandorle", [5, 7, 10, 15, 20], "n"], ["Noci", [5, 8, 10, 15], "g"], ["Avocado", [20, 30, 50], "g"],
  ["Yogurt greco 0%", [50, 100, 150], "g"], ["Albume", [50, 100], "g"], ["Fesa di tacchino", [20, 30, 50], "g"],
  ["Banana", [40, 60, 100], "g"], ["Mela", [80, 100, 150], "g"], ["Gallette di riso", [8, 16], "g"],
];
function piccoliCompletamenti(data, p, m) {
  const A = window.ALIMENTI || {}, pre = typeof preWorkout === "function" && preWorkout(data, p);
  const cm = mancantiColmabili(m), manca = { proteine: m.proteine > 4 ? cm.proteine : 0, carboidrati: m.carboidrati > 5 ? cm.carboidrati : 0, grassi: m.grassi > 2 ? cm.grassi : 0 };
  const qualcosa = manca.proteine + manca.carboidrati + manca.grassi > 0;
  const out = [];
  POOL_COMPLETAMENTI.forEach(([n0, grammi, modo]) => {
    const n = conVersione(n0);
    if (!A[n] || MAI_CONSIGLIATI.test(n)) return;
    let best = null;
    grammi.forEach(g => {
      const dd = macroAlimento(n, g);   // kcal 4/4/9 come nel diario
      if (dd.kcal < Math.min(25, m.kcal * 0.4) || dd.kcal > m.kcal + 10) return;
      if (dd.grassi > Math.max(m.grassi, 0) + 2 || dd.carboidrati > Math.max(m.carboidrati, 0) + 4 || dd.proteine > Math.max(m.proteine, 0) + 4) return;
      if (pre && dd.grassi > 3) return;
      // quanto colma ciò che manca (se manca qualcosa), altrimenti quante kcal riempie
      const v = qualcosa ? Math.min(dd.grassi, manca.grassi) * 9 + Math.min(dd.carboidrati, manca.carboidrati) * 4 + Math.min(dd.proteine, manca.proteine) * 4 : dd.kcal;
      if (qualcosa && v < 12) return;
      if (!best || v > best.v || (v === best.v && dd.kcal < best.d.kcal)) best = { g, d: dd, v };
    });
    if (!best) return;
    const pz = modo === "n" && (window.PESO_PZ || {})[n], k = pz ? Math.round(best.g / pz) : 0;
    const testa = k >= 2 ? `Aggiungi <b>${k} ${esc(n.toLowerCase())}</b> (${best.g} g)` : `Aggiungi <b>${best.g} g di ${esc(n.toLowerCase())}</b>`;
    out.push({ key: `${p}|agg|${n}|${best.g}`, testa, d: best.d, _v: best.v });
  });
  return out.sort((a, b) => b._v - a._v);
}
// i pasti ancora vuoti: ricette che ci stanno (calorie e macro che restano, quota del pasto) e riempiono quello che manca; senza ripetere base o proteina già nei pasti scritti
function ideeCosaAggiungere(data, p, m, usate, basiC, basiP) {
  const T = targetData(data), Tp = targetPastoDiario(data, p), pre = preWorkout(data, p);
  if (m.kcal < 120 || sopraKcal(m)) return [];
  const mP = m.proteine > 10, mC = m.carboidrati > 15, mG = m.grassi > 8;
  const spuntino = eSpuntino(p);
  const ci = (t) => t.kcal <= m.kcal + 15 && t.carboidrati <= m.carboidrati + 1 && t.grassi <= m.grassi + 1 && t.kcal <= Tp.kcal * 1.1 + 15 && !(pre && t.grassi > 6) && !(spuntino && t.kcal > 300);   // gli spuntini restano spuntini
  const pool = ricetteConsigliate(data, p, 14).filter(x => !ricettaEsclusa(x.r) && !usate.has(x.r.nome) && ci(x.tot));
  pool.forEach(x => { const o = x.r._orig || x.r, c = rilevaBaseCarbo(o), pr = rilevaBaseProt(o); x._pun = (mP ? x.tot.proteine : 0) + (mC && !mP ? x.tot.carboidrati : 0) + (mG && !mP && !mC ? x.tot.grassi * 2 : 0) - (c && basiC.has(c) ? 1000 : 0) - (pr && basiP.has(pr) ? 25 : 0); });
  pool.sort((a, b) => b._pun - a._pun);
  return pool.map(x => ({ key: `${p}|ric|${x.r.nome}`, testa: `<b>${esc(x.nome)}</b>`, d: x.tot, nome: x.r.nome }));
}
// Piatti fatti con singoli alimenti che stanno bene insieme: una fonte di proteine (P), una di carboidrati (C), grassi buoni (F) e verdura o frutta (V, quantità fissa).
// Le quantità si calcolano sull'obiettivo del pasto, così non si sfora.
const PIATTI_COMPOSTI = {
  colazione: [
    { P: "Yogurt greco 0%", C: "Fiocchi d'avena", F: "Mandorle", V: ["Frutti rossi", 100] },
    { P: "Yogurt greco 0%", C: "Pane integrale", F: "Noci", V: ["Banana", 100] },
    { P: "Fiocchi di latte", C: "Pane integrale", F: "Mandorle", V: ["Mela", 120] },
    { P: "Yogurt greco 0%", C: "Fiocchi d'avena", F: "Noci", V: ["Kiwi", 100] },
    // vegetariani e vegani (per chi esclude latticini, frutta secca…): restano sempre alternative
    { P: "Uova", C: "Pane integrale", F: "Avocado", V: ["Pomodoro", 100] },
    { C: "Fiocchi d'avena", F: "Semi di chia", V: ["Bevanda di avena", 200] },
    { C: "Pane integrale", F: "Hummus", V: ["Mela", 120] },
    { C: "Fiocchi d'avena", F: "Semi di zucca", V: ["Frutti rossi", 100] },
    // senza glutine (niente pane né avena)
    { P: "Yogurt greco 0%", C: "Gallette di riso", F: "Mandorle", V: ["Frutti rossi", 100] },
    { P: "Uova", C: "Gallette di riso", F: "Avocado", V: ["Pomodoro", 100] },
    { C: "Gallette di riso", F: "Avocado", V: ["Banana", 100] },
    { C: "Banana", F: "Semi di chia", V: ["Bevanda di riso", 200] },
    // vegani con una fonte di proteine (anche senza glutine)
    { P: "Yogurt di soia", C: "Banana", F: "Semi di chia", V: ["Frutti rossi", 100] },
    { P: "Yogurt di soia", C: "Gallette di riso", F: "Semi di zucca" },
    { P: "Yogurt di soia", C: "Fiocchi d'avena", F: "Noci", V: ["Frutti rossi", 100] },
    { P: "Yogurt di soia", C: "Fiocchi d'avena", F: "Semi di chia", V: ["Bevanda di soia", 200] },   // porridge proteico vegano
    // vegani anche senza soia (niente yogurt di soia, tofu, edamame, bevanda di soia)
    { C: "Fiocchi d'avena", F: "Semi di chia", V: ["Bevanda di avena", 200] },
    { C: "Banana", F: "Burro di mandorle", V: ["Bevanda di riso", 200] },
    { C: "Gallette di riso", F: "Burro di mandorle", V: ["Frutti rossi", 100] },
    // senza latticini ma non vegani: salate all'italiana e con gli albumi (prima restava solo il tofu)
    { P: "Bresaola", C: "Pane integrale", F: "Avocado", V: ["Pomodoro", 100] },
    { P: "Fesa di tacchino", C: "Pane integrale", F: "Olio EVO", V: ["Pomodoro", 100] },
    { P: "Albume", C: "Fiocchi d'avena", F: "Mandorle", V: ["Banana", 100] },   // pancake di albumi e avena
    { P: "Albume", C: "Pane integrale", F: "Avocado", V: ["Spinaci", 80] },      // omelette di albumi con pane
    // senza glutine: anche fette di mais e pane salato con bresaola
    { P: "Bresaola", C: "Gallette di mais", F: "Avocado", V: ["Pomodoro", 100] },
    { P: "Yogurt greco 0%", C: "Gallette di mais", F: "Noci", V: ["Banana", 100] },
    { P: "Skyr", C: "Gallette di riso", F: "Semi di chia", V: ["Mela", 150] },
  ],
  spuntino: [
    { P: "Yogurt greco 0%", C: "Banana", F: "Mandorle" },
    { P: "Yogurt greco 0%", C: "Mela", F: "Noci" },
    { P: "Fiocchi di latte", C: "Gallette di riso", F: "Mandorle" },
    { C: "Banana", F: "Semi di zucca" },
    { C: "Pane integrale", F: "Hummus" },
    { C: "Mela", F: "Semi di zucca" },
    { P: "Yogurt di soia", C: "Mela" },
    { P: "Edamame", C: "Gallette di riso" },
    // vegani e senza glutine: più scelta (prima giravano solo banana ed edamame)
    { P: "Yogurt di soia", C: "Gallette di mais", F: "Burro di mandorle" },
    { P: "Yogurt di soia", C: "Pera", F: "Noci" },
    { P: "Yogurt di soia", C: "Banana", V: ["Bevanda di soia", 200] },   // frullato proteico vegano
    { P: "Edamame", C: "Mela", F: "Mandorle" },
    { P: "Yogurt di soia", C: "Datteri", F: "Mandorle", V: ["Frutti rossi", 80] },
    // vegani senza soia
    { C: "Banana", V: ["Bevanda di avena", 200] },
    { C: "Mela", F: "Mandorle" },
    { P: "Hummus", C: "Gallette di riso", V: ["Carote", 100] },
    { C: "Pera", F: "Mandorle" },
  ],
  pre: [   // prima dell'allenamento: niente grassi né fibre
    { P: "Yogurt greco 0%", C: "Banana" },
    { P: "Yogurt greco 0%", C: "Gallette di riso", V: ["Miele", 10] },
    { P: "Fiocchi di latte", C: "Pane bianco" },
    { C: "Banana" },
    { C: "Gallette di riso", V: ["Marmellata", 20] },
    { C: "Datteri" },
    // con proteine anche per chi è vegano (e senza glutine)
    { C: "Banana", V: ["Bevanda di soia", 250] },
    { P: "Yogurt di soia", C: "Gallette di riso", V: ["Marmellata", 15] },
    { P: "Yogurt di soia", C: "Banana" },
  ],
  principale: [
    { P: "Petto di pollo", C: "Riso integrale cotto", F: "Olio EVO", V: ["Zucchine", 200] },
    { P: "Fesa di tacchino", C: "Patate lesse", F: "Olio EVO", V: ["Spinaci", 200] },
    { P: "Merluzzo", C: "Quinoa cotta", F: "Olio EVO", V: ["Broccoli", 200] },
    { P: "Nasello", C: "Couscous cotto", F: "Avocado", V: ["Insalata", 100] },
    { P: "Gamberi", C: "Riso basmati cotto", F: "Olio EVO", V: ["Fagiolini", 200] },
    { P: "Tofu", C: "Quinoa cotta", F: "Olio EVO", V: ["Zucchine", 200] },
    { P: "Petto di pollo", C: "Patate lesse", F: "Avocado", V: ["Insalata", 100] },
    { P: "Merluzzo", C: "Riso basmati cotto", F: "Olio EVO", V: ["Pomodoro", 150] },
    { P: "Uova", C: "Patate lesse", F: "Olio EVO", V: ["Spinaci", 200] },
    { P: "Lenticchie cotte", C: "Riso basmati cotto", F: "Olio EVO", V: ["Zucchine", 200] },
    { P: "Ceci cotti", C: "Quinoa cotta", F: "Olio EVO", V: ["Spinaci", 200] },
    { P: "Fagioli cannellini cotti", C: "Patate lesse", F: "Olio EVO", V: ["Broccoli", 200] },
    { P: "Seitan", C: "Riso basmati cotto", F: "Olio EVO", V: ["Fagiolini", 200] },
    { P: "Tempeh", C: "Patate lesse", F: "Olio EVO", V: ["Zucchine", 200] },
    // altri piatti di legumi e vegetali: chi è vegano non mangia lo stesso piatto ogni giorno
    { C: "Pasta di legumi cotta", F: "Olio EVO", V: ["Zucchine", 200] },   // è un carboidrato (con molte proteine): la porzione segue la quota del pasto
    { P: "Fagioli borlotti cotti", C: "Riso integrale cotto", F: "Olio EVO", V: ["Cavolo nero", 150] },
    { P: "Edamame", C: "Riso basmati cotto", F: "Olio EVO", V: ["Carote", 150] },
    { P: "Tofu", C: "Patata dolce", F: "Olio EVO", V: ["Broccoli", 200] },
    { P: "Lenticchie cotte", C: "Patate lesse", F: "Olio EVO", V: ["Spinaci", 200] },
    { P: "Fagioli rossi", C: "Quinoa cotta", F: "Avocado", V: ["Peperoni", 150] },
    { P: "Ceci cotti", C: "Riso integrale cotto", F: "Olio EVO", V: ["Cavolfiore", 200] },
  ],
};
// quantità massime sensate dei carboidrati nei piatti composti (niente «9 gallette» o mezzo chilo di pane)
const GRAMMI_MAX_CARBO = { "Gallette di riso": 45, "Gallette di mais": 45, "Gallette di quinoa": 45, "Gallette di grano saraceno": 45,   // 5 gallette: senza pane né avena (celiaci) la colazione deve poter crescere
  "Pane integrale": 120, "Pane bianco": 120, "Pane di segale": 120,
  "Banana": 200, "Mela": 250, "Datteri": 60, "Fiocchi d'avena": 90, "Riso integrale cotto": 300, "Riso basmati cotto": 300, "Quinoa cotta": 300, "Couscous cotto": 300, "Patate lesse": 450, "Pasta di legumi cotta": 330 };
function piattoComposto(data, pasto, T, scarta = () => false, giro = 0, usi = () => 0) {   // usi(base): quante volte quel piatto è già nella settimana
  const A = window.ALIMENTI || {};
  const pre = preWorkout(data, pasto);
  const chiave = pasto === "principale" ? "principale" : pre ? "pre" : (pasto === "pranzo" || pasto === "cena") ? "principale" : pasto === "colazione" ? "colazione" : "spuntino";
  const lista0 = PIATTI_COMPOSTI[chiave].map(t => Object.assign({}, t, { P: t.P && conVersione(t.P), C: t.C && conVersione(t.C), F: t.F && conVersione(t.F) })).filter(t => !scarta(t) && [t.P, t.C, t.F, t.V && t.V[0]].filter(Boolean).every(n => A[n] && !(typeof alimentoEscluso === "function" && alimentoEscluso(n))));
  const leggeri = pasto === "sera" ? lista0.filter(t => adattoSera([t.P, t.C, t.F, t.V && t.V[0]].filter(Boolean))) : lista0, lista = leggeri.length ? leggeri : lista0;   // dopo cena: solo quelli leggeri, se ce ne sono
  if (!lista.length) return null;
  const costruisci = (t) => {
    const per = (n, g, i) => A[n][i] * g / 100;
    let gp = 0, gc = 0, gf = 0;
    const PZc = window.PESO_PZ || {}, aPz = (n) => n && PZc[n] >= 60 && (!window.pzPredefinito || window.pzPredefinito(n));
    const mezzi = (n, g) => aPz(n) ? Math.max(0.5, Math.round(g / PZc[n] * 2) / 2) * PZc[n] : g;   // frutta a pezzi: 1 mela, ½ banana (niente 150 g di mela poi arrotondati)
    let gv = t.V ? mezzi(t.V[0], t.V[1]) : 0;
    const altro = (i, esclusi) => (t.V ? per(t.V[0], gv, i) : 0) + [["P", gp], ["C", gc], ["F", gf]].filter(([k]) => k !== esclusi && t[k]).reduce((a, [k, g]) => a + per(t[k], g, i), 0);
    const maxP = (typeof GRAMMI_MAX_FONTI !== "undefined" ? GRAMMI_MAX_FONTI : {})[t.P] || 250;
    for (let k = 0; k < 25; k++) {
      gp = t.P ? Math.max(0, Math.min(maxP, (T.proteine - altro(1, "P")) / (A[t.P][1] / 100))) : 0;   // senza fonte di proteine (spuntini vegani): solo carboidrati e grassi
      gc = t.C ? Math.max(0, Math.min(GRAMMI_MAX_CARBO[t.C] || 300, (T.carboidrati - altro(2, "C")) / (A[t.C][2] / 100))) : 0;
      gf = t.F ? Math.max(0, (T.grassi - altro(3, "F")) / (A[t.F][3] / 100)) : 0;
    }
    const r5 = (x) => Math.round(x / 5) * 5;
    const maxF = { "Avocado": 80, "Olio EVO": 20, "Mandorle": 30, "Noci": 30 };
    gp = r5(gp); gc = Math.min(r5(gc), GRAMMI_MAX_CARBO[t.C] || 300); gf = t.F ? Math.min(Math.floor(gf / 5) * 5, maxF[t.F] || 30) : 0;
    if (aPz(t.C) && gc > 0) { gc = Math.floor(gc / PZc[t.C] * 2) / 2 * PZc[t.C]; if (gc < PZc[t.C] / 2) gc = PZc[t.C] / 2; }   // banana come carboidrato: a mezzi pezzi
    if (gc < (chiave === "principale" ? 50 : 20)) gc = 0;   // pochi carboidrati da aggiungere: bastano quelli della frutta e del resto (niente «20 g di patate» nel piatto)
    const righe = () => [[t.P, gp], [t.C, gc], [t.F, gf], t.V ? [t.V[0], gv] : [null, 0]].filter(([n, g]) => n && g > 0);   // la frutta con la dose a pezzi (gv), non quella scritta nel modello
    const tot = () => righe().reduce((a, [n, g]) => ({ kcal: a.kcal + per(n, g, 0), proteine: a.proteine + per(n, g, 1), carboidrati: a.carboidrati + per(n, g, 2), grassi: a.grassi + per(n, g, 3) }), { kcal: 0, proteine: 0, carboidrati: 0, grassi: 0 });
    for (let k = 0; k < 20 && tot().kcal > T.kcal + 30 && gc >= 10; k++) gc -= 5;   // l'arrotondamento non deve far sforare
    for (let k = 0; k < 20 && tot().grassi > T.grassi + 0.5 && gf >= 5; k++) gf -= 5;
    // pre-workout: anche la parte fissa (es. 250 ml di bevanda di soia, 4,5 g di grassi) cala a passi finché i grassi stanno nel 25% del pasto, fino a metà dose.
    // Prima dell'allenamento contano i carboidrati; le poche proteine in meno passano agli altri pasti
    if (pre && t.V && !aPz(t.V[0])) { const passo = Math.max(5, Math.round(t.V[1] * 0.2 / 5) * 5); const gMax = () => Math.min(T.grassi + 0.5, grassiMaxPre(tot().proteine, tot().carboidrati) + 0.3); for (let k = 0; k < 10 && tot().grassi > gMax() && gv - passo >= t.V[1] / 2; k++) gv -= passo; }
    // …e lo stesso per una fonte di proteine grassa (yogurt di soia: 250 g fanno 6 g di grassi): cala di 10 g alla volta, mai sotto 40 g
    if (pre && t.P && grassoPerPre(t.P)) { const gMaxP = () => Math.min(T.grassi + 0.5, grassiMaxPre(tot().proteine, tot().carboidrati) + 0.3); for (let k = 0; k < 25 && tot().grassi > gMaxP() && gp - 10 >= 40; k++) gp -= 10; }
    if (t.P && gp < (/in polvere/.test(t.P) ? 15 : 40)) return null;   // senza una porzione sensata di proteine non è un piatto (le polveri: bastano 15 g)
    if (!t.P && gc <= 0 && gf <= 0) return null;
    const tt = tot(), sopra = Math.max(0, tt.grassi - T.grassi) * 3 + Math.max(0, tt.carboidrati - T.carboidrati) * 1.5 + Math.max(0, tt.kcal - T.kcal - 30) * 0.15;
    const x = { nome: "", composto: t.P || t.C, pasto: pasto === "principale" ? "pranzo" : pasto, passaggi: [], ingredienti: righe().map(([n, g]) => ({ nome: n, qta: g, unita: "g", lock: true, cercato: n })) };
    rinominaLibero(x);
    return { piatto: x, tot: tt, base: t.P || t.C, sopra };
  };
  // il primo abbinamento (a rotazione) che sta dentro i limiti; se nessuno ci sta, quello che sfora meno
  const n0 = (hashStr(data + pasto) + giro) % lista.length;
  const abit = alimentiAbituali(), conosco = abit.giorni >= 3;   // con qualche giorno scritto: prima gli abbinamenti con i cibi che mangi di solito
  // un piatto già usato in settimana pesa come uno che sfora un po': così si alternano (es. legumi diversi a pranzo)
  let migliore = null;
  for (let k = 0; k < lista.length; k++) {
    const t = lista[(n0 + k) % lista.length], c = costruisci(t);
    if (!c) continue;
    // proteine che il piatto lascia mancare rispetto al suo obiettivo: pesano molto, soprattutto a pranzo e cena. Meglio ripetere il pollo una terza volta in settimana che una cena di sole zucchine
    const u = usi(c.base);   // già usato in settimana: dalla terza volta solo se non c'è proprio altro
    // la colazione si può ripetere più spesso di un pranzo (molti mangiano sempre la stessa), ma un piatto troppo piccolo è sbagliato comunque
    const rip = chiave === "principale" ? (u >= 2 ? 5 + u : 1.2 * u) : (u >= 3 ? 3 + u : 0.6 * u);
    const piccolo = T.kcal > 0 ? Math.max(0, T.kcal * 0.85 - c.tot.kcal) / T.kcal * 4 : 0;   // sotto l'85% della quota: «chia e bevanda di riso» non è una colazione
    const saleC = typeof extraDa === "function" ? extraDa(c.piatto.ingredienti).sale : 0, qT = targetData(data).kcal > 0 ? T.kcal / targetData(data).kcal : 0.3;
    c.voto = c.sopra + rip + piccolo + (T.proteine > 0 ? Math.max(0, T.proteine - c.tot.proteine) / T.proteine * (chiave === "principale" ? 10 : 3) : 0) + Math.max(0, saleC - LIMITI_EXTRA.sale * qT) * 3;   // bresaola, salumi: il sale conta anche qui
    if (conosco) c.voto -= 0.25 * [t.P, t.C, t.V && t.V[0]].filter(n => n && (abit.set.has(n) || abit.set.has(n.toLowerCase()))).length;
    if (c.voto <= 0.3) return c;
    if (!migliore || c.voto < migliore.voto) migliore = c;
  }
  return migliore;
}
// la ricetta ci sta se non fa sforare grassi, carboidrati e calorie di quello che resta (e dà proteine a sufficienza)
function ricettaCi(tot, T, rem, stretto) {
  const [g, c, k] = stretto ? [0.5, 1, 30] : [3, 8, 45];   // con la tolleranza larga il ritocco finale delle dosi rimette tutto nei valori
  return tot.grassi <= Math.min(T.grassi, rem.grassi) + g && tot.carboidrati <= Math.min(T.carboidrati, rem.carboidrati) + c
    && tot.kcal <= Math.min(T.kcal, rem.kcal) + k && (T.proteine < 8 || tot.proteine >= T.proteine * 0.9);
}
// Controllo finale: un giorno compilato non deve mai sforare grassi, carboidrati e calorie. Se succede, si ritoccano di poco (al massimo 20%) le dosi dei pasti appena compilati
function rifinisciGiorno(data, slot) {
  const A = window.ALIMENTI || {};
  const sfora = () => { const m = mancaData(data); return m.grassi < 0 || m.carboidrati < 0 || m.kcal < -KCAL_EXTRA; };
  const eccesso = () => { const m = mancaData(data); return Math.max(0, -m.grassi) * 3 + Math.max(0, -m.carboidrati) * 1.5 + Math.max(0, -m.kcal - KCAL_EXTRA) * 0.15; };
  const orig = new Map();
  for (let giro = 0; giro < 60 && sfora(); giro++) {
    const g = giornoDiario(data), prima = eccesso();
    let best = null;
    g.pasti.forEach((p, pi) => { if (!(slot.has(p.pasto) && p.auto)) return;
      (p.ingredienti || []).forEach((ing, ii) => {
        const a = A[ing.nome]; if (!a || ing.unita === "q.b." || !(ing.qta > 0)) return;
        const k = pi + "|" + ii, base = orig.get(k) || ing.qta;
        const PZr = window.PESO_PZ || {}, frutto = ing.unita === "g" && PZr[ing.nome] >= 60 && (!window.pzPredefinito || window.pzPredefinito(ing.nome));
        const passo = frutto ? PZr[ing.nome] / 2 : a[3] >= 30 ? 2 : (ing.unita === "pz" ? 1 : 5);   // la frutta a pezzi si toglie a mezzi pezzi (resta 1 mela o ½ mela, mai 144 g)
        if ((frutto ? ing.qta - passo < PZr[ing.nome] / 2 - 1 : ing.qta - passo < base * 0.75) || ing.qta - passo < 0) return;
        const prova = JSON.parse(JSON.stringify(g)); prova.pasti[pi].ingredienti[ii].qta = ing.qta - passo; aggiornaMacro(prova.pasti[pi]);
        const gg = leggiDiario(); const salvato = gg[data]; gg[data] = prova; salvaDiario(gg);
        const dopo = eccesso(), perso = Math.max(0, (a[1] * (passo / 100)) * (ing.unita === "pz" ? (window.PESO_PZ || {})[ing.nome] || 1 : 1));
        gg[data] = salvato; salvaDiario(gg);
        const v = (prima - dopo) - perso * (a[1] >= 15 ? 2 : 0.3) - (frutto ? 8 : 0);   // le fonti di proteine si toccano per ultime; la frutta solo se non c'è altro
        if (prima - dopo > 0 && (!best || v > best.v)) best = { pi, ii, k, base, v, nuova: ing.qta - passo };
      });
    });
    if (!best) break;
    orig.set(best.k, best.base);
    g.pasti[best.pi].ingredienti[best.ii].qta = best.nuova; aggiornaMacro(g.pasti[best.pi]);
    scriviGiorno(data, g);
  }
}
const KCAL_EXTRA = 0;   // niente sforamenti: ogni kcal sopra viene segnalata (prima si tollerava +50 per arrivare alle proteine)
// Le proteine hanno la precedenza: se mancano, si alza una fonte magra già presente o se ne aggiunge una (skyr negli spuntini, albume ai pasti), senza far sforare grassi e carboidrati
// il primo alimento della lista che esiste e che non hai escluso (es. yogurt greco → yogurt di soia per chi è vegana)
const conVersione = (n) => typeof versioneConsentita === "function" ? versioneConsentita(n) : n;   // senza lattosio: yogurt greco 0% → yogurt greco 0% senza lattosio
const primoNonEscluso = (lista) => lista.map(conVersione).find(n => (window.ALIMENTI || {})[n] && !(typeof alimentoEscluso === "function" && alimentoEscluso(n)));
function completaProteine(data, slot) {
  const A = window.ALIMENTI || {}, MAX = typeof GRAMMI_MAX_FONTI !== "undefined" ? GRAMMI_MAX_FONTI : {};
  const ok = (tg = 0, tc = 0) => { const m = mancaData(data); return m.grassi >= -tg && m.carboidrati >= -tc && m.kcal >= -KCAL_EXTRA; };
  const prova = (modifica, tg, tc) => {
    const g = giornoDiario(data), copia = JSON.parse(JSON.stringify(g));
    if (!modifica(g)) return false;
    g.pasti.forEach(p => aggiornaMacro(p)); scriviGiorno(data, g);
    if (ok(tg, tc)) return true;
    scriviGiorno(data, copia); return false;   // sforava: si torna indietro
  };
  const cEscl = typeof categorieEscluse === "function" ? categorieEscluse() : new Set(), senzaLatteUova = cEscl.has("latticini") || cEscl.has("uova");
  // fonte magra: pollo, pesce, tacchino… ma anche albume, yogurt greco 0% e skyr (poche kcal, quasi solo proteine)
  const magra = (a) => a && a[3] <= 4 && (a[1] >= 15 || (a[1] >= 9 && a[1] * 4 >= a[0] * 0.6));
  const baseCarbo = new Map();   // dose di partenza delle basi di carboidrati calate al punto 5
  for (let giro = 0; giro < 40 && mancaData(data).proteine > 2; giro++) {
    const fatto =
      // 1) una fonte magra già nel piatto: qualche grammo in più (prima mancavano 15-20 g di proteine quando albume e yogurt c'erano già in tutti i pasti)
      prova(g => { for (const p of g.pasti) { if (!(slot.has(p.pasto) && p.auto)) continue; for (const i of p.ingredienti || []) { const a = A[i.nome];
        if (magra(a) && i.unita === "g" && i.qta + 10 <= (MAX[i.nome] || 250)) { i.qta += 10; return true; } } } return false; })
      // 2) yogurt greco in uno spuntino o a colazione (prima dell'allenamento solo se povero di grassi: niente yogurt di soia o edamame)
      || prova(g => { const n = primoNonEscluso(["Yogurt greco 0%", "Skyr", "Yogurt di soia", "Edamame"]); if (!n) return false; const p = g.pasti.find(x => slot.has(x.pasto) && x.auto && ["spuntino", "mattina", "sera", "colazione"].includes(x.pasto) && !(x.ingredienti || []).some(i => i.nome === n) && !(preWorkout(data, x.pasto) && grassoPerPre(n))); if (!p) return false; p.ingredienti.push({ nome: n, qta: 50, unita: "g", lock: true, cercato: n }); return true; })
      // 3) albume a pranzo o a cena
      || prova(g => { const n = primoNonEscluso(["Albume", "Tofu", "Lenticchie cotte"]); if (!n) return false; const p = g.pasti.find(x => slot.has(x.pasto) && x.auto && ["cena", "pranzo"].includes(x.pasto) && !(x.ingredienti || []).some(i => i.nome === n)); if (!p) return false; p.ingredienti.push({ nome: n, qta: n === "Lenticchie cotte" ? 80 : 60, unita: "g", lock: true, cercato: n }); return true; })
      // 4) senza latticini o senza uova (vegani, intolleranti): proteine in polvere a colazione o in uno spuntino (20 g, al massimo 30).
      //    Le proteine vegetali in polvere solo a chi non mangia soia (con la soia bastano yogurt e bevanda di soia)
      || (senzaLatteUova && prova(g => { const n = primoNonEscluso(cEscl.has("soia") ? ["Proteine in polvere", "Proteine vegetali in polvere"] : ["Proteine in polvere"]); if (!n) return false;
        // al massimo 2 porzioni (30 g l'una) in un giorno, e solo i grammi che servono (le proteine non devono andare oltre)
        const usati = g.pasti.flatMap(p => p.ingredienti || []).filter(x => x.nome === n), tot = usati.reduce((t, x) => t + x.qta, 0), gap = mancaData(data).proteine;
        if (gap < 6 || tot >= 60) return false;
        const qta = Math.max(10, Math.min(20, 60 - tot, Math.round(gap / (A[n][1] / 100) / 5) * 5));
        for (const p of g.pasti) { if (!(slot.has(p.pasto) && p.auto && ["colazione", "mattina", "spuntino", "sera"].includes(p.pasto))) continue;
          const i = (p.ingredienti || []).find(x => x.nome === n);
          if (!i && usati.length >= 2) continue;
          const piu = Math.min(10, qta);
          const fatto = !i ? (p.ingredienti.push({ nome: n, qta, unita: "g", lock: true, cercato: n }), true) : i.qta + piu <= 30 ? (i.qta += piu, true) : false;
          if (!fatto) continue;
          // per fargli posto: un po' meno della base di carboidrati più grande della giornata (riso, patate, avena…)
          let cb = null; g.pasti.forEach(q => { if (!(slot.has(q.pasto) && q.auto)) return; (q.ingredienti || []).forEach(x => { const a = A[x.nome]; if (a && a[2] >= 15 && x.unita === "g" && x.qta >= 80 && (!cb || x.qta * a[2] > cb.qta * A[cb.nome][2])) cb = x; }); });
          if (cb) cb.qta -= 10;
          return true; }
        return false; }, 1.5, 2))
      // 5) carboidrati (o calorie) già al completo: la fonte magra cresce e cala un po' la base di carboidrati più grande (riso, pasta, pane, gallette…),
      //    mai sotto metà della dose di partenza (prima, chi è vegano o ha poche calorie restava con 15-20 g di proteine in meno)
      //    Se nel giorno non c'è nessuna fonte magra (es. vegani con legumi ed edamame), se ne aggiunge una a pranzo o a cena: albume, o seitan per chi non mangia uova
      || prova(g => { const m = mancaData(data);
        let src = null; for (const p of g.pasti) { if (!(slot.has(p.pasto) && p.auto)) continue; for (const i of p.ingredienti || []) { if (magra(A[i.nome]) && i.unita === "g" && i.qta + 10 <= (MAX[i.nome] || 250)) { src = i; break; } } if (src) break; }
        let piu = 10;
        if (!src) { const n = primoNonEscluso(["Albume", "Seitan", "Fesa di tacchino"]), pp = n && g.pasti.find(x => slot.has(x.pasto) && x.auto && (x.pasto === "pranzo" || x.pasto === "cena") && !(x.ingredienti || []).some(i => i.nome === n));
          if (!pp) return false; src = { nome: n, qta: 0, unita: "g", lock: true, cercato: n }; pp.ingredienti.push(src); piu = 40; }
        const a = A[src.nome], dC = a[2] * piu / 100, dK = a[0] * piu / 100;
        let cb = null, kcb = ""; g.pasti.forEach((q, qi) => { if (!(slot.has(q.pasto) && q.auto)) return; (q.ingredienti || []).forEach((x, xi) => { const b = A[x.nome], k = qi + "|" + xi + "|" + x.nome; if (!b || x === src || x.unita !== "g" || b[2] < 15 || b[1] * 4 >= b[0] * 0.3 || b[3] >= 10) return;
          if (x.qta - 5 < (baseCarbo.get(k) || x.qta) * 0.5) return; if (!cb || x.qta * b[2] > cb.qta * A[cb.nome][2]) { cb = x; kcb = k; } }); });
        if (!cb) return false;
        const b = A[cb.nome], togli = Math.max(5, Math.ceil(Math.max((dC - Math.max(0, m.carboidrati)) / (b[2] / 100), (dK - Math.max(0, m.kcal)) / (b[0] / 100)) / 5) * 5);
        if (cb.qta - togli < (baseCarbo.get(kcb) || cb.qta) * 0.5) return false;
        if (!baseCarbo.has(kcb)) baseCarbo.set(kcb, cb.qta);
        src.qta += piu; cb.qta -= togli; return true; }, Math.max(0, -mancaData(data).grassi) + 1, Math.max(0, -mancaData(data).carboidrati) + 0.5);   // non peggiora la giornata di più di 1 g di grassi
    if (!fatto) break;
  }
}
// Quando cambia l'obiettivo di un giorno (calorie spostate, allenamento diverso, recupero) i pasti compilati dall'app si adattano:
// si ritoccano di poco le dosi (carboidrati e grassi mai oltre l'obiettivo, proteine prima di tutto); i piatti restano gli stessi
function ingrandisciGiorno(data, slot, largo, soloCarbo = false) {   // soloCarbo: crescono solo riso, pane, pasta, patate… (dal riequilibrio dei carboidrati: niente olio rimesso)   // largo: «Compila» può alzare di più i carboidrati di pranzo e cena quando ne mancano tanti (es. senza glutine)
  const A = window.ALIMENTI || {}, PZ = window.PESO_PZ || {};
  // grassi: se le ricette li hanno già portati un po' sopra, riso, pane e frutta possono aggiungerne al massimo 1,5 g (prima si bloccava tutto e mancavano i carboidrati)
  const gMin = Math.min(0, mancaData(data).grassi) - 1.5;
  const ok = () => { const m = mancaData(data); return m.grassi >= gMin && m.carboidrati >= 0 && m.kcal >= -KCAL_EXTRA; };
  const orig = new Map(), bloccati = new Set(), fCarbo = Math.max(1, Math.min(1.5, targetData(data).kcal / 2200));   // chi mangia 3000 kcal: porzioni di riso e pane più grandi
  for (let giro = 0; giro < 90; giro++) {
    const m = mancaData(data);
    if (m.carboidrati <= 3 && m.grassi <= 2 && m.kcal <= 40) break;
    const g = giornoDiario(data); let best = null;
    // prima crescono i pasti rimasti sotto la loro quota (es. il pre-workout o la colazione piccola), poi gli altri
    const Tk = targetData(data).kcal, kcalDi = (sl) => g.pasti.filter(x => x.pasto === sl).reduce((s, x) => s + (+x.kcal || 0), 0);
    const pesoPasto = (sl) => { const q = quotaPasto(data, sl) * Tk; if (!(q > 0)) return 1; const r = kcalDi(sl) / q; return r < 0.9 ? 1.6 : r > 1.1 ? 0.6 : 1; };
    g.pasti.forEach((p, pi) => { if (!(slot.has(p.pasto) && p.auto) || pastoPassato(data, p.pasto)) return;
      { const qMax = quotaPasto(data, p.pasto) * Tk * TETTO_PASTI_SALTATI; if (qMax > 0 && kcalDi(p.pasto) >= qMax) return; }   // nessun pasto oltre il 130% della sua parte (con colazione e spuntino saltati il pranzo arrivava a 1500 kcal)
      const wp = pesoPasto(p.pasto);
      (p.ingredienti || []).forEach((ing, ii) => {
        const a = A[ing.nome], k = pi + "|" + ii; if (!a || ing.unita === "q.b." || !(ing.qta > 0) || bloccati.has(k)) return;
        if (soloCarbo && !(a[2] >= 12 && a[2] * 4 >= a[0] * 0.5 && a[3] < 10)) return;   // solo fonti di carboidrati vere (non olio, frutta secca, formaggi)
        if (grassoPerPre(ing.nome) && preWorkout(data, p.pasto)) return;   // prima dell'allenamento crescono banana, gallette, riso… non la bevanda di soia o le mandorle
        if (ing.unita === "g" && (PZ[ing.nome] || 0) >= 60 && (!window.pzPredefinito || window.pzPredefinito(ing.nome))) return;   // frutta a pezzi: resta intera o mezza (niente «1,4 banane»)
        const base = orig.get(k) || ing.qta, passo = a[3] >= 30 ? 2 : ing.unita === "pz" ? 0.5 : 5;
        const tetto = largo && m.carboidrati > 30 && a[2] >= 20 && (p.pasto === "pranzo" || p.pasto === "cena") ? 1.6 : 1.35;
        if (ing.qta + passo > base * tetto) return;
        const grDopo = (ing.qta + passo) * (ing.unita === "pz" ? (PZ[ing.nome] || 0) : 1); if (GRAMMI_MAX_CARBO[ing.nome] && grDopo > GRAMMI_MAX_CARBO[ing.nome] * fCarbo) return;   // pane e gallette restano porzioni sensate
        if (ing.unita === "g" && fonteEsagerata({ nome: ing.nome, qta: ing.qta + passo })) return;
        const gr = ing.unita === "pz" ? passo * (PZ[ing.nome] || 0) : passo, dC = a[2] * gr / 100, dG = a[3] * gr / 100, dK = a[0] * gr / 100;
        const v = ((m.carboidrati > 3 ? dC : 0) + (m.grassi > 2 ? dG * 2 : 0) + (m.kcal > 40 ? dK * 0.05 : 0)) * wp;
        if (v > 0 && (!best || v > best.v)) best = { pi, ii, k, base, passo, v };
      });
    });
    if (!best) break;
    const copia = JSON.parse(JSON.stringify(g)), ing = g.pasti[best.pi].ingredienti[best.ii];
    orig.set(best.k, best.base); ing.qta += best.passo; aggiornaMacro(g.pasti[best.pi]); scriviGiorno(data, g);
    if (!ok()) { scriviGiorno(data, copia); bloccati.add(best.k); }   // sforava: quell'alimento non si ritocca più
  }
}
// Frutta e alimenti a pezzi grandi (banana, mela, pera, yogurt in vasetto…) nei pasti compilati: a pezzi interi o mezzi,
// non «1,6 banane». Si arrotonda al mezzo pezzo più vicino; se il giorno poi sfora grassi o carboidrati, quella riga torna com'era
function arrotondaPezzi(data, slot) {
  const PZ = window.PESO_PZ || {};
  const aPezzi = (n) => (PZ[n] >= 60 || n === "Uova") && (!window.pzPredefinito || window.pzPredefinito(n));   // banana, mela, pera…, uova: si leggono a pezzi
  const g0 = giornoDiario(data); let cambiato = false;
  g0.pasti.forEach((p, pi) => { if (!(slot.has(p.pasto) && p.auto) || pastoPassato(data, p.pasto)) return;
    (p.ingredienti || []).forEach((ing, ii) => {
      const pz = PZ[ing.nome]; if (!aPezzi(ing.nome) || ing.unita !== "g" || !(ing.qta > 0)) return;
      const mz = ing.nome === "Uova" ? 1 : 2;   // le uova intere, la frutta anche a mezzi
      const n = ing.qta / pz, giu = Math.max(1 / mz, Math.floor(n * mz) / mz), su = Math.ceil(n * mz) / mz;
      if (Math.abs(n - Math.round(n * mz) / mz) < 0.02) return;   // già intero (o mezzo)
      // prima il mezzo pezzo più vicino; se all'insù la giornata sfora, all'ingiù (quello che manca lo recupera il resto del pasto)
      const prove = (n - giu <= su - n ? [giu, su] : [su, giu]);
      for (const c of prove) {
        const gg = giornoDiario(data), prima = JSON.stringify(gg);
        gg.pasti[pi].ingredienti[ii].qta = Math.round(c * pz); aggiornaMacro(gg.pasti[pi]); rinominaLibero(gg.pasti[pi]); scriviGiorno(data, gg);
        const m = mancaData(data);
        if (c > n && (m.grassi < -1 || m.carboidrati < -3 || m.kcal < -KCAL_EXTRA)) { scriviGiorno(data, JSON.parse(prima)); continue; }
        cambiato = true; break;
      }
    });
  });
  if (cambiato) ingrandisciGiorno(data, slot, true);   // la frutta resta a pezzi: crescono pane, riso, olio…
}
// Proteine molto sopra l'obiettivo e carboidrati che mancano (es. chi mette massa): la fonte magra di proteine cala un po'
// (mai sotto il 60% e mai sotto 60 g), così c'è posto per riso, pane, patate
function riduciProteineInEccesso(data, slot, soglia = 0.15) {
  const A = window.ALIMENTI || {}, T = targetData(data), orig = new Map();
  for (let giro = 0; giro < 40; giro++) {
    const m = mancaData(data); if (-m.proteine <= T.proteine * soglia || (m.carboidrati <= 15 && m.grassi <= 6)) return;   // proteine molto sopra e mancano carboidrati o grassi: si fa posto
    const g = giornoDiario(data); let fatto = false;
    for (const [pi, p] of g.pasti.entries()) { if (!(slot.has(p.pasto) && p.auto) || pastoPassato(data, p.pasto)) continue;
      for (const [ii, i] of (p.ingredienti || []).entries()) { const a = A[i.nome], k = pi + "|" + ii;
        // fonti magre di proteine: pollo, pesce, ma anche skyr, yogurt greco, albume, legumi (proteine almeno il 28% delle kcal, pochi grassi)
        if (!a || i.unita !== "g" || a[1] < 8 || a[1] * 4 < a[0] * 0.28 || a[3] > 8) continue;
        const base = orig.get(k) || i.qta; if (i.qta - 10 < Math.max(a[1] >= 15 ? 60 : 40, base * 0.6)) continue;
        orig.set(k, base); i.qta -= 10; aggiornaMacro(p); fatto = true; break; }
      if (fatto) break; }
    if (!fatto) return;
    scriviGiorno(data, g);
  }
}
// Alla fine della compilazione le calorie tornano ma mancano carboidrati, perché proteine e grassi sono sopra (ricette molto proteiche, olio abbondante):
// cala un po' la fonte magra di proteine (fino all'obiettivo + 3%) e l'olio (mai sotto 5 g), poi crescono riso, pane, patate o frutta
function riequilibraCarboidrati(data, slot) {
  const T = targetData(data);
  for (let giro = 0; giro < 5; giro++) {
    const m = mancaData(data);
    if (m.carboidrati <= Math.max(10, T.carboidrati * 0.03) || (-m.proteine <= T.proteine * 0.03 && -m.grassi <= 2)) return;
    const prima = JSON.stringify(giornoDiario(data));
    riduciProteineInEccesso(data, slot, 0.03);   // proteine fino all'obiettivo + 3% (prima +8%: restavano 10 g in più e mancavano 20-30 g di carboidrati)
    for (let k = 0; k < 6; k++) {   // olio in più: giù di 2 g alla volta
      const mm = mancaData(data); if (-mm.grassi <= 0.5) break;
      const g = giornoDiario(data), p = g.pasti.find(x => slot.has(x.pasto) && x.auto && !pastoPassato(data, x.pasto) && (x.ingredienti || []).some(i => i.nome === "Olio EVO" && i.qta > 5));
      if (!p) break;
      const o = p.ingredienti.find(i => i.nome === "Olio EVO" && i.qta > 5); o.qta = Math.max(5, o.qta - 2); aggiornaMacro(p); scriviGiorno(data, g);
    }
    ingrandisciGiorno(data, slot, true, true); aggiungiContorno(data, slot);
    if (JSON.stringify(giornoDiario(data)) === prima) return;
  }
}
// Mancano ancora grassi dopo aver ritoccato le dosi: un filo d'olio a pranzo o a cena (se non lo escludi), senza sforare
function aggiungiCondimento(data, slot) {
  if (!(window.ALIMENTI || {})["Olio EVO"] || (typeof alimentoEscluso === "function" && alimentoEscluso("Olio EVO"))) return;
  for (let giro = 0; giro < 2; giro++) {
    const m = mancaData(data); if (m.grassi <= 6 || m.kcal <= 40) return;
    const g = giornoDiario(data), copia = JSON.parse(JSON.stringify(g));
    const p = g.pasti.find(x => slot.has(x.pasto) && x.auto && (x.pasto === "pranzo" || x.pasto === "cena") && !pastoPassato(data, x.pasto) && !(x.ingredienti || []).some(i => i.nome === "Olio EVO" && i.qta >= 10));
    if (!p) return;
    const olio = p.ingredienti.find(i => i.nome === "Olio EVO"), dose = Math.min(10, Math.floor(m.grassi / 5) * 5);
    if (olio) olio.qta += dose; else p.ingredienti.push({ nome: "Olio EVO", qta: dose, unita: "g", lock: true });
    aggiornaMacro(p); scriviGiorno(data, g);
    const dopo = mancaData(data);
    if (dopo.grassi < 0 || dopo.kcal < -KCAL_EXTRA) { scriviGiorno(data, copia); return; }   // sforava: si torna indietro
  }
}
// Ancora sotto l'obiettivo di oltre il 5% (succede con pochi pasti al giorno): un contorno semplice in un pasto compilato,
// scelto in base a cosa manca, tra gli alimenti che non escludi, senza mai superare grassi, carboidrati e kcal
const CONTORNI = {
  carbo: { principale: [["Riso basmati cotto", 200], ["Patate lesse", 300], ["Pane integrale", 100], ["Gallette di riso", 40]], piccolo: [["Banana", 150], ["Mela", 200], ["Gallette di riso", 30], ["Pane integrale", 60]] },   // prima i più magri
  prot: { principale: [["Petto di pollo", 150], ["Fesa di tacchino", 150], ["Uova", 120], ["Tofu", 150], ["Lenticchie cotte", 200], ["Ceci cotti", 200]], piccolo: [["Yogurt greco 0%", 170], ["Skyr", 150], ["Uova", 100], ["Yogurt di soia", 170], ["Edamame", 100], ["Hummus", 60]] },
};
function aggiungiContorno(data, slot) {
  const A = window.ALIMENTI || {}, T = targetData(data);
  for (let giro = 0; giro < 3; giro++) {
    const m = mancaData(data); if (m.kcal <= Math.max(80, T.kcal * 0.05)) return;
    const tipo = m.carboidrati >= 20 ? "carbo" : m.proteine >= 15 ? "prot" : null; if (!tipo) return;
    const g = giornoDiario(data), ordine = ["pranzo", "cena", "colazione", "mattina", "spuntino", "sera"];
    // le proteine in più vanno in un pasto che non ha già una sua fonte (niente pollo aggiunto agli edamame o al tofu)
    const haFonte = (x) => (x.ingredienti || []).some(i => { const a = A[i.nome]; return a && a[1] >= 8 && a[1] * 4 >= a[0] * 0.25 && grammiIng(i) >= 60; });
    // il contorno va nel pasto con più spazio rispetto alla sua parte (non sempre nel pranzo), mai oltre il 130% della parte
    const kcalDi = (sl) => g.pasti.filter(x => x.pasto === sl).reduce((t, x) => t + (+x.kcal || 0), 0), spazio = (x) => quotaPasto(data, x.pasto) * T.kcal * TETTO_PASTI_SALTATI - kcalDi(x.pasto);
    const p = ordine.map(s => g.pasti.find(x => x.pasto === s && slot.has(s) && x.auto && !pastoPassato(data, s) && (tipo !== "prot" || !haFonte(x)))).filter(Boolean).filter(x => spazio(x) > 60)
      .sort((x, y) => (spazio(y) - spazio(x)) + (ordine.indexOf(x.pasto) - ordine.indexOf(y.pasto)) * 20)[0]; if (!p) return;
    const grande = p.pasto === "pranzo" || p.pasto === "cena";
    // il piatto ha già la sua base (riso, quinoa, pasta…): niente seconda base (riso + patate, quinoa + riso), ma pane o frutta a parte
    const haBase = (p.ingredienti || []).some(i => { const a = A[i.nome]; return fonteCarbo(a) && !(a[1] >= 15) && grammiIng(i) >= 50; });
    const lista = tipo === "carbo" && grande && haBase ? [["Pane integrale", 80], ["Mela", 200], ["Banana", 150], ["Pera", 200]] : CONTORNI[tipo][grande ? "principale" : "piccolo"];
    const scelta = lista.find(([n]) => A[n] && !(typeof alimentoEscluso === "function" && alimentoEscluso(n)) && !(p.ingredienti || []).some(i => i.nome === n) && (p.pasto !== "sera" || adattoSera(n))); if (!scelta) return;
    const [nome, max] = scelta, a = A[nome], idx = tipo === "carbo" ? 2 : 1, manca = tipo === "carbo" ? m.carboidrati : m.proteine;
    let gr = Math.min(max, Math.floor(manca / (a[idx] / 100) / 10) * 10, Math.floor(m.kcal / (a[0] / 100) / 10) * 10, Math.floor(spazio(p) / (a[0] / 100) / 10) * 10);
    const copia = JSON.parse(JSON.stringify(g)), gMin = Math.min(-3, m.grassi - 1.5);   // grassi già sopra (dalle ricette): il contorno ne aggiunge al massimo 1,5 g
    const minimo = Math.max(30, (window.PESO_PZ || {})[nome] || 0);   // almeno un pezzo intero (niente «30 g di uova»)
    for (; gr >= minimo; gr -= 10) {   // la dose più grande che sta nei limiti
      const gg = JSON.parse(JSON.stringify(copia)), pp = gg.pasti[g.pasti.indexOf(p)];
      pp.ingredienti.push({ nome, qta: gr, unita: "g", lock: true }); aggiornaMacro(pp); scriviGiorno(data, gg);
      const d = mancaData(data); if (d.grassi >= gMin && d.carboidrati >= 0 && d.kcal >= -KCAL_EXTRA) break;   // i pochi grassi di riso o pane (al massimo 3 g) non contano
      scriviGiorno(data, copia);
    }
    if (gr < minimo) return;
  }
}
function riadattaSettimana(dataRif) {
  const prima = {};   // giorno → com'era, per l'Annulla (solo i giorni che cambiano davvero)
  const oggi = oggiISO(), lun = (x) => addGiorniISO(x, -indiceSettimana(x));
  [...new Set([lun(dataRif), lun(oggi)])].forEach(l => dateSettimanaDi(l).forEach(d => {
    if (d < oggi) return;
    const slot = new Set(giornoDiario(d).pasti.filter(p => p.auto && !pastoPassato(d, p.pasto)).map(p => p.pasto));
    if (!slot.size) return;
    const orig = JSON.stringify(leggiDiario()[d] || null);
    const m0 = mancaData(d);
    if (m0.grassi >= 0 && m0.carboidrati >= 0 && m0.kcal <= 40 && m0.kcal >= -KCAL_EXTRA && m0.proteine <= 2) return;   // già nei valori: niente da ritoccare
    rifinisciGiorno(d, slot); ingrandisciGiorno(d, slot); completaProteine(d, slot); rifinisciGiorno(d, slot);
    const m = mancaData(d);
    if (m.grassi < 0 || m.carboidrati < 0) {   // cambio troppo grande per ritoccare le dosi: quei pasti si rifanno con piatti che stanno nel nuovo obiettivo
      const g = giornoDiario(d); g.pasti = g.pasti.filter(p => !(slot.has(p.pasto) && p.auto)); scriviGiorno(d, g);
      pianificaSettimana(d, d, { stretto: true });
    }
    if (JSON.stringify(leggiDiario()[d] || null) !== orig) prima[d] = orig;
  }));
  return prima;
}
// Quello che mangi di solito si capisce dal diario: gli alimenti dei pasti che hai scritto tu negli ultimi due mesi (e quelli che hai spuntato nella spesa)
function alimentiAbituali() {
  const d = leggiDiario(), oggi = oggiISO(), da = addGiorniISO(oggi, -60), set = new Set(); let giorni = 0;
  Object.keys(d).filter(x => x >= da && x <= oggi).forEach(x => { const pasti = ((d[x] || {}).pasti || []).filter(p => !p.auto); if (pasti.length) giorni++; pasti.forEach(p => (p.ingredienti || []).forEach(i => set.add(i.nome))); });
  if (typeof leggiInCasa === "function") leggiInCasa().forEach(n => set.add(n.toLowerCase()));
  return { set, giorni };
}
// -------- Settimana già pronta --------
// Riempie i momenti ancora vuoti dei giorni da oggi a domenica con le ricette: porzioni su misura, così ogni giornata torna con i macro;
// varietà (poche ripetizioni nella settimana, base di carboidrati e proteine diverse nello stesso giorno) e preferenza per ciò che hai in casa
// «Compila» costruisce già giornate bilanciate: lì l'avanzo non si sposta sulla cena (vale quando registri tu, o quando compili un pasto solo)
let _compilaGiorni = 0;
function pianificaSettimana(dataRif, soloData, opz = {}) {
  if (opz.soloSlot) return pianificaSettimanaVera(dataRif, soloData, opz);
  _compilaGiorni++;
  try { return pianificaSettimanaVera(dataRif, soloData, opz); } finally { _compilaGiorni--; }
}
const COLAZIONE_DOLCE = /brownie|cheesecake|torta|muffin|plumcake|cookie|crostata|tiramis|ciambell|banana bread|crumble|pancake|waffle|crepe/i;
function pianificaSettimanaVera(dataRif, soloData, opz = {}) {   // soloData: compila un giorno solo (il resto della settimana serve per la varietà)
  const p = pianoSettimana(dataRif), oggi = oggiISO(), giorni = p.date.filter(d => d >= oggi && (!soloData || d === soloData));
  const prima = {}; giorni.forEach(d => { prima[d] = JSON.stringify(leggiDiario()[d] || null); });
  const incasa = new Set((typeof leggiInCasa === "function" ? leggiInCasa() : []).map(x => x.toLowerCase()));
  const abit = alimentiAbituali(), conosco = abit.giorni >= 7 && abit.set.size >= 15;   // con poco diario non si può dire cosa non usi
  const usate = {};   // ricetta → in che giorni (indice) è già comparsa
  // piatti composti: per base (seitan, tofu, ceci…), pranzo e cena contano insieme (anche quelli rifatti con la scelta più rigorosa)
  const chiaveComp = (s) => s === "pranzo" || s === "cena" ? "principale" : s;
  p.date.forEach((d, i) => giornoDiario(d).pasti.forEach(x => { if (x.ricetta) (usate[x.ricetta] ||= []).push(i); if (x.composto) (usate["§b|" + chiaveComp(x.pasto) + "|" + x.composto] ||= []).push(i); }));
  let messe = 0; const aggiunti = {};
  p.date.forEach((d, i) => {
    if (d < oggi || (soloData && d !== soloData)) return;
    if (!soloData && giornoDiario(d).pasti.length) return;   // la settimana compila i giorni ancora vuoti; un giorno già iniziato resta com'è (per quello c'è ✨ in Oggi)
    const slot = momentiGiorno(d).filter(x => !opz.soloSlot || x === opz.soloSlot);
    slot.forEach(s => {
      if (giornoDiario(d).pasti.some(x => x.pasto === s) || pastoPassato(d, s)) return;
      const gOggi = giornoDiario(d).pasti, basiC = new Set(gOggi.map(x => rilevaBaseCarbo(x)).filter(Boolean)), basiP = new Set(gOggi.map(x => rilevaBaseProt(x)).filter(Boolean));
      const Tp = targetPastoDiario(d, s), rem = mancaData(d);
      const saleGiorno = extraDa(gOggi.flatMap(x => x.ingredienti || [])).sale;   // sale già nella giornata (salumi, formaggi, salse…)
      if (Tp.kcal < 80) return;
      const cand = !funzioneAttiva("ricette") ? [] : ricetteConsigliate(d, s, 30).filter(x => !x.esagerata && !ricettaEsclusa(x.r) && !(opz.escludi && opz.escludi.has(x.r.nome)) && ricettaCi(x.tot, Tp, rem, opz.stretto))
        .filter(x => { const u = usate[x.r.nome] || []; return !u.includes(i) && u.length < 2; });   // mai due volte lo stesso giorno, al massimo 2 volte a settimana: se non resta nulla, un piatto composto
      const scelta = cand.map(x => {
        const o = x.r._orig || x.r, c = rilevaBaseCarbo(o), pr = rilevaBaseProt(o), ing = o.ingredienti.filter(g => g.unita !== "q.b.");
        const uso = usate[x.r.nome] || [];
        let punti = x.p + uso.length * 0.8 + (uso.some(k => Math.abs(k - i) <= 2) ? 1.8 : 0) + (c && basiC.has(c) ? 0.8 : 0) + (pr && basiP.has(pr) ? 2.5 : 0);   // la stessa proteina di un altro pasto della giornata: molto meno probabile
        // lontano dalla quota di questo pasto (es. un pranzo da 630 kcal invece di 460, una cena da 300 invece di 450): meno probabile
        { const q = quotaPasto(d, s) * targetData(d).kcal; if (q > 0) punti += Math.max(0, Math.abs(x.tot.kcal - q) / q - 0.12) * 8; }
        // molto più proteico di quanto serve a questo pasto (chi ha un obiettivo basso di proteine o calorie alte): meno probabile
        if (Tp.proteine > 0) punti += Math.max(0, x.tot.proteine / Tp.proteine - 1.3) * 2;
        punti -= 0.5 * (ing.length ? ing.filter(g => incasa.has(g.nome.toLowerCase())).length / ing.length : 0);
        // fibre e sale della porzione rispetto alla quota del pasto (25 g di fibre e 5 g di sale al giorno): pesano meno dei macro
        { const ex = extraDa(o.ingredienti), kO = calcolaMacro(o).kcal, f = kO > 0 ? x.tot.kcal / kO : 1, q = QUOTA_PASTO[s] || 0.2;
          punti += Math.max(0, ex.sale * f - LIMITI_EXTRA.sale * q) * 4 + Math.max(0, 1 - ex.fibre * f / (LIMITI_EXTRA.fibre * q)) * 0.4;
          punti += Math.max(0, saleGiorno + ex.sale * f - LIMITI_EXTRA.sale) * 4; }   // con quello già nella giornata si supererebbero i 5 g di sale: molto meno probabile
        if (conosco) punti += Math.min(1.5, 0.5 * ing.filter(g => !abit.set.has(g.nome) && !abit.set.has(g.nome.toLowerCase())).length);   // alimenti che di solito non mangi: meno probabili
        // un dolce a colazione (brownie, cheesecake, torta…) va bene, ma non due giorni di fila: se ieri c'era già, meno probabile
        if (s === "colazione" && COLAZIONE_DOLCE.test(x.r.nome) && giornoDiario(addGiorniISO(d, -1)).pasti.some(q => q.pasto === "colazione" && COLAZIONE_DOLCE.test(q.ricetta || q.nome || ""))) punti += 2;
        return { x, punti: punti + (hashStr(d + s + x.r.nome + (opz.seme || "")) % 100) / 400 };
      }).sort((a, b) => a.punti - b.punti)[0];
      // il piatto composto non va oltre il 120% della quota del pasto (niente cene da 830 kcal su 3 pasti): il resto lo recuperano gli altri pasti
      const qP = quotaPasto(d, s) * targetData(d).kcal;
      const componi = () => {
        const prot = new Set(gOggi.flatMap(x => (x.ingredienti || []).map(g => g.nome)));
        const fC = qP > 0 && Tp.kcal > qP * 1.2 ? qP * 1.2 / Tp.kcal : 1;
        const Tc = fC < 1 ? { kcal: Tp.kcal * fC, proteine: Tp.proteine * fC, carboidrati: Tp.carboidrati * fC, grassi: Tp.grassi * fC } : Tp;
        return piattoComposto(d, s, Tc, t => prot.has(t.P) || (opz.escludi && opz.escludi.has(t.P)), (usate["§" + s] || []).length + (opz.seme || 0), (b) => (usate["§b|" + chiaveComp(s) + "|" + b] || []).length);
      };
      // la ricetta migliore è molto più piccola del pasto (una cheesecake da 260 kcal per una colazione da 400): se un piatto composto ci sta molto meglio, quello
      let alt = null;
      if (scelta && qP > 0 && scelta.x.tot.kcal < qP * 0.78) { const c = componi(); if (c && c.sopra <= 1 && Math.abs(c.tot.kcal - qP) < Math.abs(scelta.x.tot.kcal - qP) - qP * 0.08) alt = c; }
      if (!scelta || alt) {   // nessuna ricetta sta nei limiti (o è troppo piccola): un piatto con singoli alimenti sul tuo obiettivo
        const c = alt || componi();
        if (!c) return;
        c.piatto.auto = true; const g = giornoDiario(d); g.pasti.push(c.piatto); scriviGiorno(d, g);
        (usate["§" + s] ||= []).push(i); (usate["§b|" + chiaveComp(s) + "|" + c.base] ||= []).push(i); messe++; (aggiunti[d] ||= new Set()).add(s); return;
      }
      if (aggiungiRicettaIn(d, s, scelta.x.r.nome) < 0) return;
      { const gg = giornoDiario(d), pp = gg.pasti.filter(x => x.pasto === s && x.ricetta === scelta.x.r.nome).pop(); if (pp) { pp.auto = true; scriviGiorno(d, gg); } }   // segnato: è un pasto compilato dall'app
      (usate[scelta.x.r.nome] ||= []).push(i); messe++; (aggiunti[d] ||= new Set()).add(s);
    });
  });
  Object.entries(aggiunti).forEach(([d, set]) => {
    rifinisciGiorno(d, set); completaProteine(d, set); rifinisciGiorno(d, set);
    riduciProteineInEccesso(d, set); aggiungiCondimento(d, set); ingrandisciGiorno(d, set, true); aggiungiCondimento(d, set); aggiungiContorno(d, set); { const m1 = mancaData(d); if (opz.stretto || !(m1.grassi < 0 || m1.carboidrati < 0)) riequilibraCarboidrati(d, set); } arrotondaPezzi(d, set);   // il riequilibrio solo se il giorno resta (se va rifatto, lo fa il giro rigoroso)   // l'olio prima: se mancano i grassi, le kcal libere non finiscono tutte in pane e riso   // ancora sotto l'obiettivo (es. pochi grassi o pochi carboidrati): dosi un po' più grandi e un filo d'olio
    const m = mancaData(d);
    if (!opz.stretto && (m.grassi < 0 || m.carboidrati < 0)) {   // il ritocco non è bastato: quei pasti si rifanno con la scelta più rigorosa
      const g = giornoDiario(d); g.pasti = g.pasti.filter(p => !(set.has(p.pasto) && p.auto)); scriviGiorno(d, g);
      pianificaSettimana(d, d, { ...opz, stretto: true, soloSlot: undefined });
    } else if (!opz.stretto && m.proteine > Math.max(6, targetData(d).proteine * 0.06)) {   // mancano ancora tante proteine: si prova la scelta più rigorosa e si tiene la giornata migliore
      const primaR = JSON.stringify(leggiDiario()[d] || null), manca0 = m.proteine;
      const g = giornoDiario(d); g.pasti = g.pasti.filter(p => !(set.has(p.pasto) && p.auto)); scriviGiorno(d, g);
      pianificaSettimana(d, d, { ...opz, stretto: true, soloSlot: undefined });
      const m2 = mancaData(d), vuoto = [...set].some(s => !giornoDiario(d).pasti.some(p => p.pasto === s));
      if (vuoto || m2.proteine >= manca0 || m2.grassi < 0 || m2.carboidrati < 0) { const dd = leggiDiario(); dd[d] = JSON.parse(primaR); salvaDiario(dd); }
    }
  });
  return { prima, messe };
}
// Rifà il menu di un giorno con altre scelte (solo i pasti non ancora passati); stesse regole della compilazione
const rigenerati = {};   // giorno → nomi già proposti, per non ripetersi
function rigeneraGiorno(data, momento, tutti) {   // momento: solo quel pasto; senza, tutti i pasti compilati del giorno
  const orig = JSON.stringify(leggiDiario()[data] || null);
  const sopra = () => { const m = mancaData(data); return Math.max(0, -m.grassi) + Math.max(0, -m.carboidrati) + Math.max(0, -m.kcal - KCAL_EXTRA) / 10; };
  const sopraPrima = sopra();
  // le proteine contano quanto il resto: un menu nuovo non deve lasciarne mancare molte più di prima (prima, cambiando più volte, si arrivava a -40/-60 g)
  const protManca = () => Math.max(0, mancaData(data).proteine), tollProt = Math.max(6, targetData(data).proteine * 0.06);
  const protPrima = Math.max(protManca(), tollProt);
  const g0 = giornoDiario(data), tolti0 = g0.pasti.filter(p => momento ? p.pasto === momento && (tutti || p.auto) : !pastoPassato(data, p.pasto));
  const esc = rigenerati[data + (momento || "")] ||= { seme: 0, nomi: new Set(), basi: new Set() };
  esc.basi ||= new Set();
  const vecchi = JSON.stringify(tolti0.map(p => p.ricetta || p.nome));
  tolti0.forEach(p => { esc.nomi.add(p.ricetta || ""); esc.basi.add(p.ricetta || ""); if (p.composto && (p.pasto === "pranzo" || p.pasto === "cena")) esc.basi.add(p.composto); (p.ingredienti || []).forEach(i => esc.nomi.add(i.nome)); });
  const ripristina = () => { const d = leggiDiario(); if (orig === "null") delete d[data]; else d[data] = JSON.parse(orig); salvaDiario(d); };
  // escludendo piatti e ingredienti del menu di prima, un pasto può restare senza alternative (es. uno spuntino di solo «fiocchi di latte»):
  // in quel caso si riempie comunque, anche con piatti già visti, invece di lasciarlo vuoto
  const slotPrima = new Set(tolti0.map(p => p.pasto));
  const riempiVuoti = () => {
    const vuoti = [...slotPrima].filter(s => !giornoDiario(data).pasti.some(p => p.pasto === s));
    vuoti.forEach((s, k) => pianificaSettimana(data, data, { seme: esc.seme + 101 + k, soloSlot: s }));
  };
  // si prova con altre scelte finché il giorno non peggiora (mai più grassi o carboidrati del giusto) e il pasto è davvero diverso
  for (let prova = 0; prova < 8; prova++) {
    ripristina();
    const g = giornoDiario(data); g.pasti = g.pasti.filter(p => !tolti0.some(t => JSON.stringify(t) === JSON.stringify(p))); scriviGiorno(data, g);
    esc.seme++;
    if (prova === 4) { esc.nomi.clear(); esc.basi.clear(); }   // finite le alternative nuove: si riconsiderano anche quelle già viste
    // prime prove: niente ricette né ingredienti di prima; poi solo ricette e secondi diversi (pollo → pesce), mentre yogurt, albume e le altre fonti degli spuntini restano
    // (chi è vegano ha poche fonti di proteine: senza seitan, edamame e yogurt di soia mancavano 45 g di proteine)
    const r = pianificaSettimana(data, data, { seme: esc.seme + prova, escludi: prova < 2 ? esc.nomi : prova < 4 ? esc.basi : undefined, soloSlot: momento, stretto: prova >= 3 });
    const nuovi = JSON.stringify(giornoDiario(data).pasti.filter(p => momento ? p.pasto === momento : p.auto).map(p => p.ricetta || p.nome));
    if (r.messe) riempiVuoti();
    const restaVuoto = [...slotPrima].some(s => !giornoDiario(data).pasti.some(p => p.pasto === s));
    if (r.messe && !restaVuoto && sopra() <= sopraPrima + 0.01 && protManca() <= protPrima && nuovi !== vecchi) return { prima: { [data]: orig }, messe: r.messe };   // un menu che lascia un pasto vuoto (o senza proteine) si scarta
  }
  ripristina();   // nessuna alternativa che stia nei valori del giorno (o solo lo stesso menu di prima): resta il pasto di prima e lo si dice, invece di «✓ Pasti cambiati»
  return { prima: { [data]: orig }, messe: 0 };
}
function annullaPianificazione(prima) {
  const d = leggiDiario();
  Object.entries(prima).forEach(([k, v]) => { if (v === "null") delete d[k]; else d[k] = JSON.parse(v); });
  salvaDiario(d);
}
function ingredientiPastoTutti(data, pasto) {
  const lista = [];
  try { giornoDiario(data).pasti.forEach((p, pi) => { if (p.pasto !== pasto) return; (p.ingredienti || []).forEach((i, ii) => { const g = grammiIng(i); if (g > 0 && !(i.unita === "q.b.")) lista.push({ nome: i.nome, qta: g, rif: [pi, ii] }); }); }); } catch (e) {}
  return lista;
}
// -------- Proteine che mancano / grassi e carboidrati sopra: per ogni pasto non ancora fatto, cosa fare (scegli tu dove) --------
// Fonti di proteine magre adatte al pasto (grammi massimi ragionevoli); il tonno in scatola solo con moderazione (mercurio)
const FONTI_PROT_PASTO = {
  colazione: [["Yogurt greco 0%", 250], ["Skyr", 250], ["Kefir bianco", 250], ["Albume", 250], ["Fiocchi di latte", 200], ["Proteine in polvere", 30]],
  spuntino: [["Yogurt greco 0%", 200], ["Skyr", 200], ["Kefir bianco", 250], ["Fiocchi di latte", 200], ["Bresaola", 60], ["Fesa di tacchino", 80], ["Proteine in polvere", 30]],
  pre: [["Yogurt greco 0%", 200], ["Skyr", 200], ["Fesa di tacchino", 80], ["Proteine in polvere", 30]],   // prima dell'allenamento: niente grassi né fibre
  principale: [["Petto di pollo", 200], ["Fesa di tacchino", 200], ["Tonno in scatola al naturale", 120], ["Gamberi", 250], ["Merluzzo", 250], ["Nasello", 250], ["Albume", 250], ["Tofu", 200], ["Manzo magro", 150], ["Bresaola", 80]],
};
const tipoFontiPasto = (data, p) => p === "colazione" ? "colazione" : eSpuntino(p) ? (preWorkout(data, p) ? "pre" : "spuntino") : "principale";
const macroDi = (nome, g) => macroAlimento(nome, g);   // le kcal promesse = quelle registrate (4/4/9, come calcolaMacro)
// quanti grammi di un alimento stanno in ciò che resta (grassi e carboidrati mai oltre; le calorie di poco)
function grammiCheCi(nome, voluti, massimo, m) {
  const kcalMax = m.kcal + KCAL_EXTRA, cMax = Math.max(0, m.carboidrati) + 1, gMax = Math.max(0, m.grassi) + 0.5;
  for (let g = Math.min(massimo, Math.max(5, Math.ceil(voluti / 5) * 5)); g >= 5; g -= 5) {   // anche porzioni piccole: con poche kcal 10 g di frutta secca possono starci
    const d = macroDi(nome, g);
    if (d.kcal <= kcalMax && d.carboidrati <= cMax && d.grassi <= gMax) return { g, d };
  }
  return null;
}
// proteine che mancano: per questo pasto le fonti giuste (e, se c'è già una fonte nel pasto, portarla a più grammi)
function mosseProteine(data, p, m, scritto) {
  const A = window.ALIMENTI || {}, need = m.proteine, out = [];
  if (scritto) {
    try { ingredientiPastoTutti(data, p).forEach(r => {
      const a = A[r.nome]; if (!a || a[1] * 4 / Math.max(1, a[0]) < 0.25 || !(a[1] >= 10)) return;      // solo fonti di proteine vere
      const extra = grammiCheCi(r.nome, need * 100 / a[1], Math.min(Math.round(r.qta * 0.7), 120), m); if (!extra || extra.d.proteine < Math.min(need * 0.5, 8)) return;
      if (TONNO_SCATOLA.test(r.nome) && grammiTonnoSettimana(data) + extra.g > TONNO_MAX_SETT_G) return;   // il tonno in scatola non si aumenta oltre il consigliato della settimana
      const nuova = typeof qtaConsiglio === "function" ? qtaConsiglio(r.nome, Math.round((r.qta + extra.g) / 5) * 5, true) : Math.round((r.qta + extra.g) / 5) * 5;
      if (nuova <= r.qta) return;   // uova e frutta a pezzi interi
      extra.d = macroDi(r.nome, nuova - r.qta);   // i valori della quantità arrotondata
      out.push({ key: `${p}|por|${r.rif[0]}|${r.rif[1]}|${nuova}`, testa: `Porta <b>${esc(r.nome.toLowerCase())}</b> da ${Math.round(r.qta)} a <b>${nuova} g</b>`, d: extra.d, _p: Math.abs(extra.d.proteine - need) - 3 });
    }); } catch (e) {}
  }
  const giaNelPasto = new Set(scritto ? ingredientiPastoTutti(data, p).map(r => r.nome) : []);   // ciò che c'è già si porta a più grammi (sopra), non si «aggiunge» una seconda volta
  senzaProtAltriPasti(FONTI_PROT_PASTO[tipoFontiPasto(data, p)] || [], data, p, (x) => conVersione(x[0])).forEach(([nome0, massimo]) => {   // non la stessa proteina dell'altro pasto principale
    const nome = conVersione(nome0);
    if (!A[nome] || giaNelPasto.has(nome) || (TONNO_SCATOLA.test(nome) && !tonnoOk(data))) return;
    const r = grammiCheCi(nome, need * 100 / A[nome][1], massimo, m); if (!r || r.d.proteine < Math.min(need * 0.5, 8)) return;
    if (TONNO_SCATOLA.test(nome) && grammiTonnoSettimana(data) + r.g > TONNO_MAX_SETT_G) return;   // aggiungerlo porterebbe oltre il consigliato della settimana
    out.push({ key: `${p}|agg|${nome}|${r.g}`, testa: `Aggiungi <b>${r.g} g di ${esc(nome.toLowerCase())}</b>`, d: r.d, _p: Math.abs(r.d.proteine - need) + (TONNO_SCATOLA.test(nome) ? 6 : 0) });   // tonno: mai in testa
  });
  const ruota = hashStr(data + p);
  return out.sort((a, b) => (a._p + (((hashStr(a.key) + ruota) % 7) * 0.3)) - (b._p + (((hashStr(b.key) + ruota) % 7) * 0.3)));
}
// carboidrati che mancano: per un pasto ancora vuoto, le fonti giuste di carboidrati (pre-workout senza grassi né fibre)
const FONTI_CARBO_PASTO = {
  colazione: [["Fiocchi d'avena", 80], ["Pane integrale", 100], ["Banana", 150], ["Mela", 200], ["Gallette di riso", 40]],
  spuntino: [["Banana", 150], ["Mela", 200], ["Gallette di riso", 40], ["Pane integrale", 80]],
  pre: [["Banana", 150], ["Gallette di riso", 40], ["Pane bianco", 80]],
  principale: [["Riso basmati cotto", 300], ["Pasta", 100], ["Patate", 350], ["Pane integrale", 100], ["Farro", 90]],
};
// se nel pasto c'è già una fonte di carboidrati (patate, riso, pane…) prima si propone di AUMENTARE quella («porta le patate da 150 a 220 g»):
// nei pasti principali non si aggiunge una seconda base (patate + pasta non ha senso), negli spuntini sì, dopo.
const fonteCarbo = (a) => a && a[2] >= 12 && a[2] * 4 / Math.max(1, a[0]) >= 0.5;
function mosseCarbo(data, p, m, scritto) {
  const A = window.ALIMENTI || {}, need = m.carboidrati, out = [];
  let basi = [];
  if (scritto) {
    try { basi = ingredientiPastoTutti(data, p).filter(r => fonteCarbo(A[r.nome]) && !MAI_CONSIGLIATI.test(r.nome)); } catch (e) {}
    basi.forEach(r => {
      const a = A[r.nome], tetto = Math.max(0, Math.min(Math.max(30, Math.min(r.qta * 1.2, 250)), (typeof tettoFonte === "function" ? tettoFonte(r.nome, 400) : 400) - r.qta));   // al massimo poco più del doppio di quanto c'è già, e mai oltre una porzione sensata (pasta cruda ~130 g)
      const extra = grammiCheCi(r.nome, need * 100 / a[2], tetto, m); if (!extra || extra.g < 10 || extra.d.carboidrati < Math.min(need * 0.4, 10)) return;
      const nuova = typeof qtaConsiglio === "function" ? qtaConsiglio(r.nome, Math.round((r.qta + extra.g) / 5) * 5, true) : Math.round((r.qta + extra.g) / 5) * 5;
      if (nuova <= r.qta) return;   // uova e frutta a pezzi interi
      extra.d = macroDi(r.nome, nuova - r.qta);   // i valori della quantità arrotondata
      out.push({ key: `${p}|por|${r.rif[0]}|${r.rif[1]}|${nuova}`, testa: `Porta <b>${esc(r.nome.toLowerCase())}</b> da ${Math.round(r.qta)} a <b>${nuova} g</b>`, d: extra.d, _p: Math.abs(extra.d.carboidrati - need) - 20 });
    });
    if (out.length && tipoFontiPasto(data, p) === "principale") return out.sort((a, b) => a._p - b._p);
  }
  const giaDentro = new Set(basi.map(r => r.nome));
  (FONTI_CARBO_PASTO[tipoFontiPasto(data, p)] || []).forEach(([nome, massimo]) => {
    if (giaDentro.has(nome)) return;
    if (!A[nome] || MAI_CONSIGLIATI.test(nome)) return;
    const r = grammiCheCi(nome, need * 100 / A[nome][2], massimo, m); if (!r || r.d.carboidrati < Math.min(need * 0.4, 15)) return;
    out.push({ key: `${p}|agg|${nome}|${r.g}`, testa: `Aggiungi <b>${r.g} g di ${esc(nome.toLowerCase())}</b>`, d: r.d, _p: Math.abs(r.d.carboidrati - need) });
  });
  const ruota = hashStr(data + p), rot = (x) => x.key.includes("|por|") ? 0 : ((hashStr(x.key) + ruota) % 7) * 0.5;   // «porta» resta sempre in testa
  return out.sort((a, b) => (a._p + rot(a)) - (b._p + rot(b)));
}
// grassi che mancano: grassi buoni a piccole dosi (mai nel pre-workout)
const FONTI_GRASSI = [["Olio EVO", 15], ["Mandorle", 30], ["Noci", 30], ["Avocado", 80]];
function mosseGrassi(data, p, m) {
  const A = window.ALIMENTI || {}, need = m.grassi, out = [];
  if (tipoFontiPasto(data, p) === "pre") return out;
  FONTI_GRASSI.forEach(([nome, massimo]) => {
    if (!A[nome] || MAI_CONSIGLIATI.test(nome)) return;
    const r = grammiCheCi(nome, need * 100 / A[nome][3], massimo, m); if (!r || r.d.grassi < Math.min(need * 0.5, 5)) return;
    out.push({ key: `${p}|agg|${nome}|${r.g}`, testa: `Aggiungi <b>${r.g} g di ${esc(nome.toLowerCase())}</b>`, d: r.d, _p: Math.abs(r.d.grassi - need) });
  });
  return out;
}
// divario piccolo (poche kcal o pochi grammi): ingredienti singoli per OGNI macro che manca, alternati (proteine, carboidrati, grassi) perché le prime scelte coprano macro diversi
function mosseSingole(data, p, m, scritto) {
  const c = mancantiColmabili(m);
  const liste = [
    m.proteine > 10 && c.proteine >= 6 ? mosseProteine(data, p, m, scritto) : [],
    m.carboidrati > 15 && c.carboidrati >= 10 ? mosseCarbo(data, p, m, scritto) : [],
    m.grassi > 8 && c.grassi >= 3.5 ? mosseGrassi(data, p, m) : [],
  ].filter(l => l.length);
  const out = [], visti = new Set();
  for (let i = 0; liste.some(l => i < l.length); i++) liste.forEach(l => { const x = l[i]; if (x && !visti.has(x.key)) { visti.add(x.key); out.push(x); } });
  return out;
}
// Pasto vuoto e nessuna ricetta che ci stia nelle kcal che restano: si propongono singoli alimenti (quello che manca, nei limiti del pasto)
function alimentiIdeaHTML(c) {
  if (!funzioneAttiva("consigli")) return "";   // gli alimenti singoli «per arrivare alle calorie» sono consigli
  try {
    if (pastoPassato(c.data, c.pasto)) return "";
    const m0 = mancaData(c.data), T = targetPastoDiario(c.data, c.pasto);
    const m = { kcal: Math.min(m0.kcal, T.kcal + 20), proteine: m0.proteine, carboidrati: Math.min(m0.carboidrati, T.carboidrati + 3), grassi: Math.min(m0.grassi, T.grassi + 1) };
    if (m.kcal < 40) return `<p class="hint">Niente che ci stia nelle kcal che restano</p>`;
    const pre = preWorkout(c.data, c.pasto), sp = eSpuntino(c.pasto);
    let mosse = mosseSingole(c.data, c.pasto, m, false);
    // la quota di questo pasto può essere piccola (restano altri pasti da fare): soglie più basse, poi i piccoli completamenti
    if (!mosse.length && m.carboidrati >= 5) mosse = mosseCarbo(c.data, c.pasto, m);
    if (!mosse.length && m0.proteine > 4) mosse = mosseProteine(c.data, c.pasto, m, false);
    if (!mosse.length && typeof piccoliCompletamenti === "function") mosse = piccoliCompletamenti(c.data, c.pasto, m);
    mosse = mosse.filter(x => !String(x.key).includes("|lig|") && !(sp && x.d.kcal > 320) && !(pre && x.d.grassi > 3) && !furbiScartati.has(x.key)
      && !(typeof alimentoEscluso === "function" && alimentoEscluso(String(x.key).split("|")[2] || ""))).slice(0, 3);   // mai cibi che hai escluso nel Profilo
    if (!mosse.length) return `<p class="hint">Niente che ci stia nelle kcal che restano</p>`;
    return `<h4 class="cosa-testa"><span>💡 Idee</span></h4><div class="sugg-ricette">${mosse.map(x => { const [, , nome, g] = x.key.split("|"); return `<button class="var-furbo lib-furbo" data-lib-add="${esc(nome)}" data-lib-g="${g}" data-lib-fisso="1">${x.testa}<em>${numeriMossa(x.d)}</em></button>`; }).join("")}</div>`;
  } catch (e) { return ""; }
}
// grassi o carboidrati sopra: per un pasto ancora vuoto, una versione leggera (proteina magra + verdura)
function mosseLeggere(data, p, m) {
  const A = window.ALIMENTI || {}, tipo = tipoFontiPasto(data, p);
  const voluti = Math.min(40, Math.max(m.proteine, 25));
  const magre = senzaProtAltriPasti((FONTI_PROT_PASTO[tipo] || []).filter(([n]) => A[n] && A[n][3] <= 3 && A[n][2] <= 5 && !/^Proteine .*in polvere/.test(n)), data, p, (x) => x[0]);
  const verdure = VERDURE_CONSIGLI.filter(v => A[v]);
  const out = [];
  magre.forEach(([nome, massimo], i) => {
    const kcalMax = sopraKcal(m) ? 200 : m.kcal + KCAL_EXTRA;   // se si è già sopra con le kcal, il pasto che resta può comunque essere leggero; altrimenti mai oltre quelle che restano
    for (let g = Math.min(massimo, Math.max(40, Math.ceil(voluti * 100 / A[nome][1] / 5) * 5)); g >= 40; g -= 10) {
      if (tipo !== "principale") { const d = macroDi(nome, g); if (d.kcal <= kcalMax) { out.push({ key: `${p}|agg|${nome}|${g}`, testa: `Leggero: <b>${g} g di ${esc(nome.toLowerCase())}</b>`, d }); break; } continue; }
      const v = verdure[(hashStr(data + p) + i) % verdure.length], dp = macroDi(nome, g), dv = macroDi(v, 200);
      const d = { kcal: dp.kcal + dv.kcal, proteine: dp.proteine + dv.proteine, carboidrati: dp.carboidrati + dv.carboidrati, grassi: dp.grassi + dv.grassi };
      if (d.kcal <= kcalMax) { out.push({ key: `${p}|lig|${nome}|${g}|${v}|200`, testa: `Leggero: <b>${g} g di ${esc(nome.toLowerCase())}</b> con <b>200 g di ${esc(v.toLowerCase())}</b>`, d }); break; }
    }
  });
  return out;
}
// un suggerimento tolto con lo swipe (cestino): sparisce e ne arriva un altro
function scartaSuggerimento(chiave) {
  furbiScartati.add(chiave);
  if (!document.getElementById("modal").hidden && document.querySelector("[data-cosa-mossa]")) aggiornaCosaAggiungere(); else if (liberoCtx) rirenderLibero();
}
// Calorie a posto ma un macro (grassi o carboidrati) molto sotto, con proteine in più: si porta un po' di una fonte proteica in eccesso
// a quanto serve e con le calorie liberate si aggiunge il macro che manca, nello stesso pasto. Un tocco applica entrambe le cose.
function mosseRiequilibra(data, mg) {
  const A = window.ALIMENTI || {}, m = mg.m, g = giornoDiario(data), PZ = window.PESO_PZ || {};
  let slots = momentiGiorno(data).filter(p => !pastoPassato(data, p));
  if (!slots.length && momentiGiorno(data).includes("cena")) slots = ["cena"];   // a cena passata si riequilibra la cena
  // «A pranzo:», «Allo spuntino:», «Al pre-workout:»: si capisce subito dove si fa
  const pref = (p) => { const n = nomePasto(p, data); return /^spuntino/.test(n) ? `Allo ${n}: ` : /^pre-workout/.test(n) ? `Al ${n}: ` : /^dopo/.test(n) ? `${n.charAt(0).toUpperCase() + n.slice(1)}: ` : `A ${n}: `; };
  const nm = (n) => esc(n.toLowerCase());
  const fonteDi = (macro, a) => macro === "grassi" ? a && a[3] >= 30 : fonteCarbo(a) || (a && a[2] >= 25);   // anche pane, piadine e wraps proteici: sono carboidrati
  const piu = [], scambi = [];
  // 1) senza toccare le proteine: un po' di più del carboidrato (o del grasso) che c'è già nel pasto, quanto ci sta nelle calorie che restano
  mg.squil.forEach(s => {
    const col = s.macro === "grassi" ? 3 : 2, kcalLibere = Math.max(0, m.kcal);
    g.pasti.forEach((p, pi) => {
      if (!slots.includes(p.pasto)) return;
      (p.ingredienti || []).forEach((ing, ii) => {
        const a = A[ing.nome], q = grammiIng(ing);
        if (!fonteDi(s.macro, a) || ing.unita === "q.b." || !(q > 0) || (a[1] >= 15 && a[2] < 25)) return;
        const frutto = PZ[ing.nome] >= 60, passo = frutto ? PZ[ing.nome] / 2 : s.macro === "grassi" ? 2 : 5;
        const gg = Math.floor(Math.min(s.g * 100 / a[col], kcalLibere * 100 / a[0], Math.max(q * 0.6, s.macro === "grassi" ? 10 : 30)) / passo) * passo;   // olio da 4 g: fino a +10 g, non +2
        if (!(gg > 0)) return;
        const d = macroDi(ing.nome, gg);
        if (d[s.macro === "grassi" ? "grassi" : "carboidrati"] < (s.macro === "grassi" ? 2 : 4)) return;
        if (s.macro === "grassi" ? d.carboidrati > Math.max(0, m.carboidrati) + 3 : d.grassi > Math.max(0, m.grassi) + 1) return;
        const nuova = Math.round(q + gg);
        piu.push({ key: `${p.pasto}|por|${pi}|${ii}|${nuova}`, testa: `${pref(p.pasto)}<b>${nm(ing.nome)}</b> da ${Math.round(q)} a <b>${nuova} g</b>`, d, _p: -d[s.macro === "grassi" ? "grassi" : "carboidrati"] });
      });
    });
  });
  // 2) scambi: un po' meno di una fonte di proteine vera (pollo, pesce, yogurt… non pane, piadine o wraps proteici, che sono carboidrati)
  //    e, nello stesso pasto, di più del carboidrato che c'è già (riso da 80 a 155 g); solo se non c'è, se ne aggiunge uno
  const eccP = Math.max(0, -m.proteine);
  if (eccP >= 8) g.pasti.forEach((p, pi) => {
    if (!slots.includes(p.pasto)) return;
    const tipo = tipoFontiPasto(data, p.pasto);
    (p.ingredienti || []).forEach((ing, ii) => {
      const a = A[ing.nome], q = grammiIng(ing);
      if (!a || ing.unita === "q.b." || !(a[1] >= 15) || a[2] >= 25 || !(q >= 60)) return;
      const ridG = Math.min(Math.round(q * 0.4 / 5) * 5, Math.floor(eccP * 100 / a[1] / 5) * 5);
      if (ridG < 20) return;
      const lib = macroDi(ing.nome, ridG), nuova = Math.round(q - ridG);
      mg.squil.forEach(s => {
        const col = s.macro === "grassi" ? 3 : 2, chiave = s.macro === "grassi" ? "grassi" : "carboidrati";
        const prova = (nome, gg) => { const add = macroDi(nome, gg), d = { kcal: add.kcal - lib.kcal, proteine: add.proteine - lib.proteine, carboidrati: add.carboidrati - lib.carboidrati, grassi: add.grassi - lib.grassi };
          if (d.kcal > m.kcal + 5 || (s.macro === "grassi" && d.carboidrati > Math.max(0, m.carboidrati) + 3) || (s.macro === "carboidrati" && d.grassi > Math.max(0, m.grassi) + 1)) return null;
          return { add, d }; };
        const jj = (p.ingredienti || []).findIndex((x, k) => k !== ii && fonteDi(s.macro, A[x.nome]) && x.unita !== "q.b." && !(A[x.nome][1] >= 15 && A[x.nome][2] < 25) && grammiIng(x) > 0);
        if (jj >= 0) {   // c'è già: si aumenta quello
          const x = p.ingredienti[jj], qx = grammiIng(x), ax = A[x.nome], passo = PZ[x.nome] >= 60 ? PZ[x.nome] / 2 : s.macro === "grassi" ? 2 : 5;
          for (let gg = Math.floor(Math.min(Math.max(qx * 1.2, s.macro === "grassi" ? 15 : 50), Math.min(s.g, 25) * 100 / ax[col]) / passo) * passo; gg >= passo; gg -= passo) {
            const r = prova(x.nome, gg); if (!r) continue;
            if (r.add[chiave] < Math.min(s.g * 0.4, 8)) break;
            const nx = Math.round(qx + gg);
            scambi.push({ key: `${p.pasto}|sc2|${pi}|${ii}|${nuova}|${jj}|${nx}`, testa: `${pref(p.pasto)}<b>${nm(ing.nome)}</b> da ${Math.round(q)} a <b>${nuova} g</b> e <b>${nm(x.nome)}</b> da ${Math.round(qx)} a <b>${nx} g</b>`, d: r.d, _p: Math.abs(r.add[chiave] - s.g) });
            break;
          }
          return;
        }
        const fonti = s.macro === "grassi" ? (tipo === "pre" ? [] : FONTI_GRASSI) : (FONTI_CARBO_PASTO[tipo] || []);
        for (const [nome, massimo] of fonti) {
          if (!A[nome] || MAI_CONSIGLIATI.test(nome) || (typeof alimentoEscluso === "function" && alimentoEscluso(nome))) continue;
          for (let gg = Math.min(massimo, Math.max(5, Math.ceil(Math.min(s.g, 20) * 100 / A[nome][col] / 5) * 5)); gg >= 5; gg -= 5) {
            const r = prova(nome, gg); if (!r) continue;
            if (r.add[chiave] < Math.min(s.g * 0.4, 8)) break;
            scambi.push({ key: `${p.pasto}|sco|${pi}|${ii}|${nuova}|${nome}|${gg}`, testa: `${pref(p.pasto)}<b>${nm(ing.nome)}</b> da ${Math.round(q)} a <b>${nuova} g</b> e aggiungi <b>${gg} g di ${nm(nome)}</b>`, d: r.d, _p: Math.abs(r.add[chiave] - s.g) });
            break;
          }
        }
      });
    });
  });
  const unici = (l) => l.filter((x, i, arr) => arr.findIndex(z => z.key === x.key) === i);
  const p1 = unici(piu.sort((x, y) => x._p - y._p)).slice(0, 2);
  const perPasto = new Set(), sc = unici(scambi.sort((x, y) => x._p - y._p)).filter(x => { const k = x.key.split("|")[0]; if (perPasto.has(k)) return false; perPasto.add(k); return true; });   // uno scambio per pasto
  return p1.concat(sc).slice(0, 4);
}
function cosaAggiungereHTML() {
  const data = dataDiario, sp = !giornataPronta(data) ? scartoPasti(data) : null;
  const m = sp && sp.voce ? sp.m : mancaData(data);   // a metà giornata si ragiona sui pasti già fatti, non sul totale del giorno
  const mg = sp && sp.voce ? { ok: false, testo: sp.voce.testo } : mancaGiornata(data);
  if (mg.ok) return `<h3 class="modal-title">Giornata completa ✓</h3>`;
  if (mg.squilibrio) {   // calorie ok ma un macro molto sotto: soluzioni per riequilibrare la giornata
    const mosse = mosseRiequilibra(data, mg).filter(x => !furbiScartati.has(x.key));
    return `<h3 class="modal-title">${esc(mg.testo)}</h3>
      ${mosse.length ? `<h4 class="cosa-testa"><span>⚖️ Riequilibra</span></h4><div class="sugg-ricette">${mosse.map(x => `<button class="var-furbo lib-furbo" data-furbo-k="${esc(x.key)}" data-cosa-mossa="${esc(x.key)}">${x.testa}<em>${numeriMossa(x.d)}</em></button>`).join("")}</div>` : `<p class="hint">Niente da spostare oggi: lo recuperi domani</p>`}`;
  }
  const gOggi = giornoDiario(data).pasti, usate = new Set();
  const basiC = new Set(gOggi.map(x => rilevaBaseCarbo(x)).filter(Boolean)), basiP = new Set(gOggi.map(x => rilevaBaseProt(x)).filter(Boolean));
  let momenti = momentiGiorno(data).filter(p => !pastoPassato(data, p));
  if (!momenti.length && momentiGiorno(data).includes("cena")) momenti = ["cena"];   // la sera, a cena passata, il completamento va nella cena
  const ultimo = momenti[momenti.length - 1];
  const mReale = mancaData(data);   // in «modalità leggera» m è spostato apposta: i piccoli completamenti guardano le kcal che restano davvero
  const poche = mReale.kcal >= 25 && mReale.kcal <= 220 && !sopraKcal(mReale);   // restano poche kcal: piccoli completamenti (olio, frutta secca, yogurt…)
  const righe = momenti.map(p => {
    const scritto = gOggi.some(x => x.pasto === p);
    const kcalPasto = gOggi.filter(x => x.pasto === p).reduce((a, x) => a + (x.kcal || 0), 0), spuntino = eSpuntino(p);
    const sopra = -m.carboidrati > Math.max(10, targetData(data).carboidrati * 0.05) || -m.grassi > Math.max(5, targetData(data).grassi * 0.1) || sopraKcal(m);
    const mp = m.proteine > 10;
    const piccolo = !sopra && (m.kcal <= 200 || Math.max(m.proteine, m.carboidrati, m.grassi) <= 25);   // poche kcal o pochi grammi da colmare: bastano ingredienti singoli, per ogni macro che manca
    let mosse = piccolo ? mosseSingole(data, p, m, scritto).filter(x => !(spuntino && kcalPasto + Math.max(0, x.d.kcal) > 320)) : [];
    if (!mosse.length) mosse = mp ? mosseProteine(data, p, m, scritto).filter(x => !(spuntino && kcalPasto + Math.max(0, x.d.kcal) > 320)) : [];   // mancano proteine: solo fonti di proteine, in ogni pasto che resta
    if (!mosse.length) mosse = scritto ? mosseCosaAggiungere(data, p, m).filter(x => !(spuntino && kcalPasto + Math.max(0, x.d.kcal) > 320)) : ideeCosaAggiungere(data, p, m, usate, basiC, basiP);
    if (!piccolo && !scritto && !mp && m.carboidrati > 15 && !sopra) mosse = mosse.concat(mosseCarbo(data, p, m).filter(x => !(spuntino && x.d.kcal > 320)));   // pasto vuoto e carboidrati che mancano: anche singoli alimenti, non solo ricette intere
    // pasto già scritto a cui mancano anche i carboidrati: oltre alle proteine, «porta le patate / il riso / il pane a…» (in seconda posizione, così si vede subito)
    if (scritto && mp && !sopra && m.carboidrati > 15) { const pc = mosseCarbo(data, p, m, true).filter(x => String(x.key).includes("|por|") && !mosse.some(y => y.key === x.key)); if (pc.length) mosse.splice(Math.min(1, mosse.length), 0, pc[0]); }
    if (!scritto && sopra) mosse = mosseLeggere(data, p, m).concat(mosse);                // grassi o carboidrati sopra: un pasto vuoto può essere leggero
    if (poche && p === ultimo) mosse = piccoliCompletamenti(data, p, mReale).concat(mosse);   // con poche kcal: quantità piccole che colmano quello che manca, nell'ultimo pasto
    mosse = mosse.filter((x, i, a) => a.findIndex(y => y.key === x.key) === i);
    mosse = mosse.filter(x => !furbiScartati.has(x.key));   // suggerimenti tolti con lo swipe
    mosse = mosse.filter(x => { const k = String(x.key || "").split("|"); return !((k[1] === "agg" && alimentoEscluso(k[2])) || (k[1] === "ric" && ricettaEsclusa(ricette.find(r => r.nome === k[2]) || {}))); });   // cibi che hai escluso nel Profilo
    if (!mosse.length) return "";
    const giro = cosaGiro[p] || 0;
    const verd = mosse.filter(x => x.verdura), altre = mosse.filter(x => !x.verdura);
    const pagine = Math.max(1, Math.ceil(altre.length / 2)), pg = giro % pagine;   // ↻: due idee nuove ogni volta, mai quelle appena viste
    const scelte = altre.slice(pg * 2, pg * 2 + 2).concat(verd.slice(0, 1));
    scelte.forEach(x => { if (x.nome) usate.add(x.nome); });
    return `<h4 class="cosa-testa"><span>${ICONA_PASTO[p]} ${esc(etichettaMomento(data, p))}</span>${pagine > 1 ? `<button class="cosa-altre" data-cosa-altre="${p}" aria-label="Altre idee">${ICONA_ALTRE}</button>` : ""}</h4>
      <div class="sugg-ricette">${scelte.map(x => `<button class="var-furbo lib-furbo" data-furbo-k="${esc(x.key)}" data-cosa-mossa="${esc(x.key)}">${x.testa}<em>${numeriMossa(x.d)}</em></button>`).join("")}</div>`;
  }).join("");
  return `<h3 class="modal-title">${esc(mg.testo)}</h3>
    ${camminataHTML(data)}
    ${righe ? `<p class="cosa-sez">🌙 Consigli furbi</p>` : ""}
    ${righe || `<p class="hint">${momentiGiorno(data).some(p => !pastoPassato(data, p)) ? "Niente che ci stia nelle kcal che restano" : "Giornata finita: lo recuperi domani"}</p>`}`;
}
function aggiornaCosaAggiungere() {   // riscrive il foglio senza riaprirlo (la posizione di scorrimento resta)
  if (document.getElementById("modal").hidden) return;
  const sh = document.querySelector(".modal-sheet"), y = sh ? sh.scrollTop : 0;
  document.getElementById("modal-content").innerHTML = cosaAggiungereHTML();
  if (sh) sh.scrollTop = y;
}
function apriCosaAggiungere() { editCtx = null; liberoCtx = null; cosaGiro = {}; furbiScartati.clear(); openModal(cosaAggiungereHTML()); }
// applica una mossa scelta nel foglio, direttamente sulla giornata
function applicaMossaCosa(data, key) {
  const [p, tipo, a, b, c, d, e] = key.split("|");
  const g = giornoDiario(data), prima = JSON.stringify(g);
  if (tipo === "ric") { if (aggiungiRicettaIn(data, p, a) < 0) return false; return prima; }
  if (tipo === "agg") {
    const x = { nome: a, pasto: p, passaggi: [], ingredienti: [{ nome: a, qta: +b, unita: "g", lock: true, cercato: a }] };
    aggiornaMacro(x); g.pasti.push(x);
  } else if (tipo === "sco") {   // riequilibra: meno di una fonte proteica e, nello stesso pasto, il macro che mancava
    const x = g.pasti[+a], ing = x && (x.ingredienti || [])[+b]; if (!ing) return false;
    const ingrPrima = clone(x.ingredienti);
    x.ingredienti[+b] = { nome: ing.nome, qta: +c, unita: UNITA_LIQUIDI.test(ing.nome) ? "ml" : "g", lock: true, cercato: ing.cercato || ing.nome };
    delete x.auto; rinominaLibero(x, ingrPrima);
    const y = { nome: d, pasto: p, passaggi: [], ingredienti: [{ nome: d, qta: +e, unita: "g", lock: true, cercato: d }] };
    aggiornaMacro(y); g.pasti.push(y);
  } else if (tipo === "sc2") {   // riequilibra: meno della fonte proteica e più del carboidrato (o grasso) già nello stesso pasto
    const x = g.pasti[+a], ing = x && (x.ingredienti || [])[+b], ing2 = x && (x.ingredienti || [])[+d]; if (!ing || !ing2) return false;
    const ingrPrima = clone(x.ingredienti), riga = (i, q) => ({ nome: i.nome, qta: q, unita: UNITA_LIQUIDI.test(i.nome) ? "ml" : "g", lock: true, cercato: i.cercato || i.nome });
    x.ingredienti[+b] = riga(ing, +c); x.ingredienti[+d] = riga(ing2, +e);
    delete x.auto; rinominaLibero(x, ingrPrima);
  } else if (tipo === "lig") {
    const x = { nome: `${a} con ${String(c).toLowerCase()}`, pasto: p, passaggi: [], ingredienti: [{ nome: a, qta: +b, unita: "g", lock: true, cercato: a }, { nome: c, qta: +d, unita: "g", lock: true, cercato: c }] };
    aggiornaMacro(x); g.pasti.push(x);
  } else {
    const pi = +a, ii = +b, x = g.pasti[pi], ing = x && (x.ingredienti || [])[ii]; if (!ing) return false;
    const ingrPrima = clone(x.ingredienti);
    if (tipo === "tol") x.ingredienti.splice(ii, 1);
    else if (tipo === "por") x.ingredienti[ii] = { nome: ing.nome, qta: +c, unita: UNITA_LIQUIDI.test(ing.nome) ? "ml" : "g", lock: true, cercato: ing.cercato || ing.nome };
    else { const nuovo = c; x.ingredienti[ii] = { nome: nuovo, qta: +d > 0 ? +d : Math.round(grammiIng(ing)), unita: UNITA_LIQUIDI.test(nuovo) ? "ml" : "g", lock: true, cercato: nuovo }; }
    if (!x.ingredienti.length) g.pasti.splice(pi, 1); else { delete x.auto; rinominaLibero(x, ingrPrima); if (!x.ricetta) unisciPastiLiberiIn(g, x.pasto); }
  }
  scriviGiorno(data, g);
  return prima;
}
// sotto l'avviso dei macro: quante calorie mancano ancora all'obiettivo del giorno. Un pasto passato e vuoto non si commenta:
// se non l'hai segnato, vuol dire che non l'hai fatto
function notaPastiVuotiHTML(data) {
  const T = targetData(data), manca = mancaData(data);
  return manca.kcal > T.kcal * 0.05 ? `<p class="nota">Mancano <b>${manca.kcal} kcal</b></p>` : "";
}
function notaFineGiornataHTML(data) {
  const T = targetData(data);
  const manca = mancaData(data);
  const sm = situazioneMacro(data);
  if (sm && (sm.sopraC || sm.sopraG || sm.indietroP || sm.finitiC || sm.raggiunti) && !sopraKcal(manca)) { // i macro li dicono già gli avvisi: qui solo le calorie
    return manca.kcal > T.kcal * 0.05 ? `<p class="nota">Mancano <b>${manca.kcal} kcal</b></p>` : "";
  }
  if (sopraKcal(manca))
    return "";   // l'avviso «Sopra di X kcal ›» di Oggi apre già i rimedi
  const sugg = suggerimentiMacro(manca);
  if (manca.kcal <= T.kcal * 0.05 && !sugg.length && !sopraKcal(manca)) return `<p class="nota ok">✅ Giornata in linea</p>`;
  const sg = sugg[0];
  // calorie finite ma un macro che manca: non si aggiunge niente (sforeresti), si scambia un alimento della cena
  if (sg && manca.kcal < 60 && !sopraKcal(manca))
    return `<p class="nota">Calorie finite · mancano ~${sg.manca} g di ${NOMI_MACRO[sg.macro]}</p>`;
  return `<p class="nota">${manca.kcal > 0 ? `Mancano <b>${manca.kcal} kcal</b>` : "Calorie ok"}${sg ? ` · ~${sg.manca} g di ${NOMI_MACRO[sg.macro]}` : ""}</p>`;
}

// -------- Vista "Oggi" --------
// Anello delle calorie: quanto hai mangiato rispetto all'obiettivo, al centro quanto manca
function anelloCalorieHTML(mangiate, obiettivo) {
  const R = 52, C = 2 * Math.PI * R;
  const frac = obiettivo > 0 ? mangiate / obiettivo : 0;
  const resto = Math.round(obiettivo - mangiate);
  const sopra = resto < 0;   // qualsiasi sforamento: il cerchio non è più viola
  const arco = Math.min(1, frac) * C;
  return `<button class="anello" data-apri-settimana aria-label="${resto >= 0 ? `${resto} kcal da mangiare` : `${-resto} kcal sopra`}, apri la settimana">
    <svg viewBox="0 0 120 120" class="${sopra ? "sopra" : ""}">
      <circle cx="60" cy="60" r="${R}" class="an-fondo"/>
      ${arco > 0.5 ? `<circle cx="60" cy="60" r="${R}" class="an-arco" stroke-dasharray="${arco.toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 60 60)"/>` : ""}
    </svg>
    <span class="an-centro ${sopra ? "sopra" : ""}"><b>${Math.abs(resto)}</b><small>${resto >= 0 ? "da mangiare" : "sopra"}</small><em>${Math.round(mangiate)} / ${obiettivo}</em></span>
  </button>`;
}
// Riga compatta di un macro: nome e grammi, con barretta colorata
function macroCompattoHTML(nome, k, val, tot, pct) {
  const w = tot > 0 ? Math.min(100, val / tot * 100) : 0;
  const sopra = Math.round(val) > tot;                    // contorno bianco e "+N" appena superi l'obiettivo, anche di poco
  const piu = sopra ? Math.round(val) - tot : 0;
  return `<div class="mc">
    <div class="mc-top"><span><i class="dot-${k}"></i>${nome}</span><span>${piu ? `<em class="mc-piu">+${piu}</em> ` : ""}<b>${Math.round(val)}</b>/${tot}<span class="mc-u"> g</span></span></div>
    <div class="mc-bar"><span class="mb-${k}${sopra ? " sopra" : ""}" style="width:${w}%"></span></div>
  </div>`;
}
function fmtGiornoLungo(data) {
  const s = new Date(data + "T12:00").toLocaleDateString("it-IT", { weekday: "long", day: "numeric", month: "long" });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function barraProgressoHTML(nome, cls, val, tot, pct) {
  const w = tot > 0 ? Math.min(100, val / tot * 100) : 0;
  const resta = Math.round(tot - val);
  const sopra = resta < 0;                                  // stessa regola di "Oggi": contorno bianco appena c'è un eccesso
  return `<div class="prog">
    <div class="prog-top"><span><i class="${cls}"></i>${nome}${pct !== null ? ` <em>${pct}%</em>` : ""}</span>
      <span><b>${Math.round(val)}</b> / ${tot} g${resta < 0 ? ` <em class="${sopra ? "sopra" : ""}">+${-resta}</em>` : ""}</span></div>
    <div class="prog-bar"><span class="${cls.replace("dot-", "mb-")}${sopra ? " sopra" : ""}" style="width:${w}%"></span></div>
  </div>`;
}
document.addEventListener("change", (e) => {   // quanto dura uno sport quel giorno (o nella settimana tipo): l'obiettivo del giorno si aggiorna
  if (!sceltaAllen || !e.target.matches || !e.target.matches("[data-allen-dur]")) return;
  const id = e.target.dataset.allenDur, sp = leggiProfilo().sport.find(x => x.id === id), v = parseFloat(String(e.target.value).replace(",", "."));
  if (!sp) return;
  if (!(v > 0) || v === durataSport(sp)) delete sceltaAllen.dur[id]; else sceltaAllen.dur[id] = sp.perKm ? Math.round(v * 10) / 10 : Math.round(v);   // uguale al solito: non serve scriverla
  const sh = document.querySelector("#modal .modal-sheet"), sc = sh ? sh.scrollTop : 0;
  document.getElementById("modal-content").innerHTML = sceltaAllenHTML(); if (sh) sh.scrollTop = sc;
});
document.addEventListener("click", (e) => {   // Oggi: l'ora di uno sport con − e ＋, solo per quel giorno
  const b = e.target.closest && e.target.closest('[data-ora-step^="oggi|"]'); if (!b || !sceltaAllen || !sceltaAllen.ore) return;
  const [, id, dir] = b.dataset.oraStep.split("|");
  sceltaAllen.ore[id] = passoOra(typeof sceltaAllen.ore[id] === "number" ? sceltaAllen.ore[id] : null, +dir);
  const v = b.closest(".ora-step").querySelector(".ora-val"); if (v) { v.textContent = fmtOra(sceltaAllen.ore[id]); v.classList.remove("vuota"); }   // senza ridisegnare: niente salti
});
document.addEventListener("change", (e) => {   // Oggi: l'ora di uno sport, solo per quel giorno
  if (!sceltaAllen || !sceltaAllen.ore || !e.target.matches || !e.target.matches("[data-allen-ora-sport]")) return;
  const h = oraDa(e.target.value); if (h === null) delete sceltaAllen.ore[e.target.dataset.allenOraSport]; else sceltaAllen.ore[e.target.dataset.allenOraSport] = h;
});
// -------- Scelta degli sport di un giorno (o di un giorno della settimana tipo) --------
let sceltaAllenOre = null;   // le ore scelte per gli sport del giorno (passano al salvataggio)
// l'ora di ogni sport in quel giorno: quella scelta in Oggi, altrimenti la sua ora abituale (Profilo), altrimenti l'orario abituale di prima
function oreSportGiorno(data) {
  const g = giornoDiario(data), pf = leggiProfilo(), out = {};
  pf.sport.forEach(sp => { const h = g.ore && typeof g.ore[sp.id] === "number" ? g.ore[sp.id] : typeof sp.ora === "number" ? sp.ora : typeof pf.allenOra === "number" ? pf.allenOra : null; if (h !== null) out[sp.id] = h; });
  return out;
}
// gli allenamenti di un giorno (da Oggi, o precompilati a voce: chiave = sport e durate, ore = { sport: ora })
function apriAllenamentiGiorno(d, chiave, ore) {
  apriSceltaAllenamenti(`Allenamenti · ${d === oggiISO() ? "oggi" : fmtGiornoLungo(d)}`, chiave !== undefined ? chiave : giornoDiario(d).tipo,
    (k) => { const gg = giornoDiario(d); gg.tipo = k;
      if (sceltaAllenOre) { const ids = sportDelTipo(k), o = {}; ids.forEach(id => { if (typeof sceltaAllenOre[id] === "number") o[id] = sceltaAllenOre[id]; }); if (Object.keys(o).length) { gg.ore = o; delete gg.orario; } else delete gg.ore; }   // le ore di quel giorno
      scriviGiorno(d, gg); }, () => { closeModal(); renderOggi(); }, d);
  if (ore && sceltaAllen && sceltaAllen.ore) { Object.assign(sceltaAllen.ore, ore); document.getElementById("modal-content").innerHTML = sceltaAllenHTML(); }
  if (chiave !== undefined) setTimeout(() => { const o = document.querySelector("#modal .allen-ore"); if (o) o.scrollIntoView({ block: "center" }); }, 60);   // compilata a voce: si vedono subito durata e ora
}
let sceltaAllen = null; // { titolo, sel: Set di id sport, salva(chiave), dopo() }
function apriSceltaAllenamenti(titolo, chiave, salva, dopo, data) {
  sceltaAllen = { titolo, sel: new Set(sportDelTipo(chiave)), salva, dopo, data, ore: data ? oreSportGiorno(data) : null, dur: durateDelTipo(chiave) };   // dur: quanto dura ogni sport quel giorno (se diverso dal solito)
  editCtx = null;
  openModal(sceltaAllenHTML());
}
function sceltaAllenHTML() {
  const c = sceltaAllen;
  const info = TIPI_GIORNATA[chiaveTipo([...c.sel], c.dur)];
  return `<h3 class="modal-title">${esc(c.titolo)}</h3>
    <div class="sport-griglia">
      ${leggiProfilo().sport.filter(sp => !sp.nascosto || c.sel.has(sp.id)).map(sp => `<button class="sport-btn ${c.sel.has(sp.id) ? "on" : ""}" data-allen-sport="${sp.id}">
        <span class="sb-ico">${sp.icona}</span><b>${esc(sp.nome)}</b><small>~${kcalSport(sp)} kcal</small></button>`).join("")}
      <button class="sport-btn ${c.sel.size ? "" : "on"}" data-allen-riposo><span class="sb-ico">😴</span><b>Riposo</b><small>niente sport</small></button>
    </div>
    ${c.sel.size ? `<p class="hint">${c.ore ? "Quanto dura e a che ora, più o meno: servono a calcolare le calorie e a capire quale pasto viene prima e quale dopo." : "Quanto dura, di solito: serve a calcolare le calorie del giorno."}</p>
      <div class="allen-ore">${leggiProfilo().sport.filter(sp => c.sel.has(sp.id)).map(sp => { const v = durataSport(sp, c.dur[sp.id]);
        // due righe chiare: il nome; sotto «Durata [60] min» e «Ora − 18:30 ＋»
        return `<div class="allen-riga"><span class="allen-nome">${sp.icona} ${esc(sp.nome)}</span>
          <div class="allen-campi"><label class="allen-dur"><small>Durata</small><input class="qta-input" type="text" inputmode="decimal" autocomplete="off" data-allen-dur="${sp.id}" value="${sp.perKm ? fmtKm(v) : v}"><em>${sp.perKm ? "km" : "min"}</em></label>
          ${c.ore && sp.id !== "camminata" ? `<div class="allen-ora"><small>Ora</small>${oraStepHTML("oggi", sp.id, typeof c.ore[sp.id] === "number" ? c.ore[sp.id] : null)}</div>` : ""}</div></div>`; }).join("")}</div>` : ""}
    <div class="allen-anteprima">Obiettivo del giorno: <b>${info.target.kcal} kcal</b> · P ${info.target.proteine} · C ${info.target.carboidrati} · G ${info.target.grassi} g</div>
    <button class="btn-link link-ricette" data-azione="profilo">Aggiungi o modifica gli sport (Profilo) ›</button>
    <div class="lib-footer"><button class="btn lib-salva" data-allen-salva>✓ Salva</button></div>`;
}

// -------- Schermata principale: Oggi | Settimana --------
let vistaHome = "oggi";
let offsetSettHome = 0; // 0 = questa settimana, -1 = scorsa, +1 = prossima
function vaiA(dove, data) {
  const oggi = oggiISO();
  if (dove === "oggi") { vistaHome = "oggi"; dataDiario = oggi; }
  else if (dove === "ieri") { vistaHome = "oggi"; dataDiario = addGiorniISO(oggi, -1); }
  else if (dove === "data" && data && data <= oggi) { vistaHome = "oggi"; dataDiario = data; }
  else if (dove === "settimana") { vistaHome = "settimana"; offsetSettHome = 0; }
  else if (dove === "settimana-prossima") { vistaHome = "settimana"; offsetSettHome = 1; }
  if (typeof giornoSelSett !== "undefined") giornoSelSett = null;
  renderOggi(); paginaInCima();
}
// quanti giorni (fino a oggi) hanno almeno un pasto registrato: sotto i 3 Settimana e Andamento mostrano un benvenuto
function giorniRegistratiN() { const oggi = oggiISO(), d = leggiDiarioSolaLettura(); return Object.keys(d).filter(k => k <= oggi && d[k] && (d[k].pasti || []).length).length; }
function renderSettimanaHome(cont) {
  const oggi = oggiISO();
  const lun = addGiorniISO(addGiorniISO(oggi, -indiceSettimana(oggi)), offsetSettHome * 7);
  const p = pianoSettimana(lun);
  const titolo = offsetSettHome === 0 ? "Questa settimana" : offsetSettHome === -1 ? "Settimana scorsa" : offsetSettHome === 1 ? "Settimana prossima" : `${fmtData(p.date[0])} – ${fmtData(p.date[6])}`;
  cont.innerHTML = `
    ${recuperoHTML(oggi)}
    <div class="oggi-nav">
      <button class="nav-btn" data-sett-home="-1" aria-label="Settimana precedente">‹</button>
      <div class="oggi-data"><b>${titolo}</b><span>${fmtData(p.date[0])} – ${fmtData(p.date[6])}</span></div>
      <button class="nav-btn" data-sett-home="1" aria-label="Settimana successiva" ${offsetSettHome >= 1 ? "disabled" : ""}>›</button>
    </div>
    <div class="oggi-card">${budgetSettimanaHTML(lun, giorniRegistratiN() < 3)}</div>
    <div class="gs-lista">${giorniSettimanaHTML(lun)}</div>`;
}

function renderOggi() {
  const cont = document.getElementById("oggi");
  if (!cont) return;
  allineaOggi();
  if (document.getElementById("modal").hidden && typeof segnaTab === "function") segnaTab(vistaHome); // scheda evidenziata nella barra in basso
  if (vistaHome === "settimana" && typeof budgetSettimanaHTML === "function") { renderSettimanaHome(cont); return; }
  const data = dataDiario;
  const g = giornoDiario(data);
  const T = targetData(data);
  const t = sommaMacro(g.pasti);
  const restoKcal = Math.round(T.kcal - t.kcal);
  const isOggi = data === oggiISO();
  const prox = prossimoPasto(data);
  const pct = g.pasti.length ? pctMacro(t) : null;
  // i pasti nell'ordine della giornata; per ogni momento i pasti inseriti oppure un riquadro vuoto
  const righe = momentiTutti(data).map(momento => {
    const inseriti = g.pasti.map((p, k) => ({ p, k })).filter(x => x.p.pasto === momento);
    // pasto già inserito: un solo riquadro con i nomi dei piatti; toccandolo si vede l'elenco dei piatti
    if (inseriti.length) {
      const kcal = inseriti.reduce((a, x) => a + (x.p.kcal || 0), 0);
      const nomi = inseriti.map(x => nomeConQuantita(x.p)).join(", ");
      // spunta «Ho mangiato»: toccabile solo oggi e prima dell'orario del pasto; dopo diventa viola da sola e non si tocca più
      const toccabile = data === oggiISO() && !pastoPassatoOrario(data, momento), segnato = pastoSegnato(data, momento);
      const attrCheck = toccabile ? `role="button" tabindex="0" data-segna-mangiato="${momento}" aria-label="${segnato ? "Annulla «Ho mangiato»" : "Segna come mangiato"}"` : `aria-label="${pastoPassato(data, momento) ? "mangiato" : "registrato"}"`;
      return `<div class="pasto-gruppo ${data >= oggiISO() && !pastoPassato(data, momento) ? "auto" : ""}${pastoPassato(data, momento) ? " passato" : ""}" data-momento="${momento}">
        <button class="pasto-riga fatto" data-oggi-momento="${momento}">
        <span class="pr-icona">${ICONA_PASTO[momento]}</span>
        <span class="pr-testo"><small>${etichettaMomento(data, momento)}</small><b class="pr-nomi">${esc(nomi)}</b>${consiglioOrarioHTML(data, momento)}</span>
        <span class="pr-kcal">${Math.round(kcal)}<small> kcal</small></span><span class="pr-check${toccabile ? " tocca" : ""}" ${attrCheck}><svg viewBox="0 0 22 22" aria-hidden="true"><path d="M6.2 11.4l3.3 3.3 6.3-6.9" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"/></svg></span></button>
      </div>`;
    }
    const next = momento === prox;
    const quota = next ? targetPastoDiario(data, momento).kcal : null;
    return `<button class="pasto-riga vuoto ${next ? "prossimo" : ""}" data-oggi-scrivi="${momento}" data-momento="${momento}">
        <span class="pr-icona">${ICONA_PASTO[momento]}</span>
        <span class="pr-testo"><small>${etichettaMomento(data, momento)}</small><b>${next ? "Cosa mangi?" : "＋"}</b>${consiglioOrarioHTML(data, momento)}</span>
        <span class="pr-kcal">${next ? `~${quota}<small> kcal</small>` : ""}</span></button>`;
  }).join("");

  const avvisoOggi = avvisiMacroHTML(data);   // un solo messaggio in basso: l'avviso, altrimenti la nota
  cont.innerHTML = `
    ${typeof recuperoHTML === "function" ? recuperoHTML(data) : ""}
    <div class="oggi-nav">
      <button class="nav-btn" data-oggi-giorno="-1" aria-label="Giorno precedente">‹</button>
      <div class="oggi-data"><b>${isOggi ? "Oggi" : fmtGiornoLungo(data)}</b>
        ${funzioneAttiva("allenamenti") ? `<button class="tipo-btn" data-scegli-allen-data="${data}">${TIPI_GIORNATA[g.tipo].icone} ${esc(TIPI_GIORNATA[g.tipo].label)} <span class="caret">▾</span></button>` : ""}</div>
      <button class="nav-btn" data-oggi-giorno="1" aria-label="Giorno successivo">›</button>
    </div>
    <div class="oggi-card riepilogo">
      ${anelloCalorieHTML(t.kcal, T.kcal)}
      <div class="rp-macro">
        ${macroCompattoHTML("Proteine", "p", t.proteine, T.proteine, pct && pct.p)}
        ${macroCompattoHTML("Carboidrati", "c", t.carboidrati, T.carboidrati, pct && pct.c)}
        ${macroCompattoHTML("Grassi", "g", t.grassi, T.grassi, pct && pct.g)}
      </div>
    </div>
    <div class="oggi-pasti">${righe}
      ${avvisoOggi ? avvisoOggi + notaPastiVuotiHTML(data) : (giornataPronta(data) && mancaGiornata(data).ok ? `<p class="nota ok">✅ Giornata in linea</p>` : !prox && !giornataPronta(data) ? notaFineGiornataHTML(data) : "")}
      <div class="oggi-azioni">
        ${(() => {   // un solo comando alla volta: se c'è qualcosa da riempire "Compila", altrimenti "Cambia menu" (anche se i pasti li hai scritti tu)
          if (data < oggiISO()) return "";   // «Compila» e «Cambia menu» ci sono per tutti: senza ricettario compongono i pasti con alimenti singoli
          // un pasto vuoto, ma solo se resta abbastanza da riempirlo (con la giornata già in linea «Compila» non farebbe niente)
          const vuoto = momentiGiorno(data).some(s => !g.pasti.some(x => x.pasto === s) && !pastoPassato(data, s)) && (!g.pasti.length || mancaData(data).kcal >= 80);
          if (vuoto)   // solo la scritta, sottolineata a puntini (niente pulsante pieno né spiegazione)
            return `<button class="btn-link btn-compila" data-compila-giorno>✨ <span class="sotto-punti">Compila i pasti del giorno</span></button>`;
          if (!g.pasti.some(x => !pastoPassato(data, x.pasto))) return "";
          return `<button class="btn-link btn-cambia" data-rigenera-giorno>🎲 <span class="sotto-punti">Cambia menu del giorno</span></button>`;
        })()}
      </div>
    </div>
  `;
  initTrascinaPasti();
}

// Tenendo premuto un pasto lo si trascina su un altro momento (es. colazione ↔ spuntino): i due si scambiano di posto.
// Se l'altro momento è vuoto, il pasto ci si sposta.
let _sortOggi = null;
function initTrascinaPasti() {
  if (_sortOggi) { try { _sortOggi.destroy(); } catch (e) {} _sortOggi = null; }
  const box = document.querySelector("#oggi .oggi-pasti");
  if (!box || typeof Sortable === "undefined") return;
  _sortOggi = Sortable.create(box, {
    animation: 150, delay: 180, delayOnTouchOnly: true, preventOnFilter: false,
    draggable: "[data-momento]",
    onEnd: (e) => { if (e.oldIndex !== e.newIndex) spostaPasto(dataDiario, e.oldIndex, e.newIndex); },
  });
}
function spostaPasto(data, da, a) {
  const m = momentiTutti(data), md = m[da], ma = m[a];
  if (!md || !ma) return;
  const g = giornoDiario(data);
  g.pasti.forEach(p => { if (p.pasto === md) p.pasto = ma; else if (p.pasto === ma) p.pasto = md; });
  scriviGiorno(data, g);
  setTimeout(renderOggi, 0);   // dopo che SortableJS ha finito di muovere il DOM
}

// Piatti già mangiati in un pasto (es. tutta la colazione), in cima al pannello del pasto;
// toccando un piatto si aprono i suoi ingredienti
// Come si legge una quantità: "Yogurt greco 235 g", "1 mela", "2 cucchiai" (+ peso in g e quanto pesare da crudo riso, pasta…)
function titoloIngredienteHTML(ing) {
  const u = unitaDi({ nome: ing.nome }), gu = grammiPerUnita(ing.nome, u);
  const conta = gu ? (+ing.qta || 0) / gu : 0;
  const unitaTesto = u === "cucchiaio" ? (Math.abs(conta - 1) < 0.05 || conta < 1 ? "cucchiaio" : "cucchiai") : u === "cucchiaino" ? (Math.abs(conta - 1) < 0.05 || conta < 1 ? "cucchiaino" : "cucchiaini") : u;
  const grammi = UNITA_LIQUIDI.test(ing.nome) ? "ml" : "g";
  const qta = gu ? `${fmtQta(conta)} ${unitaTesto}` : `${Math.round(+ing.qta || 0)} ${grammi}`;
  const crudo = /cott/i.test(ing.nome) ? crudoLabel(ing.nome, +ing.qta || 0) : null;   // riso, pasta… cotti: quanto pesarli da crudo
  const peso = [gu ? `${Math.round(+ing.qta || 0)} ${grammi}` : "", crudo || ""].filter(Boolean).join(" · "); // cucchiai e pezzi: anche il peso in grammi
  const aPezzi = u === "pz" && gu; // a pezzi: "1 Mela"; altrimenti "Yogurt greco 235 g"
  return (aPezzi ? esc(nomeConNumero(ing.nome, conta, true)) : `${esc(ing.nome)} <em class="pm-qta">${esc(qta)}</em>`) + (peso ? ` <em class="pm-peso">· ${esc(peso)}</em>` : "");
}

// Dalla lista "Tutte le ricette": aggiunge la ricetta (adattata alle kcal del pasto) al pasto che stavi scrivendo
// A quale pasto di quel giorno va una ricetta, se non scegli tu: colazione → colazione, spuntini → spuntino (o pre-workout nei giorni di sport)
function pastoPerRicetta(r, data) {
  if (r.pasto === "colazione") return "colazione";
  if (r.pasto === "spuntino") return r.preworkout && preSera(data) ? "spuntino" : "mattina";   // con l'allenamento di mattina lo spuntino della mattina è già il pre-workout
  if (r.pasto === "pranzo" || r.pasto === "cena") return r.pasto;
  return oraDecimale() < orariPasti().spuntino ? "pranzo" : "cena";   // prima della merenda/pre-workout è il pranzo
}
function aggiungiRicettaAlPasto(nome, mod) {   // mod: le quantità scelte nel riepilogo (se le hai modificate prima di aggiungere)
  const c0 = contestoAgg || { data: dataDiario, pasto: null, fatte: new Set() };
  const r = ricette.find(x => x.nome === nome && (!c0.pasto || x.pasto === c0.pasto)) || ricette.find(x => x.nome === nome);
  if (!r) return;
  const c = { data: c0.data, pasto: c0.pasto || pastoPerRicetta(r, c0.data), fatte: c0.fatte };
  const ps = porzioneSuMisura(r, targetResiduoPasto(c.data, c.pasto));
  const g = giornoDiario(c.data);
  const voci = mod && mod.nome === nome ? mod.items.filter(x => +x.qta > 0) : ps.items.map(x => Object.assign({}, x, { qta: qtaPezziInteri(x.nome, unitaDi({ nome: x.nome }), x.qta) })).filter(x => +x.qta > 0);   // le quantità che hai scelto tu, altrimenti quelle su misura
  const k = mod && mod.nome === nome && mod.k ? mod.k : ps.k;   // le porzioni scelte nel passo «Quante porzioni?»
  const nomeP = mod && mod.nome === nome && mod.k ? (r._orig || (mod.k !== 1 && typeof ricettaAPezzi === "function") ? nomeRicettaConPezzi(r._orig ? r : ricettaAPezzi(r.nome), k) : r.nome) : ps.nome;
  const p = { nome: nomeP, pasto: c.pasto, passaggi: [], ricetta: r.nome, nPezzi: k,
    ingredienti: voci.map(x => Object.assign({ nome: x.nome, qta: +x.qta, unita: "g", lock: true, cercato: x.cercato || x.nome }, x.u && x.u !== "g" ? { vis: x.u } : {})) };
  aggiornaMacro(p);
  g.pasti.push(p);
  scriviGiorno(c.data, g);
  c.fatte.add(nome);
  renderOggi();
  if (typeof aggiornaListaRicette === "function") aggiornaListaRicette();
  const testo = `✓ ${r.nome} aggiunta a ${nomePasto(c.pasto, c.data)}${c.data === oggiISO() ? "" : " · " + fmtGiornoLungo(c.data)}`;
  const idx = g.pasti.length - 1;
  // se si può rendere più leggera, il banner porta subito ai consigli "Più fit"
  const fit = typeof mosseFit === "function" ? mosseFit({ items: p.ingredienti.map(x => ({ nome: x.nome, qta: x.qta })) }) : [];
  if (fit.length) avviso(testo, "Più fit ›", () => { contestoAgg = null; closeModal(); renderOggi(); apriPastoDiario(c.data, idx); }, true);
  else avviso(testo);
}

function cambiaGiornoDiario(delta) {
  const d = new Date(dataDiario + "T12:00");
  d.setDate(d.getDate() + delta);
  const iso = d.toISOString().slice(0, 10);
  if (iso > addGiorniISO(oggiISO(), 60)) return; // si può guardare e pianificare avanti fino a 2 mesi
  dataDiario = iso;
  // se il giorno nuovo è più corto la pagina non si accorcia: altrimenti, scesi in basso, tutto salterebbe su.
  // Lo spazio in più se ne va quando torni in cima
  const cont = document.getElementById("oggi");
  if (cont && scrollY > 0) cont.style.minHeight = Math.max(cont.offsetHeight, parseFloat(cont.style.minHeight) || 0) + "px";
  renderOggi();
}
addEventListener("scroll", () => { if (scrollY < 5) { const cont = document.getElementById("oggi"); if (cont && cont.style.minHeight) cont.style.minHeight = ""; } }, { passive: true });

// -------- Viste: Oggi (principale) / Piano settimana --------
// (resta una sola vista: Oggi)
function mostraVista() { paginaInCima(); renderOggi(); }
const vistaCorrente = () => "oggi";

document.addEventListener("DOMContentLoaded", () => {
  adattaDatiRipristinati();
  try { migraNoPeperoni(); } catch (e) {}
  try { migraNomiRicette(); } catch (e) {}
  try { migraPastaSemola(); } catch (e) {}
  mostraVista("oggi");
  document.querySelectorAll("[data-vista]").forEach(b => b.addEventListener("click", () => mostraVista(b.dataset.vista)));

  const oggi = document.getElementById("oggi");
  // swipe sulla parte in alto (data e riepilogo): a sinistra il giorno dopo, a destra il giorno prima
  let _sw = null;
  oggi.addEventListener("touchstart", (e) => {
    const zona = e.target.closest && e.target.closest(".oggi-nav, .oggi-card.riepilogo");
    _sw = zona && e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  oggi.addEventListener("touchend", (e) => {
    if (!_sw || !e.changedTouches.length) return;
    const dx = e.changedTouches[0].clientX - _sw.x, dy = e.changedTouches[0].clientY - _sw.y; _sw = null;
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.5) return;   // solo un gesto chiaramente orizzontale
    const btn = oggi.querySelector(`[data-oggi-giorno="${dx < 0 ? 1 : -1}"]`);
    if (btn) btn.click();
  }, { passive: true });
  oggi.addEventListener("click", (e) => {
    const sa = e.target.closest("[data-scegli-allen-data]");
    if (sa) { apriAllenamentiGiorno(sa.dataset.scegliAllenData); return; }
    const sh = e.target.closest("[data-sett-home]");
    if (sh) { offsetSettHome = Math.min(1, offsetSettHome + +sh.dataset.settHome); giornoSelSett = null; renderOggi(); return; }
    const ag = e.target.closest("[data-apri-giorno]");
    if (ag) {   // un giorno passato della settimana: si apre in Oggi con quello che hai mangiato; dall'avviso si torna alla settimana
      const daSett = vistaHome === "settimana", off = offsetSettHome;
      dataDiario = ag.dataset.apriGiorno; vistaHome = "oggi"; renderOggi(); window.scrollTo(0, 0);
      if (daSett) avviso(`📅 ${new Date(dataDiario + "T12:00").toLocaleDateString("it-IT", { weekday: "long", day: "numeric" })}: cosa hai mangiato`, "‹ Settimana", () => { vistaHome = "settimana"; offsetSettHome = off; renderOggi(); window.scrollTo(0, 0); });
      return;
    }
    const nav = e.target.closest("[data-oggi-giorno]");
    if (nav) { cambiaGiornoDiario(+nav.dataset.oggiGiorno); return; }
    const scrivi = e.target.closest("[data-oggi-scrivi]");
    if (scrivi) {
      apriPastoDiario(dataDiario, null, scrivi.dataset.oggiScrivi); return;
    }
    if (!e.target.closest("[data-avviso-ok]") && e.target.closest("[data-avviso-cosa]")) { apriCosaAggiungere(); return; }
    const okA = e.target.closest("[data-avviso-ok]");
    if (okA) {
      const p = okA.closest(".avviso");
      const tutti = leggiAvvisiVisti(); const g = tutti[dataDiario] = tutti[dataDiario] || {};
      g[okA.dataset.avvisoOk] = +okA.dataset.v;
      for (const k of Object.keys(tutti)) if (k < addGiorniISO(oggiISO(), -7)) delete tutti[k]; // niente archivio vecchio
      try { localStorage.setItem("mp_avvisi", JSON.stringify(tutti)); } catch (err) {}
      if (p) { p.classList.add("sparisce"); setTimeout(() => renderOggi(), 220); } else renderOggi();
      return;
    }
    const sm = e.target.closest("[data-segna-mangiato]");
    if (sm) {   // spunta «Ho mangiato»: segna o toglie il segno, senza aprire il pasto
      e.stopPropagation(); e.preventDefault();
      const momento = sm.dataset.segnaMangiato, g = giornoDiario(dataDiario), m = new Set(g.mangiati || []);
      if (m.has(momento)) m.delete(momento); else m.add(momento);
      if (m.size) g.mangiati = [...m]; else delete g.mangiati;
      scriviGiorno(dataDiario, g); renderOggi(); return;
    }
    const mom = e.target.closest("[data-oggi-momento]");
    if (mom) { apriPastoDiario(dataDiario, null, mom.dataset.oggiMomento); return; }
    if (e.target.closest("[data-rigenera-giorno]")) {
      // sostituisce tutti i pasti non ancora passati (anche quelli scritti da te): spunta un pannello dal basso con «Annulla» / «Cambia», perché ci si finisce per sbaglio subito dopo «Compila i pasti»
      const giorno = dataDiario;
      chiediConferma("Cambiare il menu?", "Sostituisce i pasti non ancora passati", "Cambia", () => {
        if (dataDiario !== giorno) return;
        const r = rigeneraGiorno(dataDiario);
        renderOggi();
        if (!r.messe) { avviso("Nessuna alternativa che stia nei tuoi valori", "", () => {}); return; }
        avviso("✓ Pasti cambiati", "Annulla", () => { annullaPianificazione(r.prima); renderOggi(); });
      });
      return;
    }
    if (e.target.closest("[data-compila-giorno]")) {
      try { localStorage.setItem("mp_compila_usato", "1"); } catch (e) {}   // usato una volta: la spiegazione non serve più
      if (typeof vibra === "function") vibra();
      const r = pianificaSettimana(dataDiario, dataDiario);
      renderOggi(); if (r.messe) avviso("✓ Pasti pronti", "Annulla", () => { annullaPianificazione(r.prima); renderOggi(); });
      return;
    }
  });
  oggi.addEventListener("change", (e) => {
    if (!e.target.classList.contains("oggi-tipo")) return;
    const g = giornoDiario(dataDiario);
    g.tipo = e.target.value;
    scriviGiorno(dataDiario, g);
    renderOggi();
  });

  // Elenco dei piatti di un pasto
  // foglio "Cosa aggiungo?" (dall'avviso di quello che manca)
  document.getElementById("modal-content").addEventListener("click", (e) => {
    const mo = e.target.closest("[data-cosa-mossa]"), alt = e.target.closest("[data-cosa-altre]");
    if (!mo && !alt) return;
    if (alt) { cosaGiro[alt.dataset.cosaAltre] = (cosaGiro[alt.dataset.cosaAltre] || 0) + 1; aggiornaCosaAggiungere(); return; }
    const data = dataDiario, prima = applicaMossaCosa(data, mo.dataset.cosaMossa);
    if (prima === false) return;
    closeModal(); renderOggi(); window.scrollTo(0, 0);   // scelto: si chiude e vedi tutta la giornata in Oggi
    avviso("✓ Fatto", "Annulla", () => { scriviGiorno(data, JSON.parse(prima)); renderOggi(); });
  });
  document.getElementById("modal-content").addEventListener("click", (e) => {
    const pz = e.target.closest("[data-grp-pz]");
    if (pz) { const [n, d] = pz.dataset.grpPz.split("|").map(Number); cambiaPezziViva(n, d); return; }   // − / ＋ delle porzioni nell'intestazione della ricetta
    const gd = e.target.closest("[data-grp-del]");
    if (gd) { togliRicettaViva(+gd.dataset.grpDel); return; }
    const vt = e.target.closest("[data-voce-toggle]");
    if (vt && e.target.closest("[data-lib-avv],[data-lib-avvt],[data-lib-del],[data-lib-nome-edit],.lib-nome-in")) return;   // il ⚠, il cestino e il nome (si tocca per sostituirlo) hanno il loro comando: non chiudono la scheda
    if (vt && liberoCtx && liberoCtx.vociAperte) { const nm = vt.dataset.voceToggle, A = liberoCtx.vociAperte; A.has(nm) ? A.delete(nm) : A.add(nm); rirenderLibero(); return; }
    const gt = e.target.closest("[data-grp-toggle]");
    if (gt && liberoCtx && liberoCtx.gruppiAperti) { const n = +gt.dataset.grpToggle, A = liberoCtx.gruppiAperti; A.has(n) ? A.delete(n) : A.add(n); rirenderLibero(); return; }   // un tocco sul riquadro: apre o chiude gli ingredienti
  });

  // Pannello degli sport del giorno + settimana tipo dal Profilo
  document.getElementById("modal-content").addEventListener("click", (e) => {
    const st = e.target.closest("[data-scegli-allen-sett]");
    if (st) {
      const i = +st.dataset.scegliAllenSett, shp = document.querySelector(".modal-sheet"), sc = shp ? shp.scrollTop : 0;   // tornando al profilo si resta dove eri
      apriSceltaAllenamenti(`Di solito il ${["lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato", "domenica"][i]}`, leggiTipi()[i],
        (k) => { const t = leggiTipi(); t[i] = k; salvaTipi(t); }, () => { riapriProfilo(sc); renderOggi(); });
      return;
    }
    if (!sceltaAllen) return;
    const sp = e.target.closest("[data-allen-sport]");
    if (sp) { const id = sp.dataset.allenSport; sceltaAllen.sel.has(id) ? sceltaAllen.sel.delete(id) : sceltaAllen.sel.add(id); document.getElementById("modal-content").innerHTML = sceltaAllenHTML(); return; }

    if (e.target.closest("[data-allen-riposo]")) { sceltaAllen.sel.clear(); document.getElementById("modal-content").innerHTML = sceltaAllenHTML(); return; }
    if (e.target.closest("[data-allen-salva]")) { const c = sceltaAllen; sceltaAllen = null; sceltaAllenOre = c.ore; const dur = {}; c.sel.forEach(id => { if (c.dur[id]) dur[id] = c.dur[id]; }); c.salva(chiaveTipo([...c.sel], dur)); c.dopo(); riadattaDopo(dataDiario); }
  });

  // Dentro l'editor: scelta del pasto e idee dal ricettario
  document.getElementById("modal-content").addEventListener("click", (e) => {
    if (!liberoCtx) return;
    if (e.target.closest("[data-idee-altre]") && liberoCtx) { liberoCtx.ideeGiro = (liberoCtx.ideeGiro || 0) + 1; rirenderLibero(); return; }
    const ric = e.target.closest("[data-oggi-ricetta]");
    if (ric) {   // ＋ = aggiungi subito; tocco sulla ricetta = anteprima con la versione più fit
      liberoCtx.anteprima = ric.dataset.oggiRicetta; liberoCtx.fitApplicato = null; liberoCtx.antQta = {}; liberoCtx.antK = null; liberoCtx.antUni = null; rirenderLibero(); return;
    }
    const pz = e.target.closest("[data-pezzi]");
    if (pz) { cambiaPezzi(+pz.dataset.pezzi); return; }
    const rip = e.target.closest("[data-oggi-ripeti]");
    if (rip) { ripetiPasto(rip.dataset.oggiRipeti); return; }
    const rec = e.target.closest("[data-oggi-recente]");
    if (rec) {   // una ricetta dei recenti: col pasto già nel diario entra con la porzione dell'ultima volta; mentre componi, nell'editor
      if (liberoCtx && !liberoCtx.vivo && rec.dataset.recRicetta && typeof usaRicettaNellEditor === "function") usaRicettaNellEditor(rec.dataset.recRicetta);
      else ripetiPasto(rec.dataset.oggiRecente);   // in «Da aggiungere», con la porzione dell'ultima volta
    }
  });

  document.addEventListener("click", (e) => { const c = e.target.closest("[data-muovi]"); if (c) { const [id, v] = c.dataset.muovi.split(":"); segnaMovimento(id, v); } });

  // Tornando sull'app: se stavi guardando "oggi" ed è passata la mezzanotte, mostra il giorno nuovo
  let oggiVisto = oggiISO();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    const ora = oggiISO();
    if (ora !== oggiVisto) { if (dataDiario === oggiVisto) dataDiario = ora; oggiVisto = ora; }
    if (vistaCorrente() === "oggi") renderOggi();
  });
});
