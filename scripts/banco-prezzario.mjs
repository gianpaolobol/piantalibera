// [Claude] Banco privato dei prezzari veri: il file della Regione resta FUORI dal repository.
// Uso: node scripts/banco-prezzario.mjs <percorso del prezzario .xlsx|.ods|.csv|.xml|.xpwe>
// Stampa: voci lette, tempi, unità, manodopera, e la voce proposta per ogni quantità tipica del modello.
import { readFileSync } from "node:fs";
import { inflateRawSync } from "node:zlib";
import { readPrezzario, buildIndex, proposte } from "../shared/prezzario.js";

function unzipSync(u8){   // lettura ZIP minima (come fflate.unzipSync), per non aggiungere dipendenze
  const b = Buffer.from(u8), out = {}; let e = b.length - 22; while (e > 0 && b.readUInt32LE(e) !== 0x06054b50) e--;
  let p = b.readUInt32LE(e + 16); const n = b.readUInt16LE(e + 10);
  for (let i = 0; i < n; i++){
    const m = b.readUInt16LE(p + 10), cs = b.readUInt32LE(p + 20), nl = b.readUInt16LE(p + 28), xl = b.readUInt16LE(p + 30), cl = b.readUInt16LE(p + 32), lo = b.readUInt32LE(p + 42), name = b.slice(p + 46, p + 46 + nl).toString();
    const l = lo + 30 + b.readUInt16LE(lo + 26) + b.readUInt16LE(lo + 28), d = b.slice(l, l + cs);
    out[name] = new Uint8Array(m === 8 ? inflateRawSync(d) : d); p += 46 + nl + xl + cl;
  }
  return out;
}
const f = process.argv[2]; if (!f){ console.error("uso: node scripts/banco-prezzario.mjs <file del prezzario>"); process.exit(2); }
const t0 = Date.now(), p = readPrezzario(f.split(/[\\/]/).pop(), new Uint8Array(readFileSync(f)), unzipSync), t1 = Date.now(), ix = buildIndex(p.voci), t2 = Date.now();
console.log(`${p.nome} ${p.edizione}: ${p.voci.length} voci · lettura ${t1 - t0} ms · indice ${t2 - t1} ms · con manodopera ${p.voci.filter(v => v.mo != null).length}`);
console.log("unità:", Object.entries(p.voci.reduce((a, v) => (a[v.um] = (a[v.um] || 0) + 1, a), {})).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([u, n]) => `${u} ${n}`).join(" · "));
console.log("parti:", [...new Set(p.voci.map(v => v.parte).filter(Boolean))].join(" | ") || "—");
const R = (key, voce, um) => ({key, cat:"", voce, um, q:1});
for (const m of [R("muro:0.3:mattoni", "Muro sp. 30 cm (mattoni)", "m²"), R("muro:0.1:intonaco", "Muro sp. 10 cm", "m²"), R("muro:0.12:intonaco", "Muro sp. 12 cm", "m²"),
  R("fin:intonaco", "Finitura intonaco", "m²"), R("fin:bianco", "Finitura bianco", "m²"), R("fin:piastrelle", "Finitura piastrelle", "m²"), R("pav:gres", "Pavimento gres", "m²"), R("pav:parquet", "Pavimento parquet rovere", "m²"),
  R("bat:legno", "Battiscopa legno h 8 cm", "m"), R("soffitto", "Tinteggiatura soffitti", "m²"), R("controsoffitto", "Controsoffitto", "m²"), R("ap:door:battente:80:210", "Porta a battente 80×210", "n."),
  R("ap:window::120:140", "Finestra a battente 120×140", "n."), R("osc:avvolgibile", "Avvolgibili", "n."), R("tetto:tegole", "Copertura in tegole", "m²"), R("tetto:coppi", "Copertura in coppi", "m²"), R("ringhiera", "Ringhiera / parapetto", "m")]){
  const x = proposte(ix, m, 1)[0];
  console.log(`${m.voce.padEnd(30)} → ${x ? `${x.v.codice} · ${x.v.prezzo} €/${x.v.um} · ${x.v.breve.slice(0, 80)}` : "nessuna voce compatibile"}`);
}
