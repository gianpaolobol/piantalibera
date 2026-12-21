# Planimetria catastale → modello 3D

> [Claude] 03/12/2026. Linear GIA-69. Modulo `editor-src/078-catasto.js`, motore `shared/catasto.js`, prove `tests/catasto.test.mjs` e `tests/e2e/catasto.spec.mjs`.

## Cosa fa
Scheda **Importa → «Planimetria catastale → 3D»**: si carica la scheda catastale o la visura planimetrica (PDF, PNG, JPG). In ordine:
1. **Dati personali coperti** prima di tutto: intestazione, intestatario, codice fiscale, comune/foglio/particella/subalterno, indirizzo, protocollo, data, firma del tecnico (testi del PDF). I nomi dei locali restano.
2. **Scala letta dalla scheda** («Scala 1:200»); senza scritta, 1:200 o quella scelta. Dalle immagini la scala viene dal formato del foglio (A4/A3).
3. **Scansione raddrizzata** da sola (fino a ±4°, affidabile fino a circa 1,5°) e **puntini puliti**.
4. **Dai pixel alle linee**: bordi tra inchiostro e carta, un tratto sottile diventa la sua linea d'asse, un muro pieno le sue due facce. La cornice del foglio e le righe dell'intestazione si scartano.
5. **Stesso riconoscimento dei DWG** (075/076): muri con lo spessore vero, porte e finestre dai vuoti e dai vetri, locali con i nomi del PDF. Se il nome non c'è, il **tipo del locale viene proposto** da superficie e forma (soggiorno, camera, bagno, disimpegno…) e segnalato tra i dubbi.
6. **Revisione dei dubbi** e «Crea il modello BIM». Nel progetto restano solo le linee del disegno, **mai l'immagine della scheda**.

Più piani: una pagina del PDF per piano (selettore «Pagina»), o più disegni nella stessa scheda (si sceglie quale nella griglia dei disegni).

## Confronto con Aweshome (03/12/2026)
| | Aweshome.ai | Pianta Libera |
|---|---|---|
| Scala | misura di un muro noto a mano | letta dalla scheda / dal foglio |
| Dati dell'intestatario | ritaglio manuale | coperti in automatico, nel dispositivo |
| Precisione | «misure indicative» | spessori dei muri a ±1 px (1,7 cm a 1:200, 300 dpi), revisione dei dubbi |
| Piani | un modello per piano | più piani nello stesso edificio |
| Uscite | link, immagini, rendering | link, immagini, render AI, IFC, DXF, GLB, plastico 3D |
| Costo | 2 crediti (2D) / 5 crediti (3D) | lettura gratuita, nel dispositivo |

## Misure (dati sintetici)
- Scheda «muri pieni» e «solo contorno»: 5 muri, spessori 10/30 cm, porta 1 m e finestra 1,5 m entro 8 cm, 2 locali con superficie entro 1,5 m².
- Scansione storta 0,4° e 1°, sporco 1 %: stessi risultati. Storta **e** sporca (0,6°, 0,5 %): aperture entro 16 cm.
- Oltre 2° di inclinazione le aperture si allargano: l'interfaccia lo segnala.
- PDF sintetico nel browser: scala letta, 6 scritte private coperte, 5 muri, «Soggiorno» e «Letto» dal testo, nessun dato dell'intestazione nel progetto salvato.

## Limiti e prossimi passi
- Solo muri orizzontali e verticali (dopo il raddrizzamento): i muri obliqui non si leggono ancora.
- Nelle schede scansionate i nomi dei locali non si leggono (serve OCR; il tipo viene proposto).
- Nessuna prova su schede vere: serve un banco privato di schede del titolare, fuori dal repository (come `scripts/banco-reale.mjs`).
- Da fare: spaccato assonometrico per l'annuncio, pianta 2D colorata per tipo (`ROOM_COLORS` già pronto), arredo automatico per stile, avviso ai clienti nel link.
