#!/usr/bin/env node
/* [Claude] Scarica e ottimizza la selezione di arredi Poly Haven (CC0: uso commerciale libero, ridistribuibili, nessuna attribuzione obbligatoria).
   Si lancia sul computer di chi lavora al progetto (non nella CI): usa l'API ufficiale di Poly Haven, un modello alla volta, solo la selezione qui sotto.
     npm i --no-save @gltf-transform/cli@4 sharp
     node scripts/arredi-polyhaven.mjs
   Risultato: public/assets/arredi/ph/<id>.glb (texture WebP a 1024 px) e public/assets/arredi/ph/indice.json. Poi: commit su un branch e PR. */
import { mkdirSync, writeFileSync, rmSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";

// Selezione moderna, adatta alle planimetrie per agenzie (vedi docs/catasto-3d.md): id Poly Haven → voce del catalogo di Pianta Libera
export const SELEZIONE = [
  ["sofa_02", "Soggiorno", "Divano in tessuto e pelle"],
  ["Ottoman_01", "Soggiorno", "Pouf imbottito"],
  ["modern_arm_chair_01", "Soggiorno", "Poltrona moderna in pelle"],
  ["mid_century_lounge_chair", "Soggiorno", "Poltrona lounge anni '50"],
  ["coffee_table_round_01", "Soggiorno", "Tavolino tondo in marmo"],
  ["modern_coffee_table_01", "Soggiorno", "Tavolino moderno in pietra e legno"],
  ["modern_coffee_table_02", "Soggiorno", "Tavolino moderno basso"],
  ["side_table_01", "Soggiorno", "Tavolino di servizio"],
  ["modern_wooden_cabinet", "Soggiorno", "Mobile basso in legno"],
  ["wooden_display_shelves_01", "Soggiorno", "Libreria a giorno"],
  ["steel_frame_shelves_03", "Studio", "Scaffale in acciaio e legno"],
  ["drawer_cabinet", "Camera", "Cassettiera moderna"],
  ["dining_chair_02", "Pranzo", "Sedia da pranzo in pelle"],
  ["potted_plant_01", "Verde", "Pianta in vaso di terracotta"],
  ["potted_plant_02", "Verde", "Pianta in vaso grande"],
  ["potted_plant_04", "Verde", "Piante grasse in vaso"],
];
const API = "https://api.polyhaven.com", UA = {"User-Agent":"PiantaLibera-arredi/1.0 (github.com/gianpaolobol/piantalibera)"};
const out = join(process.cwd(), "public/assets/arredi/ph"), gt = join(process.cwd(), "node_modules/.bin/gltf-transform");
const get = async u => { const r = await fetch(u, {headers:UA}); if (!r.ok) throw new Error(`${r.status} ${u}`); return r; };

mkdirSync(out, {recursive:true});
const indice = [];
for (const [id, categoria, nome] of SELEZIONE){
  const files = await (await get(`${API}/files/${id}`)).json(), g = files.gltf?.["1k"]?.gltf;
  if (!g){ console.warn(`${id}: nessun glTF 1k, saltato`); continue; }
  const dir = join(tmpdir(), "ph-" + id); rmSync(dir, {recursive:true, force:true}); mkdirSync(dir, {recursive:true});
  const save = async (url, rel) => { const p = join(dir, rel); mkdirSync(dirname(p), {recursive:true}); writeFileSync(p, Buffer.from(await (await get(url)).arrayBuffer())); };
  const main = g.url.split("/").pop(); await save(g.url, main);
  for (const [rel, f] of Object.entries(g.include || {})) await save(f.url, rel);
  const dest = join(out, id + ".glb");
  execFileSync(gt, ["optimize", join(dir, main), dest, "--texture-compress", "webp", "--texture-size", "1024", "--compress", "false", "--simplify", "false"], {stdio:"inherit", shell:process.platform === "win32"});
  indice.push({file:"ph/" + id + ".glb", nome, categoria, crediti:"Poly Haven · CC0", fonte:`https://polyhaven.com/a/${id}`});
  console.log(`${id}: ${(statSync(dest).size / 1024).toFixed(0)} KB`);
  await new Promise(r => setTimeout(r, 1500));   // con calma: pochi modelli, uno alla volta
}
writeFileSync(join(out, "indice.json"), JSON.stringify(indice, null, 2) + "\n");
console.log(`Fatto: ${indice.length} modelli in ${out}`);
