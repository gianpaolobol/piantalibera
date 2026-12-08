# [Claude] Fascicolo dell'immobile — v0 (2026-12-08)

È la base dell'ecosistema (documento Linear «Ecosistema Pianta Libera — professionisti, servizi e app collegate», priorità 1): un archivio che resta con l'immobile e che professionisti diversi arricchiscono nel tempo.

## Cosa c'è nella v0
- **Dati:** `P.fascicolo` nel progetto (`shared/fascicolo.js`). Identità: indirizzo, comune, interno, piano, foglio, particella, sub. Storico: voci con data, tipo, professione, autore, titolo, testo.
  - Tipi: pratica, catasto, APE, impianti, perizia, manutenzione, lavori, annuncio, nota.
  - Massimo 500 voci; testi limitati; ripulito in `sanitizeProject`.
- **Voci automatiche:** scheda catastale importata in modalità agenzia; pacchetto per l'annuncio preparato. Non si ripetono nello stesso giorno.
- **Pannello:** scheda Esporta → «Fascicolo dell'immobile». Si compilano i dati e si aggiungono o tolgono voci.
  - Esportazioni: testo leggibile (`.txt`) e file per un collega (`.json`).
  - «Importa da un collega» unisce le voci nuove senza doppioni e completa i dati mancanti.
- **Privacy:** il fascicolo non entra nel link per il cliente (`sharePayload`). Lo scambio tra professionisti passa per il file finché non ci saranno inviti per ruolo.

## Prossimi passi
1. PDF A4 del fascicolo con la base comune `shared/documento-a4.js`, dopo l'unione di #114.
2. Allegati: planimetrie, APE, dichiarazioni di conformità, foto.
3. Archivio condiviso sul Worker, con inviti per ruolo e registro degli accessi; informativa privacy dedicata, da far verificare a un legale.
4. Voci automatiche anche da computo, render, condivisione, e dalle app collegate (APE Italia, Stampa 3D Bologna).

Prove: `tests/fascicolo.test.mjs`; e2e in `tests/e2e/catasto.spec.mjs` («fascicolo dell'immobile»).
