/* ============================================================
   Fascicolo dell'immobile v0 (ecosistema, priorità 1): identità dell'immobile e storico datato degli interventi,
   dentro il progetto. Ogni voce ha data, professione, tipo, titolo e testo. Funzioni pure (editor, Worker, test).
   ============================================================ */
export const FASC_TIPI = {pratica:"Pratica edilizia o titolo", catasto:"Catasto", ape:"APE", impianti:"Impianti e conformità", perizia:"Perizia o stima", manutenzione:"Manutenzione", lavori:"Lavori e computi", annuncio:"Annuncio immobiliare", nota:"Nota"};
export const FASC_PROFESSIONI = ["Architetto", "Geometra", "Ingegnere", "Agenzia immobiliare", "Notaio", "Amministratore di condominio", "Avvocato / CTP", "Perito", "Impresa", "Impiantista", "Certificatore energetico", "Proprietario", "Altro"];
const fStr = (v, n) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const txt = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, n);
const giorno = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d)) ? String(d) : new Date().toISOString().slice(0, 10);

export function fascNuovo(){ return {v:2, immobile:{indirizzo:"", comune:"", interno:"", piano:"", foglio:"", particella:"", sub:""}, voci:[], documenti:[]}; }
/** Pulizia di un fascicolo arrivato da fuori (file, link): solo i campi noti, lunghezze limitate, al massimo 500 voci. */
export function fascPulisci(f){
  if (!f || typeof f !== "object") return null;
  const o = fascNuovo(), im = f.immobile || {};
  for (const k of Object.keys(o.immobile)) o.immobile[k] = fStr(im[k], k === "indirizzo" || k === "comune" ? 160 : 20);
  o.voci = (Array.isArray(f.voci) ? f.voci : []).slice(-500).map(x => ({id:fStr(x.id, 24) || Math.random().toString(36).slice(2, 10), data:giorno(x.data), professione:FASC_PROFESSIONI.includes(x.professione) ? x.professione : "Altro",
    autore:fStr(x.autore, 80), tipo:FASC_TIPI[x.tipo] ? x.tipo : "nota", titolo:fStr(x.titolo, 160) || "Voce", testo:txt(x.testo, 4000), auto:!!x.auto})).filter(x => x.titolo);
  o.documenti = (Array.isArray(f.documenti) ? f.documenti : []).slice(-500).map(fDocPulisci).filter(Boolean);
  return o;
}
/** Aggiunge una voce (la data di oggi se non indicata) e restituisce la voce. Le voci automatiche uguali nello stesso giorno non si ripetono. */
export function fascAggiungi(f, v){
  const x = fascPulisci({voci:[{...v, id:v.id || Math.random().toString(36).slice(2, 10)}]}).voci[0];
  if (x.auto && f.voci.some(y => y.auto && y.data === x.data && y.tipo === x.tipo && y.titolo === x.titolo)) return null;
  f.voci.push(x); f.voci.sort((a, b) => a.data.localeCompare(b.data)); return x;
}
/** Testo leggibile del fascicolo (da allegare, stampare, passare a un altro professionista). */
export function fascTesto(f, nomeProgetto = ""){
  const im = f.immobile, cat = [im.foglio && `foglio ${im.foglio}`, im.particella && `particella ${im.particella}`, im.sub && `sub. ${im.sub}`].filter(Boolean).join(", ");
  const righe = [`FASCICOLO DELL'IMMOBILE${nomeProgetto ? " — " + nomeProgetto : ""}`, "",
    `Indirizzo: ${[im.indirizzo, im.comune].filter(Boolean).join(", ") || "—"}${im.interno ? ", interno " + im.interno : ""}${im.piano ? ", piano " + im.piano : ""}`,
    `Catasto: ${cat || "—"}`, "", `Storico (${f.voci.length} voc${f.voci.length === 1 ? "e" : "i"}):`];
  for (const v of f.voci){ righe.push("", `${v.data.split("-").reverse().join("/")} · ${FASC_TIPI[v.tipo]} · ${v.professione}${v.autore ? " (" + v.autore + ")" : ""}`, `  ${v.titolo}`); if (v.testo) righe.push(...v.testo.split("\n").map(l => "  " + l)); }
  if ((f.documenti || []).length){ const st = fascStato(f);
    righe.push("", "Stato (dai documenti del fascicolo):", "  " + st.agibilita.testo, "  " + st.ape.testo, ...st.impianti.map(i => `  Impianto ${FASC_IMPIANTI[i.impianto].toLowerCase()}: ${i.doc} del ${fIt(i.data)}`), ...st.avvisi.map(a => "  ! " + a));
    righe.push("", `Documenti (${f.documenti.length}):`, ...f.documenti.map(d => "  " + fascDocRiga(d))); }
  righe.push("", "Documento generato da Pianta Libera: le informazioni sono inserite dai professionisti indicati e vanno verificate sugli atti originali.");
  return righe.join("\r\n");
}


