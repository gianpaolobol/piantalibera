# Editor 3D di Pianta Libera — stato e architettura

Branch `feature/editor-3d-render-api` · aggiornato il 6 novembre 2026 da Claude.

## Dove si trova

| Percorso | Contenuto |
|---|---|
| `editor-src/` | sorgenti dell'editor divisi per modulo (vedi sotto) |
| `scripts/build-editor.mjs` | assembla `public/index.html` (con `--check` verifica che sia aggiornato) |
| `public/` | sito pronto: `index.html` + `assets/`; si carica così com'è su qualsiasi hosting statico |
| `shared/contract.js` | validazione del contratto, usata dal Worker e dal servizio di prova |
| `worker/` | Worker Cloudflare (asset + `/api/render` con Workers AI) |
| `server/mock-render-server.mjs` | servizio di prova del contratto `/api/render` (+ file statici di `public/`) |
| `server/php/api/` | backend PHP alternativo per hosting condiviso |
| `docs/api-render-contract.md` | contratto API |

Avvio: `npm install` → `npm run dev` → apri `http://localhost:8787/`.

## Moduli (`editor-src/`)

| File | Ruolo |
|---|---|
| `head.html` | struttura della pagina e stile (temi chiaro/scuro) |
| `01-base.js` | utilità, catalogo materiali (procedurali + texture fotografiche), cache materiali, asset |
| `02-lib.js` | libreria: alberi procedurali per specie, sagome di persone, ~55 arredi parametrici e realistici, libreria personale |
| `03-model.js` | scena Three.js, cieli HDRI, occlusione ambientale, costruzione del modello dai dati di pianta, pass per l'AI (vista, profondità, contorni, materiali) |
| `04-plan.js` | pianta 2D: disegno, aggancio, selezione, trascinamento, undo/redo |
| `045-plan-pro.js` | pianta di precisione: selezione multipla, appunti, rotazione/specchio, quote, snap, menu contestuale, barra di stato, piani a schede, aiuto |
| `047-fase2.js` | muri ad arco, etichette e superfici dei locali, unità, tabella dei livelli; nel 3D selezione/trascinamento, visita a piedi, camere salvate, metro, taglio verticale; elenco oggetti; trascina dal catalogo |
| `048-fase3.js` | pennello e lati dei muri, posa dei pavimenti, battiscopa, controsoffitti, luci artificiali, sole da luogo/data/ora, modelli di porte e finestre con oscuranti, scale e ringhiere parametriche, tetti a padiglione e a una falda |
| `05-ui.js` | ispettore, piani, schede |
| `06-online.js` | Poly Haven (modelli, HDRI, texture CC0) e libreria personale |
| `07-io.js` | esportazioni (GLB, OBJ+MTL, 3MF/STL, DXF, PNG, pacchetto AI, JSON) e importazioni (DWG, DXF, PDF, immagini, DAE/OBJ/glTF/FBX/3DS/STL anche in .zip con texture) |
| `075-auto3d.js` | motore «pianta + prospetti → 3D», funzioni pure testate in `tests/auto3d.test.mjs` |
| `076-auto3d-ui.js` | pannello «Da pianta e prospetti al 3D» nella scheda Importa |
| `08-ai.js` | client render: modalità base e avanzata, adattatore configurabile, polling, confronto prima/dopo |
| `049-progetti.js` | panorama 360° con visore, immagini 4K e serie dalle camere, coda di render AI, raccolta dei progetti nel browser (IndexedDB) |
| `050-tavole.js` | tavole tecniche (registratore vettoriale, piante con quote, prospetti, sezione, cartiglio; PDF, SVG, DXF) e computo delle quantità |
| `051-condivisione.js` | link per il cliente, modalità di sola lettura, commenti in pianta |
| `052-avanguardia.js` | ritocco AI con maschera e galleria nel progetto, video, IFC4, anteprima di stampa 3D, pannello staccabile, tablet |
| `057-raytracing.js` | [Claude, 18/12/2026] H-01: render fotorealistico nel dispositivo (ray tracing progressivo WebGL2, riduzione del rumore, finestra in Esporta) |
| `058-webgpu.js` | [Claude, 18/12/2026] H-14: lo stesso motore in WebGPU (WGSL), scelta automatica e ritorno a WebGL2 |
| `../shared/bvh.js` | BVH (SAH a 12 contenitori) per il ray tracing, provato con `node --test tests/bvh.test.mjs` |
| `09-init.js` | progetto di esempio, migrazione dello schema, avvio |
| `../shared/geometria.js` | geometria pura della pianta (asse dei muri, proiezioni, superfici, facce raccordate), incorporata nell'editor e provata con `node --test` (#64) |

Tecnologie: JavaScript senza framework, Three.js r147 (build UMD da jsDelivr, versioni fissate), fflate, dxf-parser e pdf.js caricati su richiesta.

## Funzioni

