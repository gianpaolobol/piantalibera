# PL-15 — Render a livelli: cambiare una cosa sola

*[Claude] 16 dicembre 2026 — piano approvato da Gian in chat ("ok procedi"). Da rivedere con Codex prima del codice.*

## Perché

Il 8/12/2026 Google ha presentato Nano Banana 3: divide un'immagine in livelli (sfondo, oggetti, testo), ricostruisce ciò che c'era dietro, modifica un solo oggetto, usa il colore esatto del marchio. È il problema più frequente dei render AI: chiedi di cambiare una cosa e cambia tutto.

**Non lo integriamo**: costa per ogni immagine, non ha un livello API gratuito e manda le immagini ai server di Google (regola di Gian: nessuna dipendenza a pagamento né invio di dati a terzi senza necessità). Lo replichiamo meglio, perché **noi i livelli non dobbiamo indovinarli: li conosciamo dal modello 3D**. Nano Banana stima da una foto cosa c'è dietro un divano; Pianta Libera lo sa.

## Cosa c'è già

| Funzione | Dove | Stato |
|---|---|---|
| Ritocco con maschera dipinta a mano, il resto resta identico (composizione con bordi sfumati) | `editor-src/052-avanguardia.js` (`openMaskEditor`, `compositeMask`) | funziona |
| Passaggio "materiali" a colori piatti con legenda, inviato al fornitore come guida | `editor-src/08-ai.js` (`materialsCanvas`) | funziona |
| Profondità e contorni dalla scena | `editor-src/08-ai.js` (`depthCanvas`, `linesCanvas`) | funziona |
| Segmentazione di foto vere nel dispositivo (SegFormer, D-FINE) | `shared/photo-seg.js`, `077-foto3d.js` | funziona (foto) |

## Cosa aggiungere

### 1. Passaggio "oggetti" (ID) dalla scena
Un render a colori piatti in cui **ogni elemento ha il suo colore**: muro per muro, apertura, arredo, solaio, copertura, terreno, cielo. Stessa camera, stessa risoluzione del render, antialiasing spento. Si genera insieme a `materialsCanvas` e si salva con il render nella galleria del progetto.

### 2. "Tocca e cambia" al posto del pennello
Nel ritocco, un clic sul render seleziona l'oggetto sotto il cursore usando il passaggio ID (maiusc+clic per aggiungerne altri; "tutto lo stesso materiale" con il passaggio materiali). La maschera è esatta al pixel, poi sfumata di 1-2 px. Il pennello resta per le correzioni a mano.

### 3. Cambi senza AI, gratuiti e istantanei
Molte modifiche non hanno bisogno di rigenerare:
- **Colore esatto (#RRGGBB, codici RAL o NCS):** si ricolora la zona selezionata nel render AI mantenendo luci e ombre (si cambia tinta e saturazione, si conserva la luminosità). Nessuna chiamata al fornitore.
- **Materiale o oggetto nel modello:** si cambia nel 3D e si ripete il render solo della zona (vedi 4), il resto resta identico.

### 4. Rigenerare solo la zona
Per un cambio vero (un divano diverso, un altro pavimento): si manda al fornitore l'immagine con la maschera dal passaggio ID; con un modello di **inpainting** solo la zona viene rigenerata; altrimenti si usa il ritocco attuale (rigenerazione intera + composizione). In entrambi i casi la composizione finale garantisce che fuori dalla maschera i pixel siano **identici** all'originale.
Fornitore: un modello di inpainting tra quelli già in uso (Cloudflare Workers AI) o ComfyUI nel pacchetto locale; da verificare disponibilità, licenza e costo in Neurons prima di scegliere. Nessun fornitore fissato nel codice: va dietro l'interfaccia del contratto `/api/render` (nuovo campo facoltativo `mask`, versione 1.3).

### 5. Esportazione a livelli
Pulsante "Scarica a livelli" sul render: un archivio ZIP con PNG trasparenti, uno per gruppo (cielo e terreno, edificio, aperture, arredi, persone e vegetazione, quote e testi) più il render intero.
- I pixel visibili vengono dal render AI ritagliato con il passaggio ID.
- **Ciò che sta dietro** non va inventato: per ogni livello si esegue un render tempo reale della scena senza gli oggetti davanti, che riempie i buchi in modo geometricamente esatto (stile diverso da quello AI, segnalato nel nome del file); a richiesta, riempimento AI della sola zona.
- **Testi e quote** come livello vettoriale SVG, sempre modificabile: non passano mai dal modello AI.
- In seguito: file PSD a livelli (scrittura locale, nessun servizio).

### 6. Per le foto importate
Per le immagini che non vengono dalla scena (foto di un cantiere, render esterni) si usa la segmentazione già presente nel dispositivo (`shared/photo-seg.js`) per proporre i livelli. Qualità inferiore rispetto alla scena, va dichiarata.

## Confronto atteso

| | Nano Banana 3 | Pianta Libera PL-15 |
|---|---|---|
| Separazione in livelli | stimata dall'immagine | **esatta dal modello 3D** |
| Ciò che sta dietro | inventato dal modello | **ricostruito dalla geometria** |
| Cambio di colore esatto | sì, a pagamento | sì, **locale e gratuito** |
| Testo modificabile | riscritto dal modello | **vettoriale, mai generato** |
| Il resto resta identico | in genere | **garantito pixel per pixel** |
| Costo e dati | per immagine, server Google | quota gratuita esistente, nessun invio per i cambi locali |

## Fasi

| Fase | Contenuto | Fatto quando |
|---|---|---|
| 1 | Passaggio ID + "Tocca e cambia" nel ritocco esistente | clic su un oggetto = maschera esatta; test Playwright su progetto di prova |
| 2 | Ricolorazione locale con codice colore | colore misurato nel render entro ΔE 3 dal codice scelto, ombre conservate |
| 3 | Esportazione ZIP a livelli con riempimento dalla geometria e SVG di quote e testi | i livelli ricompongono il render originale senza differenze |
| 4 | Campo `mask` nel contratto `/api/render` e inpainting dietro l'interfaccia del fornitore | prova su 10 render reali, costo misurato in Neurons |
| 5 | PSD a livelli; livelli proposti per le foto importate | file aperto correttamente in Photoshop, GIMP e Photopea |

## Regole
- Il render resta etichettato come generato con AI; i livelli riempiti dalla geometria sono dichiarati come tali.
- Nessuna immagine esce dal dispositivo per i cambi locali (fasi 1-3, 5).
- Nessuna promessa di fedeltà tecnica: il render non è un elaborato certificato.
