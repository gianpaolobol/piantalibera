# Computo metrico estimativo

> [Claude] 04/12/2026. Linear GIA-73. Pannello `editor-src/079-cme.js` (scheda Elenco, dopo «Computo delle quantità»), motori `shared/prezzario.js` e `shared/cme.js`, prove `tests/cme.test.mjs` e `tests/e2e/cme.spec.mjs`.

## Cosa fa
1. **Prezzario**: si carica il file ufficiale della Regione (XLSX come Emilia-Romagna e Lombardia, ODS e XML come il Veneto, CSV, elenco prezzi PriMus `.xpwe`). Si legge nel dispositivo e resta salvato nel browser (IndexedDB `pianta-libera-prezzari`) per i progetti successivi. I prezzari gerarchici (titolo senza prezzo → voci con codice che lo continua) danno la descrizione completa. C'è anche un prezzario **dimostrativo** con codici e prezzi **inventati**, dichiarato come tale.
2. **Assistente**: «descrivi il lavoro o scrivi il codice». Ricerca a parole (BM25 con sinonimi e plurali italiani) o per inizio del codice; una quantità scritta («6 mq», «12 ml», «3 porte») diventa la prima riga di misura.
3. **Collega il modello**: per ogni quantità del computo delle quantità propone la voce del prezzario (tre alternative, unità compatibili). Le finestre contate a numero si collegano alle voci a m² con il coefficiente della superficie del vano. Arredi e volumi doppi non vengono proposti.
4. **Righe di misura** come in PriMus (parti uguali × lunghezza × larghezza × altezza/peso) e **righe collegate** al modello con coefficiente. Se il modello cambia, le quantità collegate si aggiornano da sole; una quantità sparita dal modello viene segnalata.
5. **Quadro economico**: importi per capitolo, totale lavori, **manodopera** (art. 41 c. 14 D.Lgs. 36/2023), oneri della sicurezza in %, ribasso d'asta applicato solo a lavori meno manodopera.
6. **Nuovo prezzo con analisi** (NP.nn): materiali, manodopera, noli, trasporti + spese generali (predefinito 15 %) + utile (10 %) sul totale, come nell'All. I.14.
7. **Aggiornamento d'edizione**: con un altro prezzario aperto, «Aggiorna i prezzi» riallinea per codice e dice cosa è cambiato e cosa non c'è più. I nuovi prezzi restano.
8. **Export**: Excel (.xlsx), PriMus (.xpwe, con elenco prezzi, voci e righe di misura; le righe collegate diventano righe con la quantità scritta), CSV.

Il computo resta nel progetto, **non va nel link per il cliente** (come i prezzi del computo delle quantità) e viene ripulito quando si apre un progetto da fuori (`cmeClean`).

## Confronto con Computy.ai (04/12/2026)
| | Computy.ai | Pianta Libera |
|---|---|---|
| Voci dai prezzari ufficiali | sì, 20 regioni già caricate | sì, dal file ufficiale caricato dall'utente |
| Misure | scritte dall'utente | **dal modello, collegate e aggiornate**, più righe di misura |
| Proposta della voce | assistente a messaggi | ricerca e proposta per ogni quantità del modello, senza consumo di messaggi |
| Manodopera, analisi prezzi, aggiornamento prezzario | sì | sì |
| Export | PDF, Excel, Word, PriMus | Excel, PriMus, CSV (PDF nelle tavole: da fare) |
| Dati | server nell'UE | nel dispositivo |
| Costo | da €14,90 a computo, abbonamenti €29–159/mese | incluso |

## Verificato
- `tests/cme.test.mjs` (12): numeri e unità, CSV gerarchico, XLSX e ODS sintetici, XML generico, ricerca, proposte per 13 righe del modello, quadro calcolato a mano (lavori, manodopera, sicurezza, ribasso), analisi prezzi, aggiornamento d'edizione, export riletti, pulizia.
- `tests/e2e/cme.spec.mjs` (2): progetto d'esempio collegato al prezzario dimostrativo, totale che cresce alzando i muri, sicurezza, nuovo prezzo, export Excel e PriMus, esclusione dal link; prezzario CSV caricato, salvato e ritrovato dopo il ricaricamento.

