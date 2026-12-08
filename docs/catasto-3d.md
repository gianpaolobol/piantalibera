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
- Fatti (GIA-70): spaccato assonometrico, pianta 2D colorata, avviso ai clienti; vedi «Per l'annuncio» qui sotto. Fatto anche l'arredo automatico per stile (2026-12-08).


## Per l'annuncio immobiliare [Claude, 2026-12-04]

Scheda Esporta → «Per l'annuncio immobiliare» (`editor-src/080-annuncio.js`, `shared/pianta-colori.js`).

- **Spaccato assonometrico.** Piano corrente tagliato a +1,20 m (la stessa sezione della vista 3D), camera a proiezione parallela da 4 lati (nome del lato secondo il nord del progetto), inclinazione 30°, 45° o 60°.
  - Muri tagliati campiti in scuro; solai e copertura non compaiono.
  - Inquadra l'edificio del piano e nasconde ciò che sta fuori, come alberi e persone in giardino.
  - Sfondo trasparente per differenza tra due passate, su nero e su bianco: i bordi restano morbidi.
  - PNG da 2000, 3000 o 4096 px sul disegno ritagliato, oppure i 4 lati in uno zip.
  - Anteprima nel pannello. La vista dell'utente torna com'era.
- **Pianta colorata.** Locali colorati per tipo (`ROOM_COLORS`, `roomTypeOf` dal nome), muri pieni, porte con l'apertura, finestre, nomi e superfici nette, superficie totale, legenda.
  - Tre versioni: a colori, toni neutri, bianco e nero.
  - PNG (2× per la stampa), SVG, o le tre versioni in uno zip.
  - Il disegno è una funzione pura, provata in `tests/pianta-colori.test.mjs`.
- **Avviso ai clienti.** In «Condividi con il cliente» il progettista attiva un avviso, con testo modificabile e predefinito: «Ricostruzione illustrativa dalla planimetria catastale: misure, arredi e finiture sono da verificare».
  - Viaggia col progetto (`P.avviso`, ripulito in `sanitizeProject`).
  - Il cliente lo vede in cima al pannello, in sola lettura e con modifica, e come etichetta sulla pianta.
- Prova nel browser: `tests/e2e/catasto.spec.mjs`, dalla scheda sintetica allo spaccato trasparente, alla pianta PNG e all'avviso.

### Arredo automatico per stile [Claude, 2026-12-08]

Scheda Esporta → «Arredo automatico» (`shared/arredo-auto.js`, funzione pura; integrazione in `080-annuncio.js`).

- **Stili**, con il catalogo esistente: contemporaneo, classico, scandinavo, minimal. Ognuno sceglie le varianti (divano, sedie, tavolo, tavolino, tappeto, lampada, pianta) e i pavimenti per zona giorno, notte e bagno. Se i pezzi caricati da file (divano in velluto, sedie capitonné) non arrivano, si usa l'equivalente disegnato.
- **Regole di posa.** Riferimento del locale sul lato più lungo:
  - ogni pezzo ha lo schienale contro un muro vero;
  - niente nel raggio d'apertura delle porte;
  - i pezzi alti (oltre 1,20 m: armadi, cucina, frigo, TV, librerie) non coprono le finestre;
  - davanti a ogni pezzo resta lo spazio d'uso.
- **Per tipo di locale:**
  - camera da 11 m² e 2,80 m di lato in su: letto matrimoniale, comodini, armadio; sotto quelle misure letto singolo e scrivania;
  - bagno: vasca o doccia, lavabo, WC, bidet;
  - soggiorno con cucina: cucina in angolo, zona divano sul lato opposto (TV di fronte, tavolino e tappeto), tavolo con sedie in mezzo;
  - inoltre pranzo, studio, balcone.
- Gli arredi posati sono segnati `auto: true`: «Togli l'arredo automatico» li rimuove senza toccare gli altri, e tutto si annulla con ⌘Z / Ctrl+Z. «Solo i locali senza arredi» (attivo per impostazione) salta i locali già arredati a mano.
- **Prove:**
  - `tests/arredo-auto.test.mjs`: dentro il locale, porta libera, armadio non davanti alla finestra, 6 sedie col tavolo girato, ripiego degli stili;
  - e2e in `catasto.spec.mjs`: dalla scheda sintetica all'arredo, alla rimozione, all'annulla;
  - villetta di prova: 22–25 pezzi nei 4 stili, nessuna nota.