/* ============================================================
   Documenti dell'immobile (v2): pratiche edilizie precedenti, conformità degli impianti (DiCo, DiRi), APE, AQE,
   agibilità, RTI. Lo stato (agibilità, APE valido o scaduto, impianti documentati) si calcola dai documenti:
   è un promemoria per il professionista, non un'attestazione.
   ============================================================ */
export const FASC_DOC = {pratica:"Pratica edilizia", rti:"Relazione tecnica integrata (RTI)", agibilita:"Agibilità", dico:"Dichiarazione di conformità (DiCo)",
  diri:"Dichiarazione di rispondenza (DiRi)", ape:"Attestato di prestazione energetica (APE)", aqe:"Attestato di qualificazione energetica (AQE)", catasto:"Variazione catastale"};
/** Titoli edilizi riconosciuti, dal più vecchio al più recente; `agib`: l'intervento può richiedere di aggiornare l'agibilità (da verificare caso per caso). */
export const FASC_PRATICHE = {licenza:{n:"Licenza edilizia", agib:true}, concessione:{n:"Concessione edilizia", agib:true}, autorizzazione:{n:"Autorizzazione edilizia", agib:false},
  condono:{n:"Condono / concessione in sanatoria", agib:true}, dia:{n:"DIA", agib:true}, scia:{n:"SCIA", agib:true}, sanatoria:{n:"Sanatoria (PdC o SCIA)", agib:true},
  pdc:{n:"Permesso di costruire", agib:true}, variante:{n:"Variante", agib:true}, cila:{n:"CILA", agib:false}, cil:{n:"CIL", agib:false}, altro:{n:"Altro titolo", agib:false}};
export const FASC_AGIBILITA = {abitabilita:"Abitabilità / agibilità (certificato)", conformita:"Certificato di conformità edilizia e agibilità", sca:"SCA (art. 24 DPR 380/2001)", scea:"SCEA (L.R. Emilia-Romagna 15/2013)"};
/** Impianti del D.M. 37/2008, art. 1 comma 2. */
export const FASC_IMPIANTI = {elettrico:"Elettrico (a)", elettronico:"Radiotelevisivo ed elettronico (b)", climatizzazione:"Riscaldamento e climatizzazione (c)",
  idrico:"Idrico e sanitario (d)", gas:"Gas (e)", sollevamento:"Ascensori e sollevamento (f)", antincendio:"Antincendio (g)"};
export const APE_CLASSI = ["A4", "A3", "A2", "A1", "B", "C", "D", "E", "F", "G"];
const F_DM37 = "2008-03-27";   // entrata in vigore del D.M. 37/2008: la DiRi vale solo per impianti realizzati prima
const fDataOk = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d ?? "")) ? String(d) : "";
const fPiuAnni = (d, n) => { const [y, m, g] = d.split("-").map(Number); const x = new Date(Date.UTC(y + n, m - 1, g)); return x.toISOString().slice(0, 10); };
const fGiorni = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