## Prova sul prezzario vero dell'Emilia-Romagna 2026 (04/12/2026)
File ufficiale `Prezzario_RER_2026.xlsx` (3 MB), fornito da Gian, **tenuto fuori dal repository**. Banco: `node scripts/banco-prezzario.mjs <file>`.
- **23.857 voci** lette in 0,5 s (nel browser: 2 s compreso il salvataggio), indice di ricerca in 1 s, **22.705 voci con manodopera**. Ricerche nell'editor in 55–100 ms, proposte per tutto il modello d'esempio in 0,13 s, prezzario ritrovato dopo la riapertura della pagina.
- Struttura gestita: indice di 1.250 righe prima dell'intestazione, intestazione ripetuta a ogni capitolo, titoli senza prezzo su più livelli (`A05.013` → `A05.013.005` → `A05.013.005.a`) e righe di testo che continuano il titolo, «Parte A … Parte H», avvertenze e titoli di capitolo non attaccati alle voci.
- **Manodopera**: il file ha due colonne, «MDO» (incidenza sul prezzo, che comprende spese generali e utile) e «MDO SENZA 27,60%» (solo il costo del lavoratore: MDO ÷ 1,276, cioè 1,16 × 1,10). Si usa la seconda: il costo della manodopera da indicare a parte (art. 41 c. 13–14) è il costo del lavoro, senza spese generali e utile. Conferma interna al file: le voci di sola manodopera (es. F01.103.005, sorveglianza con operatore) hanno «MDO SENZA» = 78,37 % = 100 ÷ 1,276.
- **Tariffe orarie della manodopera** (capitolo M01): sono costi senza spese generali e utile e hanno le colonne MDO vuote; si contano come manodopera al 100 %.
- **Ribasso** (decisione del 04/12/2026): per l'art. 41 c. 14 manodopera e sicurezza sono «scorporate» e indicate a parte, ma la giurisprudenza prevalente (Consiglio di Stato, ANAC) applica il ribasso all'importo dei lavori **comprensivo** della manodopera, che l'impresa può giustificare; altre sentenze leggono il divieto alla lettera. Il quadro offre le due basi: «tutti i lavori, manodopera indicata a parte» (predefinita) e «lavori meno manodopera». La sicurezza non è mai ribassabile.
- Proposte per le quantità tipiche del modello: 16 su 17 sensate (murature e tramezzi con lo spessore giusto, intonaco, tinteggiatura per interni, rivestimenti, gres, parquet, battiscopa, controsoffitto, porte interne in legno, serramenti, avvolgibili, tegole e coppi). Per le ringhiere il prezzario dà il ferro a peso (€/kg): senza il peso al metro non c'è una voce a metro adatta, quindi la scelta resta manuale.
- Correzioni nate dalla prova: intestazione cercata in tutto il file, colonna della manodopera al netto, titoli che si continuano, «Parte» di ogni voce, esclusione di demolizioni, sovrapprezzi, prove, noli, parapetti di cantiere e porte tagliafuoco dalle proposte, preferenza per lo spessore scritto, per le voci per interni e per le opere edili generali rispetto a impianti, sanità e opere forestali; sinonimi sui plurali («idropitture»), «60x60» letto come «60 x 60», arrotondamento al centesimo come sulla carta.

## Non verificato e limiti
- Altri prezzari regionali (Veneto ODS/XML, Lombardia): letti solo nelle prove sintetiche.
- Il file `.xpwe` non è stato aperto in PriMus: struttura scritta secondo il formato XMLPwe noto, da provare.
- Il vecchio `.xls` non si legge (si salva come `.xlsx`).
- La proposta della voce non distingue ancora il portoncino d'ingresso dalle porte interne; le ringhiere a peso restano manuali.
- Da fare: pagina del computo estimativo nelle tavole PDF, Word, assistente con modello linguistico per le descrizioni libere (le quantità restano calcolate dal programma), più prezzari regionali già pronti.

## Documento A4 (stampa e PDF) — base per tutti i capitolati [Claude, 2026-12-04]

- `shared/documento-a4.js` è la base comune per i documenti economici: A4 verticale e margini 17/14/18/16 mm. Ha una testata con tipo di documento, titolo dell'intervento e dati, e il piè di pagina «Pagina X di Y». Caratteri Archivo (testo) e Source Serif 4 (titoli), cifre all'italiana con il punto delle migliaia e il simbolo €. Per un capitolato nuovo basta chiamare `documentoA4({tipo, titolo, dati, corpo, piede})`.
- `shared/cme-stampa.js` ha due funzioni. `computoDocumento` contiene:
  - il computo per capitoli con le righe di misura e quelle «dal modello»;
  - il riepilogo per capitoli con l'incidenza;
  - il quadro economico, con manodopera a parte (art. 41 c. 14) e oneri della sicurezza;
  - l'elenco dei prezzi unitari e le firme.
  `computoXLSX` è l'Excel impaginato: formato €, intestazione ripetuta, A4 adattato in larghezza, piè con pagine.
- Il titolo dell'intervento è il nome del progetto di Pianta Libera. Committente, luogo e progettista si scrivono in «Intestazione del documento» (salvati in `cme.doc`).
- Pulsanti: «Stampa o salva PDF (A4)» (stampa di sistema da un riquadro nascosto, dopo il caricamento dei caratteri), «Excel», «Documento HTML».

## Limiti risolti (PL-12) [Claude, 2026-12-08]

- **Finiture esterne.** La faccia di un muro che non guarda nessun locale (prova in tre punti, a 25 cm dal muro) diventa «Finitura esterna …», capitolo «Finiture esterne». Ha voci proprie: intonaco per esterni e tinteggiatura per facciate. Senza locali disegnati la faccia resta interna. Villetta di prova: 106,48 m² esterni separati dai 202,90 m² interni.
- **Ringhiere a peso.** Proposte anche le voci in kg, con un coefficiente di 25 kg/m (ferro semplice) che resta modificabile nel collegamento. Sul prezzario ER: A23.007.005.c a 6,56 €/kg, cioè circa 164 €/m.
- **Proposte più giuste.** Vengono dopo, salvo richiesta esplicita: klinker, facciate ventilate e cappotti, mani di fondo, lastre e formati con un lato da 80 cm in su. Prove sul prezzario ER 2026:
  - bagno: A16.001.008.a, 20×50, 67,74 €/m², al posto del klinker;
  - intonaco esterno: A08.001.010.c, 22,10 €/m²;
  - tinteggiatura esterna: A20.019.015.a, silossanica, 21,16 €/m².
- Resta da fare: prova dell'`.xpwe` aperto in PriMus (serve un file di confronto).