### Spaccato come nelle planimetrie 3D per le agenzie [Claude, 2026-12-08]

Su indicazione di Gian, dopo il confronto con i servizi del settore (RoomSketcher, Cedreo):
- **Taglio dei muri.** Predefinito a 1,90 m, così le finestre si leggono intere. In alternativa 1,30 m o il muro intero senza soffitto. Le campiture seguono il taglio scelto. Il taglio a 1,20 m della vista 3D normale non cambia (`S.cutH`).
- **Vista.** Prospettiva leggera con campo visivo di 15°, inclinazione predefinita 55° (oppure 40° o 70°). L'assonometria parallela resta come opzione: dà l'effetto «deformato», perché le parti lontane sembrano più grandi.
- **Luce dello scatto.** Diffusa e uniforme: niente chiazze di sole, lampade spente. Una luce dall'alto, morbida, lascia solo l'ombra sotto gli arredi; si aggiunge la luce del cielo. Al termine la luce del progetto torna com'era.
- **Cosa resta fuori.** Il verde e le persone non entrano nello scatto.

**Rettifica del 2026-12-08, su indicazione di Gian:**
- taglio predefinito a 1,30 m (1,90 m resta un'opzione);
- solo prospettiva leggera: la proiezione parallela è tolta dall'interfaccia;
- luce senza ombre e meno luminosa: sole alto a 68° di lato, intensità 1,6, senza ombre; cielo 0,45; niente riflessi d'ambiente uniformi; esposizione 0,75. Gli ambienti si leggono dalle pareti in mezzatinta e dal colore dei pavimenti;
- inclinazioni a scelta: 40°, 55° (predefinita, scelta da Gian), 70°.
- **Muri tagliati scuri.** Campitura #25282e, convertita da sRGB a lineare: prima il colore usciva schiarito fino a circa #73777f.
- **Luce.** Sole 1,9 e cielo 0,3, per più stacco tra le pareti in luce e quelle in mezzatinta.
- **Arredi più curati, per stile.**
  - Palette dei tessuti con 4 materiali nuovi: salvia, terracotta, antracite, tappeto grigio. Si applicano per oggetto (`o.mats`, sostituzione del materiale in `decorateObject3D`, ripulito in `sanitizeProject`), senza cambiare il catalogo.
  - Tappeto sotto il letto matrimoniale; pianta in vaso nel soggiorno.
  - Pavimenti: legno nella zona giorno e nella zona notte; gres, marmo o cemento in cucina e bagno, secondo lo stile.
  - Le piante dentro casa restano nello scatto; escono il verde fuori dai locali e le persone.

### Allineamento a planimetriacasa.it [Claude, 2026-12-08]

Su richiesta di Gian. Le loro planimetrie 3D (servizio a 37–39 €, 3–4 giorni) hanno:
- sfondo bianco o azzurro chiaro;
- teste dei muri bianche;
- legno chiaro nella zona giorno e nella zona notte, gres grigio in cucina e bagno;
- arredi moderni con pochi accenti di colore;
- ombre morbide con occlusione negli angoli;
- nessuna scritta.

Aggiunto allo spaccato:
- **Ombre morbide negli angoli** (SSAO, attivo per impostazione): per lo scatto la camera principale prende l'inquadratura e si usa il rendering di qualità.
- **Testa dei muri:** scura (predefinita, scelta da Gian) o bianca, come gli studi.
- **Sfondo:** trasparente, bianco per i portali, o azzurro chiaro.
- **Trasparenza:** calcolata sul colore reale dello sfondo, letto nell'angolo, perché il rendering di qualità non dà nero e bianco esatti.

### Modelli migliori nel processo [Claude, 2026-12-08]

Verifica delle fonti di modelli a licenza libera raggiungibili dal flusso di lavoro:
- **KayKit Furniture Bits** (CC0, GitHub): set completo ma in stile cartone animato, non adatto alle agenzie. Scartato.
- **Khronos glTF Sample Assets** (CC-BY, Wayfair/DGG): realistici ma pochi e pesanti (4–10 MB ciascuno). Restano solo quelli già inclusi.
- **Poly Haven** (CC0, realistici): da qui non raggiungibile. Da valutare con Gian se scaricarli a parte.

Scelta: migliorare i modelli di Pianta Libera (02-lib.js), dove si vedono nello spaccato. Nessun peso in più da scaricare.
- Divani con cuscini d'arredo e plaid; letti con risvolto del lenzuolo, testiera imbottita a doghe, cuscini decorativi e plaid ai piedi.
- Cucina con fuochi, lavello incassato, maniglie, tagliere e vasetto.
- Tavolo con runner e vaso; tavolini con libri e vasetto; tappeti con bordo.
- Nuovi materiali: cuscino (senape), plaid, tappeto_bordo, foglie. Il colore dei cuscini segue lo stile (`tessuti`).
- Stili contemporaneo e minimal: sedia in legno ritinta (struttura nera, seduta scura o bianca) al posto della sedia a scocca, che dall'alto sembrava una palla.
- Spaccato predefinito come scelto da Gian: teste dei muri bianche, sfondo azzurro chiaro.
- Le anteprime della libreria (`assets/anteprime`) vanno rigenerate con `scripts/build-thumbs.mjs`.

### Modelli realistici: selezione e ottimizzazione [Claude, 2026-12-08]

Analisi delle tre fonti indicate da Gian. Si usano solo modelli gratuiti anche per uso commerciale.
- **KayKit** (CC0): stile cartone animato, scartato per le agenzie.
- **Khronos** (CC0 / CC-BY 4.0): presi il divano in pelle e legno (SheenWoodLeatherSofa, CC-BY, da 10,1 a 2,3 MB) e il vaso di vetro con fiori (GlassVaseFlowers, CC0, da 1,8 MB a 0,5 MB). Ottimizzati anche i 4 modelli già inclusi: la cartella `assets/arredi` passa da circa 15 a 8 MB con 2 modelli in più.
- **Poly Haven** (CC0: uso commerciale e ridistribuzione liberi, attribuzione non obbligatoria): 16 modelli moderni selezionati (divano, pouf, poltrone, tavolini, mobili bassi, librerie, cassettiera, sedia da pranzo, piante). Non raggiungibili dall'ambiente di Claude: si scaricano con `scripts/arredi-polyhaven.mjs`, lanciato a mano da un computer (API ufficiale, pochi file, uno alla volta), e compaiono nel catalogo da `assets/arredi/ph/indice.json` (`loadPhIndex`).
- **Stile classico:** divano in pelle (ripiego: velluto, poi divano disegnato); sedie in noce con seduta blu al posto delle capitonné, troppo larghe per 6 al tavolo.

### Pacchetto per l'annuncio in un clic (PL-13) [Claude, 2026-12-08]

Scheda Esporta → «Pacchetto per l'annuncio». Crea un `.zip` con:
- `01 Spaccato 3D.jpg` e `02 Vista dall'alto.jpg`: formato 4:3, 2400×1800, sul fondo scelto, per immobiliare.it, idealista e gli altri portali;
- `03 Spaccato (sfondo trasparente).png`;
- `04 Pianta a colori.png` e `05 Pianta in bianco e nero.png`;
- `Leggimi.txt`: superfici nette per locale e totale, link per il cliente se creato, avviso.

**Vista dall'alto:** inclinazione 88°, camera allineata alla direzione prevalente dei muri (`annAsseMuri`), così le stanze sono in squadra con la pagina, come nelle planimetrie per i portali. Si può scegliere anche nell'inclinazione dello spaccato.

Prova e2e: `catasto.spec.mjs`, «pacchetto per l'annuncio».

### Modalità agenzia [Claude, 2026-12-08]

Si apre con `index.html?agenzia` o dal pannello della planimetria catastale («Modalità agenzia: tutto in automatico») (`editor-src/081-agenzia.js`). L'agente:
1. sceglie lo stile;
2. carica la scheda, in PDF o immagine;
3. in automatico partono: nuovo progetto col nome del file → lettura, con copertura dei dati personali, scala e raddrizzamento → riconoscimento di muri, porte, finestre e locali → modello BIM → arredo nello stile → spaccato, vista dall'alto e pianta a colori;
4. nella schermata dei risultati: anteprime, «Scarica il pacchetto per l'annuncio», cambio di stile, «Correggi nell'editor».

Dei locali con il tipo dedotto (nessun nome scritto nella scheda) si chiede solo il tipo, con un menu; poi «Aggiorna le immagini» rifà arredo e immagini.

Prova e2e: `catasto.spec.mjs`, «modalità agenzia». Scheda sintetica → pacchetto in circa 40 s.

**Da misurare:** la riuscita su schede vere (scansioni dell'Agenzia delle Entrate, foto) con un banco privato come `docs/banco-cad.md`: schede fuori dal repository, solo i numeri nel documento.