function fDocPulisci(x){
  if (!x || typeof x !== "object" || !FASC_DOC[x.tipo]) return null;
  const d = {id:fStr(x.id, 24) || Math.random().toString(36).slice(2, 10), tipo:x.tipo, data:fDataOk(x.data), numero:fStr(x.numero, 60), ente:fStr(x.ente, 120),
    oggetto:fStr(x.oggetto, 300), autore:fStr(x.autore, 120), fonte:["dichiarato", "documento", "rti", "ape-italia", "automatico"].includes(x.fonte) ? x.fonte : "dichiarato",
    daVerificare:!!x.daVerificare, note:txt(x.note, 2000)};
  if (x.tipo === "pratica") d.titolo = FASC_PRATICHE[x.titolo] ? x.titolo : "altro";
  if (x.tipo === "agibilita") d.titolo = FASC_AGIBILITA[x.titolo] ? x.titolo : "abitabilita";
  if (x.tipo === "dico" || x.tipo === "diri"){ d.impianto = FASC_IMPIANTI[x.impianto] ? x.impianto : "elettrico"; d.dataImpianto = fDataOk(x.dataImpianto); }
  if (x.tipo === "ape"){ d.classe = APE_CLASSI.includes(x.classe) ? x.classe : ""; d.scadenza = fDataOk(x.scadenza); d.codice = fStr(x.codice, 60); }
  if (x.tipo === "rti") d.pratiche = Array.isArray(x.pratiche) ? x.pratiche.slice(0, 200).map(i => fStr(i, 24)) : [];
  return d;
}
/** Aggiunge un documento (pulito) e restituisce il documento; ordina per data. Un documento uguale (tipo, numero, data) non si ripete. */
export function fascDocAggiungi(f, x){
  f.documenti = f.documenti || [];
  const d = fDocPulisci(x); if (!d) return null;
  if (d.numero && f.documenti.some(y => y.tipo === d.tipo && y.numero === d.numero && y.data === d.data)) return null;
  f.documenti.push(d); f.documenti.sort((a, b) => (a.data || "9999").localeCompare(b.data || "9999")); return d;
}

