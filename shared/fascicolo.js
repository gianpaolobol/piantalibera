/* ============================================================
   Fascicolo dell'immobile v0 (ecosistema, priorità 1): identità dell'immobile e storico datato degli interventi,
   dentro il progetto. Ogni voce ha data, professione, tipo, titolo e testo. Funzioni pure (editor, Worker, test).
   ============================================================ */
export const FASC_TIPI = {pratica:"Pratica edilizia o titolo", catasto:"Catasto", ape:"APE", impianti:"Impianti e conformità", perizia:"Perizia o stima", manutenzione:"Manutenzione", lavori:"Lavori e computi", annuncio:"Annuncio immobiliare", nota:"Nota"};
export const FASC_PROFESSIONI = ["Architetto", "Geometra", "Ingegnere", "Agenzia immobiliare", "Notaio", "Amministratore di condominio", "Avvocato / CTP", "Perito", "Impresa", "Impiantista", "Certificatore energetico", "Proprietario", "Altro"];
const str = (v, n) => String(v ?? "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const txt = (v, n) => String(v ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, n);
const giorno = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d)) ? String(d) : new Date().toISOString().slice(0, 10);

export function fascNuovo(){ return {v:1, immobile:{indirizzo:"", comune:"", interno:"", piano:"", foglio:"", particella:"", sub:""}, voci:[]}; }
/** Pulizia di un fascicolo arrivato da fuori (file, link): solo i campi noti, lunghezze limitate, al massimo 500 voci. */
export function fascPulisci(f){
  if (!f || typeof f !== "object") return null;
  const o = fascNuovo(), im = f.immobile || {};
  for (const k of Object.keys(o.immobile)) o.immobile[k] = str(im[k], k === "indirizzo" || k === "comune" ? 160 : 20);
  o.voci = (Array.isArray(f.voci) ? f.voci : []).slice(-500).map(x => ({id:str(x.id, 24) || Math.random().toString(36).slice(2, 10), data:giorno(x.data), professione:FASC_PROFESSIONI.includes(x.professione) ? x.professione : "Altro",
    autore:str(x.autore, 80), tipo:FASC_TIPI[x.tipo] ? x.tipo : "nota", titolo:str(x.titolo, 160) || "Voce", testo:txt(x.testo, 4000), auto:!!x.auto})).filter(x => x.titolo);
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
  righe.push("", "Documento generato da Pianta Libera: le informazioni sono inserite dai professionisti indicati e vanno verificate sugli atti originali.");
  return righe.join("\r\n");
}
