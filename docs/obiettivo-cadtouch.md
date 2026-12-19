# [Claude] Obiettivo: fare meglio di CAD Touch (2026-12-19)

> Richiesta di Gian del 19/12/2026: «Pianta Libera deve integrare tutte queste funzioni e farle sue ed essere migliore di questa», con il link a un reel Facebook di CAD Touch.
> Questo documento fissa i punti **CT-01…CT-08**. Come per `docs/obiettivo-plan7.md` (P7) e `docs/obiettivo-homestyler.md` (H, PR #123), ogni punto ha una soglia misurabile: è «fatto» solo quando la soglia è misurata e scritta nella PR.

## 1. Cosa mostra CAD Touch (verificato il 19/12/2026)

- Fonte: il reel che Gian ha mandato ([link](https://www.facebook.com/share/r/1JWY3HtYzS/), pagina «CAD Touch», circa 24.000 visualizzazioni). Ho letto il titolo e la didascalia. Il video non l'ho visto, perché Facebook chiede l'accesso, e non ho trovato una scheda del prodotto con le funzioni dettagliate.
- Il flusso che promette, **tutto dal telefono**: si apre il **DWG**, si tocca **3D**, si inseriscono **arredi da una foto** e si ottiene un **render realistico**. Il primo appartamento 3D è **gratis**.
- Non è verificato: formati esportati, precisione del riconoscimento, prezzo dopo il primo appartamento, piattaforme. Prima di scrivere un confronto pubblico (CT-08) va rifatta la verifica sull'app vera.

## 2. Cosa abbiamo già (dal codice, 19/12/2026)

- **DWG**: lettura nel browser con libredwg in WebAssembly (`editor-src/07-io.js`). Il lettore (circa 11 MB) si scarica dalla CDN alla prima apertura, quindi oggi **serve la connessione**.
- **Da DWG a 3D**: riconoscimento CAD → BIM con muri dallo spessore vero, aperture dalle misure scritte, locali e revisione dei dubbi (`docs/progetto-cad-bim.md`). Il motore «pianta e prospetti → 3D» è in `075-auto3d.js` e `076-auto3d-ui.js`. Oggi sono **più passaggi**, non un tocco solo.
- **Telefono e tablet**: disposizione compatta, gesti a tocco, PWA e app iOS/Android (`053-mobile.js`, `app-mobile/`).
- **Render**: render AI dalla scena (fedele o creativo). Il render nel dispositivo a ray tracing e quello nel cloud sono nei punti H-01, H-13 e H-15 (PR #123).
- **Arredo da foto**: per la stanza intera c'è «Da foto al 3D» (`077-foto3d.js`); per il **singolo arredo** c'è il punto H-07 (Officina 3D), non ancora nell'editor.
- **Cose che CAD Touch, per quanto mostra, non dichiara:** tavole per la pratica, export DXF/IFC/GLB, computo, link al cliente con le versioni, codice aperto, uso anche sul computer.

## 3. Punti

| Punto | CAD Touch (dal reel) | Pianta Libera oggi | Obiettivo: meglio di CAD Touch | Fatto quando (soglia misurabile) | Lega con |
|---|---|---|---|---|---|
| **CT-01 DWG sul telefono, anche senza rete** | apre il DWG sul telefono | sì, ma il lettore si scarica alla prima apertura | lettore DWG **dentro l'app e nella cache della PWA**; «Apri con Pianta Libera» dal menu Condividi e da File (iOS) o dai file (Android); messaggio chiaro se una versione DWG non si legge, con l'alternativa DXF | in modalità aereo, su iPhone 13 mini, si aprono 20 DWG sintetici dalla R2000 alla 2018; un DWG di 2 MB in ≤ 5 s; 0 blocchi dell'app | P7-08 |
| **CT-02 «Tocca 3D»** | un tocco dal DWG al 3D | riconoscimento e 3D in più passaggi | **un pulsante «3D»** che lancia riconoscimento, muri, aperture, solai e tetto con valori tipici; i dubbi si rivedono **dopo**, segnati nel 3D, e non bloccano. Regola invariata: nel dubbio si segnala, non si corregge in silenzio | da file aperto a 3D in ≤ 2 tocchi e ≤ 10 s su iPhone 13 mini per un alloggio di 100 m² del banco sintetico; qualità del riconoscimento uguale a quella del flusso a passaggi (`npm run banco:cad`, nessun peggioramento) | progetto CAD → BIM |
| **CT-03 Arredo da una foto** | inserisce l'arredo da una foto | stanza da foto sì, singolo arredo no | foto dell'arredo vero (o immagine di un negozio) → **oggetto 3D con le misure reali** (date dall'utente o lette da un riferimento nella foto), messo nel locale senza collisioni. **In più:** proposta immediata dell'oggetto più simile del catalogo parametrico mentre il modello generato è in lavorazione | 10 foto di prova: ingombro entro ±3 cm dalla misura data; oggetto simile proposto in ≤ 2 s; oggetto generato nel progetto in ≤ 60 s | H-07, H-06, Officina 3D |
| **CT-04 Render realistico dal telefono** | render realistico | render AI a quota | dal telefono: anteprima in pochi secondi e render pieno nel dispositivo o, se il telefono è lento, nel cloud con lo stesso motore; render AI creativo come alternativa etichettata | su iPhone 13 mini, dalla scena di prova: anteprima ≤ 5 s, render finale ≤ 60 s (dispositivo o cloud), muri e aperture invariati rispetto al modello nel render fedele | H-01, H-13, H-15 |
| **CT-05 Gratis davvero** | primo appartamento gratis | editor gratis, render a quota (2 al giorno) | nessun limite sul **numero di progetti** nell'editor; i limiti restano solo sui servizi che costano (render AI, cloud). Prezzi e pacchetti: **decide Gian** | — (decisione di Gian, vedi P7-13) | P7-13 |
| **CT-06 Correggere col dito** | non verificato | gesti a tocco, pannello dal basso | modifica di muri e aperture dal 3D e dalla pianta con **lente**, aggancio e misura digitata, annulla con due dita; tutto usabile con una mano | 5 persone sistemano 3 dubbi del riconoscimento su un telefono in ≤ 3 min senza aiuto (prova registrata) | P7-12 |
| **CT-07 Dopo il render, il lavoro vero** | non dichiarato | tavole, DXF, IFC, GLB, computo, link al cliente | dallo stesso progetto aperto sul telefono: link al cliente, tavole, DXF e IFC, computo, plastico. È il punto in cui un'app «da telefono» si ferma e noi no | un DWG aperto sul telefono arriva a PDF della tavola, IFC rilette con web-ifc e link al cliente, tutto senza computer (prova registrata) | P7-01, P7-08 |
| **CT-08 Farsi vedere** | reel «DWG → 3D → render» con il telefono | nessun video | reel dello stesso flusso, più corto, che mostra anche ciò che segue (tavola, link al cliente). Confronto pubblico solo dopo aver provato CAD Touch davvero | video pubblicato solo con CT-01…CT-04 misurati; nessuna cifra non verificata | P7-14 (Gian) |

## 4. Ordine di lavoro proposto

1. **CT-02** «Tocca 3D»: è il cuore del reel e riusa codice che esiste già.
2. **CT-01** DWG senza rete: piccolo e utile subito.
3. **CT-04** render dal telefono, insieme ai punti H-01, H-13 e H-15.
4. **CT-03** arredo da foto, quando H-07 (Officina 3D) è pronto.
5. **CT-06**, **CT-07**: prova sul telefono del flusso intero.
6. **CT-05**, **CT-08** quando Gian decide prezzi e lancio.

## 5. Divisione del lavoro con ChatGPT/Codex (proposta)

- **Claude**: CT-02, CT-04, CT-06, CT-07.
- **Codex**: CT-01 (insieme al suo PL-08 sui formati), CT-03 per la parte Officina 3D, revisione incrociata delle PR di Claude.
- **Gian**: CT-05, CT-08, prova dell'app CAD Touch vera sul suo telefono (per completare il capitolo 1).

## 6. Regole

Valgono quelle di `docs/obiettivo-plan7.md`, cap. 6: nessuna cifra pubblicitaria senza misura, solo dati sintetici nei test, PR piccole con i test eseguiti davvero e la revisione incrociata.