- Pianta 2D con muri a spessore, stanze rettangolari con muri in un gesto, pavimenti a poligono, porte e finestre parametriche, più piani, coperture piane e a due falde, quote, aggancio, inserimento di misure da tastiera, undo/redo.
- 3D in tempo reale: cielo HDRI, ombre morbide, texture in scala reale, soffitti, viste preimpostate (esterno, volo d'uccello, interno, dall'alto), sezione orizzontale, qualità alta con SSAO.
- Libreria con anteprima di ogni oggetto (`public/assets/anteprime/*.webp`, rigenerabili con `npm run build:anteprime`; per la libreria personale l'anteprima si disegna nel browser), ricerca per nome e scheda dell'oggetto selezionato.
- **Da pianta e prospetti al 3D** (DWG o DXF, anche una tavola unica): vedi sotto.
- Libreria: soggiorno, pranzo, cucina, camera, studio, bagno, esterni, verde (quercia, tiglio, betulla, olivo, cipresso, pino, palma, arbusti, siepe) e sagome di persone; 4 modelli realistici CC0/CC-BY; Poly Haven; libreria personale (`assets/personale/indice.json`).
- Import da SketchUp tramite COLLADA con texture: i materiali entrano nella libreria del progetto e si applicano a muri, pavimenti e coperture.
- Export: GLB e OBJ per D5 Render (un oggetto per materiale, nomi leggibili), 3MF/STL per la stampa 3D in scala con parete minima, basamento e piani separati, DXF della pianta, PNG, pacchetto AI, progetto JSON (schema versione 2 con migrazione dalla 1).
- Render AI: preset «Backend Pianta Libera» sul contratto `/api/render` (vista + profondità + contorni + camera), modalità fedele/creativo, polling dei lavori, galleria con confronto. Preset diretti verso servizi esterni solo per prove locali.

- **Ricostruzione del 3D per piano** (revisione 11/2026, #63): a ogni modifica si ricostruiscono solo i piani i cui dati sono cambiati (impronta per piano in `levelKeys`, gruppi riusati in `LV3D`); `rebuildNow()` è la ricostruzione immediata, `rebuild3D()` la mette al fotogramma successivo.
- **Arredi più leggeri nel 3D** (revisione 11/2026, #63): quando un modello pronto viene preparato (`finishTpl` → `mergeTplMeshes`, `02-lib.js`) i suoi pezzi con lo stesso materiale e le stesse ombre si uniscono in una sola mesh; sagoma, materiali e selezione restano identici. Edificio grande di prova: da 9.625 a 2.425 mesh.
- **Quote dei muri visibili dall'inizio** (revisione 11/2026, #61): la lunghezza di tutti i muri («Quote» nella barra di stato) è accesa per impostazione; chi l'ha spenta la ritrova spenta.

- **Per iniziare** (revisione 11/2026, U12): finché non si chiude, il pannello senza selezione mostra tre punti di partenza (disegna una stanza, importa una pianta, progetto vuoto); la scelta resta nelle preferenze del browser (`PREFS.introDone`).
- **Un solo selettore del piano** (revisione 11/2026, U8): con la pianta visibile il piano si sceglie dalle schede sopra la pianta («+» aggiunge un piano, secondo clic sul piano attivo per le sue opzioni); il menu «Piano» in alto compare solo in sola vista 3D e su telefono.
- **Scheda Esporta riordinata** (revisione 11/2026, #60): in cima Salva progetto, Tavole tecniche e Condividi con il cliente; sotto «Per altri programmi» D5/Blender, pacchetto AI, stampa 3D, DXF, immagini e IFC.
- **Intestazione compatta** (revisione 11/2026, #59): sul computer una sola riga (annulla e ripristina come icone, senza slogan); il suggerimento dello strumento sta sopra la barra di stato e va a capo invece di troncarsi; «Scala rif.» e «Sposta rif.» compaiono solo se il piano ha una base di ricalco; il menu «Camere…» ha sempre la sua etichetta.
- **Rapporto aeroilluminante** (revisione 11/2026): nella tabella dei locali (scheda Elenco) superficie delle finestre e delle porte vetrate sul perimetro e R.A.I. (finestre / superficie netta), con ⚠ sotto 1/8 (D.M. 5/7/1975, verifica indicativa).
- **Cartiglio con i dati dello studio** (revisione 11/2026): Esporta → Tavole tecniche, campi «Studio / progettista», «Committente» e «Luogo» (`P.tav.info`), scritti nel cartiglio di ogni foglio.
- **Progetti aperti da file** (revisione 11/2026, #56): oltre alla sanificazione dei testi e degli identificativi si correggono i valori fisici: muri più corti di 1 cm tolti, spessori e altezze non positivi riportati ai valori predefiniti, aperture con misure positive e dentro il loro muro, aperture senza muro tolte.
- **Accessibilità** (revisione 11/2026, #62): ogni campo dei pannelli prende il nome dall'etichetta visibile (`autoLabel`, anche nei pannelli ridisegnati); lista delle schede con soli figli `tab` (il pulsante «Stacca» è accanto); ordinamento annunciato sulle intestazioni di colonna; tabelle scorrevoli raggiungibili da tastiera; messaggi annunciati (`aria-live`). Prova axe (WCAG 2.2 AA) nelle prove nel browser.
- **Storia di annulla leggera** (revisione 11/2026, #55): le immagini incorporate nel progetto (texture importate, foto, basi di ricalco oltre 8 KB) si tengono una volta sola; la storia conserva solo riferimenti (`snapOf`, `fromSnap`, `historyBytes` in `04-plan.js`).
- **Senza WebGL** (revisione 11/2026, #67): se il browser non può usare la grafica 3D (PC senza accelerazione, macchine virtuali, desktop remoto) l'editor si apre lo stesso; la vista 3D mostra un messaggio con le possibili soluzioni e funzionano pianta, tavole, computo ed esportazioni. Il renderer diventa un oggetto inerte (`inertObject`, `03-model.js`); visore 360° e anteprima di stampa avvisano.

## Pianta di precisione (fase 1 della roadmap d'interfaccia)

- **Selezione**: clic, Maiusc+clic per aggiungere/togliere, trascinamento nel vuoto = selezione a riquadro (su touch sposta la vista), Ctrl+A. Più elementi si spostano insieme trascinandone uno o con le frecce (Maiusc ×10); i muri non selezionati collegati seguono.
- **Modifica**: Ctrl+C / Ctrl+V (incolla al cursore) / Ctrl+D, `[` e `]` ruotano di ∓90°, Specchia, Canc. Maniglie sull'oggetto selezionato: cerchio = rotazione a passi di 15° (Alt libera), quadrato = scala. Mentre si trascina un oggetto compaiono le distanze libere dai muri nelle quattro direzioni.
- **Menu col tasto destro** (il trascinamento col destro sposta ancora la vista): proprietà, copia, duplica, incolla qui, ruota, specchia, dividi il muro, inverti apertura, elimina; nel vuoto: crea il locale, seleziona tutto, inquadra.
- **Quote** (strumento Q): due punti e la distanza; selezionabili, modificabili (lunghezza, distanza), salvate nel progetto (`P.dims`). «Quote» nella barra di stato mostra la lunghezza di tutti i muri.
- **Disegno muri**: lunghezza digitata, Tab per l'angolo (gradi, antiorario da est), Invio; la linea può essere l'asse o uno dei due fili (gli spigoli si ricalcolano); stanza rettangolare con misure interne, in asse o esterne; «Orto» blocca i muri a 90°; dividere un muro dal menu.
- **Aggancio** (barra di stato): griglia (1–25 cm), estremi di muri e locali, punti medi, lungo i muri, linee guida di allineamento; preferenze salvate nel browser.
- **Locale automatico**: doppio clic nel vuoto dentro muri chiusi (bordo agganciato alle facce dei muri).
- **Piani a schede** sopra la pianta, piano inferiore in trasparenza; doppio clic su un elemento apre le proprietà; `?` mostra tutte le scorciatoie.

- **Da foto al 3D** (scheda Importa, `editor-src/077-foto3d.js`, `shared/photo-seg.js`): dalla foto di un interno a una bozza 3D. **Dal 10/11 misura nel dispositivo con la profondità** (`shared/photo-depth.js`): MoGe-2 ViT-S (Microsoft, MIT) in ONNX int8 (42 MB, release `modelli-v1`, servito da `public/modelli/` in due parti) con onnxruntime-web 1.22 (WebGPU o WebAssembly) stima per ogni pixel il punto 3D in metri; dal piano del pavimento si ricavano altezza e inclinazione della fotocamera, dalle normali delle pareti l'orientamento e le distanze della scatola (fondo, sinistra, destra), dal soffitto l'altezza: spigoli, scala e inclinazione senza misure dell'utente (restano modificabili). Gli arredi si collocano dai loro punti 3D (letti e tavoli al centro dei punti visti, mobili dal fronte più metà profondità). Il rilevatore D-FINE S Objects365 (transformers.js) separa gli oggetti uno per uno (sedie, mobili, comodini). Se il modello non è disponibile si torna al modello di stanza dalla segmentazione. Sui computer (puntatore fine, memoria ≥ 8 GB) segmentazione SegFormer-b5 e rilevatore a soglia .3, su telefoni e tablet SegFormer-b2 e soglia .45 (`F3_FORTE`); la cucina si riconosce anche da piano, lavello e mobili. Banco su foto vere NYU in `docs/banco-foto.md`. Pulsanti «Scatta una foto» (fotocamera) e «Scegli una foto». Insieme all'analisi del server, nel dispositivo gira la segmentazione SegFormer-b2 ADE20K (transformers.js 3.8.1, modello ~28 MB scaricato una volta): adatta alle giunzioni soffitto-parete e parete-pavimento un modello di stanza a scatola (inclinazione, rotazione, altezza della fotocamera, distanze dalle pareti e, senza EXIF, campo visivo; Nelder-Mead da 24 partenze) e propone gli spigoli della parete di fondo, anche fuori dalla foto, quando almeno il 57 % circa dei punti cade sugli spigoli del modello (riserva: spezzata a tre tratti con affidabilità ≥ 0,6); le finestre comprendono quello che si vede fuori (cielo, verde, edifici); un davanzale coperto da un arredo va a 90 cm; arredi tagliati dal bordo della foto si collocano dal bordo superiore a quota nota; tipo di arredo corretto dalle misure (divano/poltrona, tavolo/tavolino, letto singolo/matrimoniale); lampade con la base sopra l'orizzonte diventano lampadari; doppioni tra arredi grandi eliminati; le persone restano in elenco spente; le maschere danno i riquadri esatti di porte, finestre e arredi, ricompongono le aperture tagliate da un mobile, distinguono finestra e portafinestra dal pavimento sotto il davanzale; gli elementi visti solo dal modello linguistico restano in elenco ma esclusi; aperture sovrapposte sullo stesso muro vengono separate o scartate. L'AI (`/api/foto`) riconosce porte, finestre, arredi, luci, persone, materiali e luce; nella finestra di revisione si portano i quattro punti sugli spigoli della parete di fondo (con lente d'ingrandimento), si indica una misura nota (altezza del soffitto, larghezza della parete o altezza della fotocamera) e si correggono categorie e riquadri. La geometria viene dalla prospettiva: campo visivo dall'EXIF o stimato, inclinazione dalle verticali della parete, scala dalla misura; aperture proiettate sui muri, arredi sul pavimento (allineati alla parete se la toccano), lampadari sul soffitto. Crea stanza, muri, aperture, oggetti, colore delle pareti, pavimento, luci e la camera «Vista della foto», con il pulsante «Foto» per sovrapporre l'originale alla vista 3D. Non è un rilievo.
- **Etichette degli strumenti**: una parola sotto ogni icona (Seleziona, Muro, Stanza, Pavimento, Porta, Finestra, Materiali, Arredi, Quota, Scala rif., Sposta rif.); «Scala rif.» e «Sposta rif.» lavorano sulla base di ricalco importata.
- **Tipi di muro** (pannello Muro, Nuovi muri e selezione multipla): Tramezzo 8/10/12, Portante interno 30, Esterno 40+15 (cappotto) e «Altro (cm)». Ingrossando un muro esterno la faccia interna resta ferma (lato verso i locali) e gli angoli si raccordano; i tramezzi crescono sull'asse. L'ultimo tipo scelto diventa il predefinito dei muri nuovi (`editor-src/054-muri.js`).
- **Porte specchiate**: «Specchia» (pannello: «Specchia (cerniera)») inverte il lato della cerniera, «Apre dall'altro lato» il verso; in 3D l'anta sta a filo del lato verso cui apre e la maniglia è dal lato opposto alla cerniera.
- **Nuova versione**: tornando in primo piano (app per telefono, scheda aperta) l'editor confronta l'impronta dello script con quella pubblicata e propone «Aggiorna».
- **Muri ad arco**: strumento Muro, forma «Arco»: due clic per gli estremi, il terzo fissa la freccia. L'arco resta un gruppo (freccia e spessore modificabili, si seleziona intero).
- **Locali**: l'etichetta si trascina; superficie netta, lorda (fino alla mezzeria dei muri), perimetro e volume nell'ispettore; locale senza soffitto.
- **Unità** m / cm / mm nella barra di stato (quote, etichette, misure).
- **Tabella dei livelli** nella sezione Piano: nome, quota, altezza, spessore solaio modificabili in un colpo.

Fase 1 completata.

## 3D e pannelli (fase 2)

- **Nel 3D**: clic su oggetto, muro, porta/finestra o pavimento = selezione condivisa con la pianta (Maiusc aggiunge); trascinamento di un oggetto sul suo piano con aggancio alla griglia. Dal 13/11 la selezione si vede anche nel 3D: muri, aperture e solai hanno una sagoma colorata in trasparenza (visibile anche dietro altri elementi), gli oggetti il riquadro. Il clic usa ciò che si è colpito: sul muro sceglie il muro o l'apertura a quell'altezza, sul pavimento il locale (non più quote o arredi vicini in pianta).
- **Cornici e balconi** (13/11, `056-cornici.js`): porte e finestre hanno «Cornice esterna» (pietra) e «Cornice interna»/«Mostrina» in cm, con «Applica a tutte le finestre/porte del piano». Nella scheda del locale: «Cornice del soffitto» (profilo a gola, altezza in cm) e «Balcone o terrazzo» (niente soffitto, parapetto a ringhiera, in vetro o in muratura con copertina sui lati che non poggiano su un muro, altezza 0,80–1,50 m). Il computo misura cornici e parapetti in metri. Dal riconoscimento: i locali chiamati balcone, terrazzo, loggia o veranda diventano balconi; nei prospetti un rettangolo che racchiude la finestra con margini uguali di 11–35 cm è la sua cornice (prima veniva preso per il vano, che risultava più grande).
- **Solaio** (13/11): ogni locale ha il suo solaio, nella scheda del locale: spessore, struttura (laterocemento, calcestruzzo armato, predalles, legno, acciaio e lamiera, vespaio), estradosso, intradosso, superficie e volume. Lo spessore cambia il 3D e l'IFC (`IfcSlab` per locale, `.BASESLAB.` se su vespaio, `Pset_SlabCommon` e quantità).
- **A piedi**: W A S D o frecce (Maiusc corre), trascinare per guardarsi intorno, Esc per uscire; l'osservatore compare in pianta.
- **Camere salvate**: menu «Camere…» nella barra 3D (salva, richiama, rinomina ed elimina anche nella sezione Piano); salvate nel progetto (`P.cameras`).
- **Metro 3D**: due clic sulle superfici, distanza a schermo; «Metro» di nuovo per chiudere.
- **Vista 3D**: soffitti visibili o no, taglio verticale lungo X o Z con posizione in %.
- **Scheda Elenco**: oggetti ordinabili per colonna, nascondi/blocca, clic per selezionare; tabella dei locali con netta/lorda/perimetro e totali; esportazione CSV.
- **Catalogo**: le schede si trascinano nella pianta o nel 3D; ★ per i preferiti, «Recenti» per gli ultimi inseriti.

## Architettura (fase 3)

- **Pennello dei materiali** (B): clic su muro, pavimento, soffitto, battiscopa o copertura. Nel 3D si dipinge un lato del muro (lato A = sinistra percorrendo il muro, lato B = destra; `w.matA`, `w.matB`), in pianta il muro intero. Alt+clic o «Contagocce» preleva.
- **Locali**: posa del pavimento (modulo, rotazione 45° per la diagonale, origine; `r.tile`), battiscopa con altezza e materiale (`r.skirt`, interrotto dalle porte), controsoffitto a quota scelta e materiale del soffitto (`r.ceilH`, `r.ceilMat`), «applica a tutto il piano».
- **Luci**: categoria Luci del catalogo (faretto a incasso, sospensione, plafoniera, applique; si agganciano al soffitto o alla parete) più lampada da terra e comodino; flusso in lumen e temperatura di colore per oggetto (`o.light`); luci accese al tramonto e di notte, sempre o mai (`P.lightsMode`).
- **Sole da luogo, data e ora** (`P.site`): città o coordinate, fuso, ora legale europea, nord della pianta (ruota anche la bussola); di notte niente sole né riflessi del cielo.
- **Porte**: a battente, a due ante, a vetro, portafinestra, scorrevole esterna, a scomparsa, basculante. **Finestre**: a battente, vasistas, scorrevole, fissa; oscuranti: persiane o tapparella sul lato esterno (riconosciuto dai locali, invertibile). Simboli di pianta per ogni modello (`o.style`, `o.shut`).
- **Scale** parametriche (una rampa, a L, a U, a chiocciola): dislivello dal piano sopra, alzate, pedata, larghezza, svolta, corrimano e ringhiera a montanti o vetro, verifica 2a + p; il solaio del piano sopra e il soffitto vengono forati sull'ingombro. **Ringhiere/parapetti** a montanti, vetro o muratura (`o.p`).
- **Tetti** a padiglione e a una falda (con la direzione della falda e i tamponamenti dei muri), oltre a piano e a due falde. Dalla revisione 11/2026 (#52) le coperture seguono la sagoma della pianta: su piante a L, T, U si costruisce un tetto per ogni rettangolo massimo della sagoma e i tetti si incontrano nei compluvi (la falda unica resta un solo piano su tutta la sagoma); il computo misura la sagoma con lo sporto. Con muri obliqui resta il rettangolo d'ingombro (`roofRects`, `03-model.js`).
- **Copertura personalizzata** (13/11, `055-tetto.js`): tipo «Personalizzata (falde modificabili)». Le falde nascono identiche alla copertura automatica di prima (sporto compreso) e si modificano in pianta con «Modifica le falde in pianta»: clic su un vertice per spostarlo (i vertici in comune con le altre falde si muovono insieme) o scriverne x, y e quota; clic su una falda per la pendenza (resta ferma la gronda, il lato più basso) o per alzarla/abbassarla; doppio clic su un lato aggiunge un punto; «Nuova falda» si disegna a clic (Invio o clic sul primo punto per chiudere); Canc elimina, Esc finisce. «Ricrea da…» riparte da due falde, padiglione, una falda o piana. I muri esterni salgono da soli fino all'intradosso delle falde (timpani, disattivabili). Spessore delle falde, superficie reale nel computo, IFC `IfcRoof .FREEFORM.`.
- **Immagini**: vista in 4K, panorama 360° equirettangolare con visore e JPG con metadati GPano, tutte le camere salvate in 4K in uno zip.
- **Coda di render AI**: vista corrente e camere salvate in coda, elaborate una alla volta; si ferma a errore o quota esaurita.
- **Progetti**: pulsante in alto con tutti i progetti di questo browser (IndexedDB, salvataggio automatico con anteprima): nuovo, apri, duplica, rinomina, scarica .json, elimina con conferma.
- **Riapertura sicura** (revisione 11/2026, #51 #58 #69): il salvataggio rapido (`localStorage`) tiene l'ora dell'ultima scrittura; alla riapertura si confronta con la raccolta Progetti e si apre la versione più recente. Se il progetto è troppo grande per il salvataggio rapido, la copia vecchia si toglie e alla riapertura si legge la raccolta. Ogni scheda del browser ricorda il suo progetto (`sessionStorage`). I modelli importati (DAE, OBJ, FBX…) si ricaricano dalla raccolta e non si perdono più. Uscendo dalla pagina la raccolta si scrive subito.
- Anteprime del catalogo: `npm run build:anteprime -- --mancanti` genera solo quelle nuove.

## Avanguardia (fase 4)

- **Tavole tecniche** (Esporta → Tavole tecniche): una pianta per piano con catene di quote esterne automatiche, linea di sezione e nord; i quattro prospetti nominati con il nord vero; la sezione A-A (verticale o orizzontale, posizione e verso) con le parti tagliate campite, più fino a cinque sezioni B-B … F-F (dal 14/12/2026, «Aggiungi una sezione»), ognuna segnata in pianta e con il suo foglio; il computo. Fogli A4–A1 con cartiglio, scala 1:50/1:100/1:200 (ridotta da sola se il disegno non entra). PDF unico, SVG e DXF per foglio. La pianta è lo stesso disegno dell'editor scritto su un registratore vettoriale; prospetti e sezioni sono proiezioni ortogonali dei triangoli del modello con rimozione delle parti nascoste per profondità. Il DWG è un formato chiuso: si apre il DXF in AutoCAD e si salva in DWG.
- **Computo** (scheda Elenco; dalla revisione 11/2026 le finiture si misurano sul filo di ciascun lato con gli angoli raccordati, le aperture non superano il muro; prova a mano nei test, #53 #65): murature per spessore (m² netti di aperture, m³), finiture per lato, pavimenti, battiscopa, controsoffitti e tinteggiature, porte e finestre per modello e misura, oscuranti, copertura in falda, scale, ringhiere, luci, arredi. Prezzi unitari scritti dall'utente (`P.prices`, mai condivisi), importi, totale, CSV, pagina nel PDF.
- **Link per il cliente** (Esporta → Condividi con il cliente): link di 30 giorni, sola lettura (`?condividi=<id>`), commenti puntati in pianta con la vista 3D allegata, lettura e «risolto» lato progettista, aggiornamento del link con le modifiche. API in `shared/share.js`, privacy in `docs/privacy.md`.
- **AI nel progetto**: i render restano nella galleria del progetto (IndexedDB); **Ritocca una zona**: si dipinge una maschera sul render e si scrive la modifica; il risultato del servizio si incolla solo nella zona dipinta, con bordi sfumati, così il resto resta identico.
- **[Claude] Stato di fatto e comparativa «gialli e rossi»** (14/12/2026, P7-01 di `docs/obiettivo-plan7.md`; `editor-src/057-comparativa.js`, calcolo in `shared/comparativa.js`, prove in `tests/comparativa.test.mjs`): Esporta → Tavole tecniche → «Fissa lo stato attuale come stato di fatto» (oppure da un file di progetto .json) conserva nel progetto una copia di muri, aperture e piani (`P.sdf`). Da quel momento le modifiche sono progetto: nella pianta dell'editor (a scelta) e nei fogli «Comparativa» delle tavole le demolizioni sono gialle e le nuove costruzioni rosse, con legenda e superfici in pianta. Aprire una porta in un muro esistente è demolizione, chiudere una finestra è costruzione, allargare un vano dà due strisce gialle, spostare un muro una striscia gialla e una rossa. Il confronto è fra rettangoli nel sistema di ogni muro, esatto per muri paralleli o perpendicolari; differenze sotto 1,5 cm sono trascurate (arrotondamenti). Dopo le sezioni le tavole aggiungono «Prospetti e sezioni comparativi», solo per le viste con differenze: nei prospetti si confrontano le parti di facciata viste (muri paralleli alla vista, meno ciò che è nascosto da muri più vicini, con i vani di porte e finestre all'altezza vera), nella sezione le parti di muro tagliate; dentro i gialli si ridisegnano telai, vetri e porte del progetto. Limiti: un muro inclinato rispetto a un altro non lo «copre»; nei prospetti contano solo i muri paralleli alla vista (non coperture, balconi, cornici).
- **[Claude] Muri a strati con i retini** (14/12/2026, P7-03 di `docs/obiettivo-plan7.md`; `editor-src/058-strati.js`, calcolo in `shared/strati.js`, prove in `tests/strati.test.mjs`): ogni muro ha una stratigrafia. Senza strati propri valgono quelli del suo tipo (tramezzi 8/10/12 = intonaco + forato + intonaco; portante 30 = intonaco + laterizio 27 + intonaco; esterno 40 + cappotto 15 = intonaco + laterizio 38,5 + isolante 15), con il primo strato verso il locale; altrimenti intonaco + muratura + intonaco. Nella scheda del muro «Stratigrafia» si cambiano materiale e spessore di ogni strato, si aggiungono, tolgono e invertono strati; cambiando uno spessore cambia lo spessore del muro (la faccia verso il locale resta ferma). Nelle tavole «Muri tagliati in pianta»: automatico (a strati a 1:50, pieni a 1:100 e 1:200), a strati o pieni; a strati ogni materiale ha il suo retino (laterizio a 45°, c.a. incrociato, isolante a dente di sega, legno a venature, intonaco e cartongesso in grigio) e il foglio ha la legenda dei materiali. Ai nodi passa il muro più spesso e gli altri si fermano contro la sua faccia. L'IFC esporta gli strati come `IfcMaterialLayerSetUsage` (uno per composizione). Limiti: gli strati non girano gli angoli (l'angolo va a uno dei due muri); prospetti e sezioni restano a campitura unica; il 3D non mostra gli strati.
- **Video**: giro attorno all'edificio o volo tra le camere salvate (curva morbida), 360p/720p/1080p, MP4 o WebM secondo il browser; registra in tempo reale.
- **IFC4**: muri con vani, porte e finestre, solai, locali con superficie netta, piani, copertura, scale, ringhiere, luci e arredi (superfici triangolate). Verificato con web-ifc nelle prove. Dalla revisione 11/2026 (#57): muri con gli angoli raccordati (nessuna sovrapposizione, volume uguale al computo) e altezza del piano; materiali (`IfcMaterial`) su muri, solai, porte e finestre; `Pset_WallCommon` (IsExternal, LoadBearing, Reference), `Pset_DoorCommon`, `Pset_WindowCommon`, `Qto_WallBaseQuantities`. Il DXF della pianta e delle tavole dichiara la tabella dei layer. Dalla revisione 11/2026 (#64) il calcolo dell'IFC è in `shared/ifc.js` (`buildIFC`): muri, vani, porte, finestre, solai, locali, Pset e materiali nascono dai dati del progetto, mentre coperture e arredi arrivano già triangolati dal 3D; i test unitari (`tests/ifc.test.mjs`) rileggono il file con web-ifc e confrontano volume dei muri, superfici e proprietà con il calcolo a mano.
- **Anteprima di stampa 3D**: piatto della stampante scelta a grandezza reale, pezzi disposti, misure, volume, PLA stimato, pezzi troppo grandi in rosso.
- **Pannello laterale**: si allarga trascinando il bordo, si stacca e si sposta (ridimensionabile), si nasconde dal pulsante «Pannello»; preferenze salvate nel browser.
- **Tablet**: tocco prolungato in pianta = menu contestuale, prese più larghe per maniglie e muri, tasti a schermo per camminare nella visita a piedi, controlli più grandi con il dito.

## Render fotorealistico nel dispositivo (H-01, 18/12/2026)

[Claude] Esporta → **Render fotorealistico…** (`057-raytracing.js`, punti in `docs/obiettivo-homestyler.md`).
- **Ray tracing progressivo** in un contesto WebGL2 separato dalla vista: luce indiretta (fino a 6 rimbalzi, roulette russa dal terzo), sole come disco di 0,5° (ombre morbide), lampade della scena come piccole luci (luce diretta campionata), cielo HDRI della vista, materiali con colore, texture (pila sRGB 512 o 256 px), ruvidità e metallo (GGX), vetri sottili con Fresnel, foglie con i buchi della texture, colori dei vertici.
- **Stessa camera e stessa geometria** della vista: i triangoli si leggono da `modelGroup` (solo ciò che è visibile). Prova automatica: profondità del primo urto uguale a quella del raycaster di three.js (0 pixel diversi su 133 controllati).
- **Riduzione del rumore**: à-trous su luce «senza colore», guidato da normale, profondità e colore della superficie; prima toglie i pixel isolati troppo chiari. Le iterazioni calano con i campioni.
- **Esposizione** automatica (luminanza media logaritmica dopo 2 e 12 campioni) o come la vista, correzione ±2 stop; ACES e sRGB come la vista.
- **Risoluzione** come la vista, Full HD, 2K o 4K; qualità da 64 a 4096 campioni; si ferma e si riprende; PNG.
- **Privacy e costi**: nessuna richiesta di rete durante il calcolo (provato), nessuna quota, nessuna filigrana.
- Calcolo a riquadri di 256 px, quanti ne stanno in circa 28 ms per fotogramma: la pagina resta reattiva anche in 4K.
- **[18/12, H-13] Anteprima rapida**: per le immagini oltre 0,4 MP si calcola prima la stessa scena a ~0,25 MP (4 campioni, ripulita) e la si mostra ingrandita; l'immagine piena la sostituisce quando è più pulita.
- **[18/12, H-13] Rete AI contro il rumore** (scelta predefinita, «Rumore: Rete AI»): Intel Open Image Denoise in ONNX (`public/assets/denoise/`, Apache 2.0) con onnxruntime-web (WebGPU o WebAssembly), su colore, albedo e normali, a riquadri di 512 px; si applica a 4, 16, 64, 256… campioni e alla fine. Se la libreria non si carica si usa il filtro rapido. Durante il calcolo si scaricano solo la libreria e il modello: nulla viene inviato.
- **[18/12, H-14] Motore**: Automatico (WebGPU se il dispositivo lo offre), WebGPU o WebGL2; stesse immagini (`scripts/prova-webgpu.mjs`).
- **[18/12, H-15] Calcola nel cloud…**: compare se il servizio è attivo e si evidenzia quando sul dispositivo mancherebbero più di 90 s; consenso, anti-bot e quota; vedi `docs/render-cloud.md`.
- **Limiti attuali**: niente mappe di rilievo e di ruvidità (solo il colore), vetri senza rifrazione (lastre sottili), ombre che passano attraverso i vetri senza tinta, cielo campionato senza importanza (i cieli con sole molto forte fanno più rumore). Prossimi passi: H-02 (360° e video), H-03 (preset), rifinitura AI a partire da questa immagine.

## Da pianta e prospetti al 3D

Scheda Importa → «Da pianta e prospetti al 3D». Si caricano uno o più file DWG/DXF; i disegni della tavola vengono separati per vicinanza e riconosciuti dalle etichette («PIANTA…», «PROSPETTO SUD…»), dal nome del file o dal contenuto. Ogni disegno ha un'anteprima e un ruolo modificabile.

Dal 13/11 anche «Importa pianta» con un DWG/DXF propone per prima questa strada («Riconosci muri, porte, finestre e locali»): ogni muro prende il suo spessore dalle due linee. Restano come alternative «Solo base di ricalco» e «Linee singole → muri» (spessore unico, solo per disegni a linea d'asse).

- **Muri**: coppie di linee parallele a distanza tra 5 e 70 cm; restano solo gli spessori ricorrenti nel disegno (istogramma pesato sulla lunghezza) e i muri collegati agli altri. Le estremità si allungano fino all'asse del muro che incontrano.
- **Aperture**: vuoti tra 45 cm e 3,2 m lungo un muro; porta se c'è un arco di raggio compatibile, finestra se nel vuoto ci sono linee del vetro. Arco e vetro nello stesso vano = portafinestra. Le misure scritte accanto ai vani («80/210», «100x140», «hb 90») danno altezza, tipo, davanzale e alzatina quando la larghezza del vano le conferma; se non tornano il vano è un dubbio. Senza misure il davanzale è 1,00 m (dettagli in `docs/banco-cad.md`).
- **Scale**: rampe (pedate a passo regolare, verso dalla freccia) e gradini esterni su tre lati, anche dal layer delle scale, diventano oggetti scala parametrici (dritta o a U) invece di muri; da controllare quando manca la freccia o restano linee non spiegate.
- **Locali**: aree chiuse dai muri (raster a 5 cm), con il nome scritto dentro; pavimento scelto dal nome (bagno/cucina → gres, terrazzo → pietra, garage → cemento).
- **Prospetti** (sud, nord, est, ovest): altezza di gronda, aperture come rettangoli (telai interni e persiane scartati) con davanzale e altezza, copertura a due falde (timpano o falda vista di lato) o piana, sporto. Le aperture si abbinano a quelle della pianta per posizione lungo la facciata; quelle che mancano in pianta vengono aggiunte. Unità diverse (cm/mm) si correggono da sole.
- Quote, testi, campiture e arredi vengono esclusi per nome del layer; l'elenco dei layer resta modificabile.
- DWG: lettore libredwg compilato in WebAssembly (`@mlightcad/libredwg-web@0.8.2`, GPL-3.0), scaricato da jsDelivr solo quando serve (~11 MB). Alcuni DWG vecchi non si leggono: in quel caso si salva come DXF.

- **Dalla fase B del progetto CAD → BIM (13/11/2026, `docs/banco-cad.md`)**: pulizia delle linee spezzate, doppie e staccate e dei retini; piante ruotate raddrizzate; muri di spessore raro; porte e finestre vicino agli angoli; locali con superficie esatta (griglia sulle coordinate dei muri); porte scorrevoli. Banco di 200 piante: muri 99,7 %, aperture 98,3 % (tipo 99,6 %), locali esatti 95,2 % (prima 49,5 %).

- **Revisione guidata (fase C)**: «Riconosci muri, aperture e locali» mostra prima un'anteprima a colori con i dubbi in giallo (muri di spessore raro o con un capo libero, vani senza simbolo, superfici diverse da quelle scritte); per ogni dubbio Togli/Rimetti e Porta/Finestra; poi «Crea il modello BIM». Le correzioni restano se si cambiano layer, unità o ruoli.

- **Unità dalle porte** (13/11/2026): se il file dichiara un'unità sbagliata (tavola in centimetri dichiarata in millimetri, frequente), comandano gli archi delle porte. Filtro dei layer più ampio (impianti, superfici, scale, demolizioni, strutture, librerie di blocchi); gradini delle scale ignorati; se c'è un layer dei muri, le facce si cercano lì.

- **Tavole vere, secondo giro** (13/11/2026): muri a linea singola sul perimetro (spessore stimato, dubbio), muri antichi fino a 80 cm e con nicchie, locali agganciati ai muri a qualsiasi angolo, tutte le piante della tavola riconosciute come tali (una sola proposta per il modello). Misura in `docs/banco-cad.md`.

Limiti noti: un solo piano per volta (con gronda oltre 4,6 m l'app avvisa che i solai intermedi vanno aggiunti); coperture a padiglione e muri curvi non riconosciuti; pianta con il nord in alto. Va collaudato su tavole reali.

## Decisioni del proprietario (6/11/2026)

1. **L'editor è la pagina principale.** Il prototipo React/R3F è archiviato nel branch `archivio/prototipo-react` (i tag non sono pubblicabili da questa sessione).
2. **Fornitore per i test: Cloudflare Workers AI, FLUX.2 klein 4B**, tramite il Worker in `worker/`. Le immagini di riferimento (vista, profondità, contorni) vanno a 512 px; l'uscita è configurabile fino a 1920 px.
3. **Produzione su Cloudflare** (asset statici + Worker + KV). Il backend PHP resta come alternativa per stampa3dbologna.com.
4. **Repository pubblico.**

Scelte tecniche che restano diverse dalla bozza iniziale: editor in JavaScript senza framework con Three.js r147 UMD da CDN (r148+ ha tolto `examples/js`; il passaggio a moduli ES è possibile più avanti). Nessuna persona realistica inclusa: le scansioni gratuite non sono ridistribuibili, si aggiungono dalla libreria personale.

## Collaudo eseguito

- `npm run build` (controllo che `public/index.html` corrisponda ai sorgenti).
- `npm run test:unit`: 36 test (Worker e contratto con AI, KV e asset finti: multipart verso klein, guide facoltative, quote per IP e globali, kill switch, origini, lato massimo 512 px, errore del modello, Turnstile, cancellazione; condivisione: token, scadenza, commenti, limiti per IP, progetti non validi; server locale; motore pianta + prospetti).
- `npm run test:e2e`: 21 test Playwright (sicurezza dei progetti aperti; apertura senza errori, stanza + undo/redo, persistenza, esportazioni, render di prova ed errori, Turnstile, libreria, DXF → 3D, pianta di precisione, fase 1 completa, fase 2 nel 3D, fase 3 in tre prove: pennello e finiture; aperture, scale, tetti, luci e sole; 4K, 360°, coda di render e progetti; fase 4 in quattro prove: tavole, computo e IFC letto da web-ifc; link per il cliente con commenti; ritocco con maschera e galleria; video, anteprima di stampa e pannello; telefono 400 px). Gli stessi test girano in CI. La visita a piedi è provata solo come entrata/uscita (il browser senza GPU di CI va a pochi fotogrammi al secondo).
- **Non provati**: Workers AI reale (serve l'account Cloudflare), Poly Haven dal vivo, file SketchUp reale, D5 Render e slicer.
