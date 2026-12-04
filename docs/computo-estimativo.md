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

## Non verificato e limiti
- **Nessun prezzario vero provato**: la sandbox non scarica i file della Regione (GIA-32). Va provato l'XLSX 2026 dell'Emilia-Romagna: colonne e struttura gerarchica possono richiedere ritocchi a `detectColumns`/`tableToVoci`.
- Il file `.xpwe` non è stato aperto in PriMus: struttura scritta secondo il formato XMLPwe noto, da provare.
- Il vecchio `.xls` non si legge (si salva come `.xlsx`).
- La proposta della voce non distingue ancora il portoncino d'ingresso dalle porte interne.
- Da fare: pagina del computo estimativo nelle tavole PDF, Word, assistente con modello linguistico per le descrizioni libere (le quantità restano calcolate dal programma), più prezzari regionali già pronti.