/** Riconosce i titoli edilizi citati in una RTI o in una relazione (testo libero): titolo, numero o protocollo, data. Da rivedere sempre. */
export function fascPraticheDaTesto(testo){
  const T = [[/licenza\s+(?:edilizia|di\s+costruzione|edile)/i, "licenza"], [/concessione\s+(?:edilizia\s+)?in\s+sanatoria|condono/i, "condono"], [/concessione\s+edilizia|concessione\s+n/i, "concessione"],
    [/autorizzazione\s+edilizia/i, "autorizzazione"], [/permesso\s+di\s+costruire\s+in\s+sanatoria|s\.?c\.?i\.?a\.?\s+in\s+sanatoria|accertamento\s+di\s+conformit/i, "sanatoria"],
    [/permesso\s+di\s+costruire|\bp\.?d\.?c\.?\b/i, "pdc"], [/\bs\.?c\.?i\.?a\.?\b/i, "scia"], [/\bd\.?i\.?a\.?\b|denuncia\s+di\s+inizio\s+attivit/i, "dia"], [/\bc\.?i\.?l\.?a\.?\b/i, "cila"], [/\bc\.?i\.?l\.?\b/i, "cil"]];
  const AG = [[/s\.?c\.?e\.?a\.?\b|segnalazione\s+certificata\s+di\s+conformit\S*\s+edilizia/i, "scea"], [/\bs\.?c\.?a\.?\b|segnalazione\s+certificata\s+(?:per\s+l'|di\s+)agibilit/i, "sca"],
    [/certificato\s+di\s+conformit\S*\s+edilizia/i, "conformita"], [/abitabilit|agibilit/i, "abitabilita"]];
  const pezzi = String(testo || "").replace(/\r/g, "").split(/\n+|;\s+|(?<=\.)\s+(?=[A-ZÀ-Ý])/).map(s => s.trim()).filter(s => s.length > 4).slice(0, 2000), out = [];
  for (const p of pezzi){
    const ag = AG.find(([r]) => r.test(p)), pr = T.find(([r]) => r.test(p)); if (!ag && !pr) continue;
    const num = (p.match(/\b(?:P\.?\s?G\.?|prot(?:ocollo)?\.?|n(?:um(?:ero)?)?\.?|nr\.?)\s*(?:n\.?\s*)?(\d{1,7}(?:\s?[\/\-]\s?\d{2,4})?)/i) || [])[1] || "";
    const dm = p.match(/\b(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})\b/), data = dm ? `${dm[3]}-${dm[2].padStart(2, "0")}-${dm[1].padStart(2, "0")}` : "";
    const base = {data:fDataOk(data) && !isNaN(Date.parse(data)) ? data : "", numero:num.replace(/\s/g, ""), oggetto:p.slice(0, 300), fonte:"rti", daVerificare:true};
    // «abitabilità» citata dentro una pratica (es. «PdC … e successiva agibilità») conta come pratica; da sola è un'agibilità
    if (ag && (!pr || /^\W*(?:s\.?c\.?e\.?a|s\.?c\.?a|certificato|abitabilit|agibilit)/i.test(p))) out.push({...base, tipo:"agibilita", titolo:ag[1]});
    else out.push({...base, tipo:"pratica", titolo:pr[1]});
  }
  const visti = new Set();
  return out.filter(d => { const k = d.tipo + d.titolo + d.numero + d.data; if (visti.has(k)) return false; visti.add(k); return true; });
}

/** Certificato esportato dall'app APE Italia (schema «ape-italia/certificate») → documento APE del fascicolo. */
export function fascDaApeItalia(j){
  if (!j || j.schema !== "ape-italia/certificate") throw new Error("non è un certificato esportato da APE Italia");
  const dep = fDataOk(String(j.depositedAt || "").slice(0, 10)); if (!dep) throw new Error("manca la data di deposito");
  return fDocPulisci({tipo:"ape", data:dep, codice:j.regionalId, numero:j.regionalId, classe:j.energyClass, scadenza:String(j.validUntil || "").slice(0, 10), ente:j.region ? "Regione " + j.region : "",
    autore:j.certifier || "", fonte:"ape-italia", note:j.sha256 ? "Impronta SHA-256 del PDF: " + j.sha256 : ""});
}

/** Stato dell'immobile calcolato dai documenti, alla data `oggi` (AAAA-MM-GG). Ogni voce ha un testo leggibile. */
export function fascStato(f, oggi = new Date().toISOString().slice(0, 10)){
  const D = (f.documenti || []).filter(d => d.data && d.data <= oggi), avvisi = [];
  const pratiche = D.filter(d => d.tipo === "pratica"), ultima = t => D.filter(d => d.tipo === t).at(-1);
  // Agibilità
  const ag = ultima("agibilita");
  const dopo = ag ? pratiche.filter(p => p.data > ag.data && FASC_PRATICHE[p.titolo]?.agib) : [];
  const agibilita = !ag ? {stato:"non_risulta", testo:"Agibilità: non risulta nel fascicolo."}
    : dopo.length ? {stato:"da_verificare", data:ag.data, testo:`Agibilità del ${fIt(ag.data)}; dopo ci sono ${dopo.length} titol${dopo.length === 1 ? "o" : "i"} (${dopo.map(p => FASC_PRATICHE[p.titolo].n).join(", ")}): verificare se serve aggiornarla.`}
    : {stato:"presente", data:ag.data, testo:`Agibilità del ${fIt(ag.data)} (${FASC_AGIBILITA[ag.titolo]}), senza titoli edilizi successivi nel fascicolo.`};
  // APE: validità massima 10 anni dal rilascio (D.Lgs. 192/2005, art. 6 c. 5)
  const a = ultima("ape"); let ape;
  if (!a) ape = {stato:"assente", testo:"APE: non risulta nel fascicolo."};
  else {
    const sc = a.scadenza || fPiuAnni(a.data, 10), cls = a.classe ? ` classe ${a.classe}` : "";
    const dopoApe = pratiche.filter(p => p.data > a.data && p.titolo !== "altro");
    if (sc < oggi) ape = {stato:"scaduto", scadenza:sc, classe:a.classe, testo:`APE${cls} scaduto il ${fIt(sc)}.`};
    else if (dopoApe.length) ape = {stato:"da_verificare", scadenza:sc, classe:a.classe, testo:`APE${cls} valido fino al ${fIt(sc)}, ma dopo ci sono lavori (${dopoApe.map(p => FASC_PRATICHE[p.titolo].n).join(", ")}): va aggiornato se hanno cambiato la classe.`};
    else if (fGiorni(oggi, sc) <= 180) ape = {stato:"in_scadenza", scadenza:sc, classe:a.classe, testo:`APE${cls} in scadenza il ${fIt(sc)}.`};
    else ape = {stato:"valido", scadenza:sc, classe:a.classe, testo:`APE${cls} valido fino al ${fIt(sc)}, se i controlli di efficienza degli impianti termici sono in regola.`};
  }
  // Impianti: per ogni tipo, la dichiarazione più recente
  const impianti = Object.keys(FASC_IMPIANTI).map(k => { const d = D.filter(x => (x.tipo === "dico" || x.tipo === "diri") && x.impianto === k).at(-1);
    return d ? {impianto:k, doc:d.tipo === "dico" ? "DiCo" : "DiRi", data:d.data} : null; }).filter(Boolean);
  for (const d of D.filter(x => x.tipo === "diri" && x.dataImpianto && x.dataImpianto >= F_DM37))
    avvisi.push(`DiRi del ${fIt(d.data)} per un impianto ${FASC_IMPIANTI[d.impianto].toLowerCase()} realizzato il ${fIt(d.dataImpianto)}: la dichiarazione di rispondenza vale solo per impianti realizzati prima del 27/03/2008.`);
  // AQE: con titoli dal 1/10/2015 (D.M. 26/6/2015) l'agibilità successiva di norma richiede l'AQE
  if (ag) for (const p of pratiche.filter(p => p.data >= "2015-10-01" && p.data < ag.data && FASC_PRATICHE[p.titolo]?.agib))
    if (!D.some(x => x.tipo === "aqe" && x.data >= p.data && x.data <= ag.data)) avvisi.push(`${FASC_PRATICHE[p.titolo].n} del ${fIt(p.data)} seguito da agibilità senza AQE nel fascicolo: verificare se era dovuto.`);
  const daVer = (f.documenti || []).filter(d => d.daVerificare).length;
  if (daVer) avvisi.push(`${daVer} document${daVer === 1 ? "o" : "i"} letti da una RTI o da un file esterno sono ancora da verificare sugli atti.`);
  return {agibilita, ape, impianti, avvisi};
}
const fIt = d => d ? d.split("-").reverse().join("/") : "—";

/** Riga leggibile di un documento. */
export function fascDocRiga(d){
  const sub = d.tipo === "pratica" ? FASC_PRATICHE[d.titolo].n : d.tipo === "agibilita" ? FASC_AGIBILITA[d.titolo] : FASC_DOC[d.tipo];
  const extra = [d.numero && "n. " + d.numero, d.ente, d.impianto && FASC_IMPIANTI[d.impianto], d.classe && "classe " + d.classe, d.scadenza && "scade il " + fIt(d.scadenza), d.autore].filter(Boolean).join(" · ");
  return `${fIt(d.data)} · ${sub}${extra ? " · " + extra : ""}${d.daVerificare ? " (da verificare)" : ""}`;
}
