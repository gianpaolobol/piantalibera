# [Codex] Pianta Libera — benchmark Synaps e PL-05 (2026-11-29)

## Verifiche e perimetro
Fonti ufficiali consultate 2026-11-29: https://docs.synaps.app/llms.txt e https://synaps.app/solutions/floor-plan-generation/. Il concorrente documenta varianti distributive modificabili (3–12), brief e vincoli, tracciamento scansioni, livelli, sezioni/prospetti collegati, site/footprint, strumenti di disegno, gruppi/blocchi/layer, carte in scala, editing immagini, collaborazione e IFC/DWG. Non è una certificazione strutturale. Nessun codice proprietario copiato.

Audit parziale: README, docs/editor.md, scripts/build-editor.mjs, package.json, tests/geometria.test.mjs, STATO.md. Il registro centrale (mappa e diario) risponde 404, quindi il controllo riuso resta aperto; ricerca nel repository per floor plan generation senza risultati. Clone locale impedito da DNS; CI indicata bloccata da STATO.md. Le funzionalità documentate non sono prova di collaudo corrente. Nessuna modifica a main o deploy.

## Backlog incrementale (non sostituisce le roadmap precedenti)

| Lotto | Base documentata | Incremento e criterio di accettazione |
| --- | --- | --- |
| PL-01 | muri, raccordi, snap, quote | verificare intersezioni, tolleranze, polilinee, gruppi, blocchi e layer; regressioni geometriche |
| PL-02 | DWG/DXF, PDF/immagini, auto3d e foto3d | tracciamento raster con scala, confidenza per elemento, revisione manuale; banco scansioni sintetiche e reali autorizzate |
| PL-03 | piani, muri, aperture, solai, tetti | stratigrafie semantiche e identità persistenti; schema interoperabile e migrazione senza perdita |
| PL-04 | tavole tecniche, tagli e 3D | sezioni orientabili, prospetti collegati, spaccato assonometrico e crop; prova aggiornamento modello → elaborato |
| PL-05 | nuovo nucleo rettangolare isolato, non UI | adattatore editor, anteprima e undo, partizioni reali, porte e percorsi, vincoli di luce/accessibilità, poligoni e multipiano, varianti e prompt strutturato; validazione indipendente |
| PL-06 | sole geografico | sito, orientamento, dati GIS con provenienza, involucro e vincoli verificabili; regole normative esterne e versionate |
| PL-07 | camere, sole, render, maschera | confronto, segmentazione e modifica materiali/oggetti, sfondo, upscaling; distinguere render da geometria tecnica |
| PL-08 | DXF/PDF/IFC4 e import DWG | test round-trip unità/coordinate/semantica, export DWG solo con motore e licenza verificati |
| PL-09 | API render e condivisione | contratti versionati e riuso verificato con Catasto Italia, MPE, APE Italia, Builda, Forgia/Free Router/Skills |
| PL-10 | IndexedDB, cliente read-only, pacchetto locale | offline reale, sincronizzazione conflitti e permessi, ruoli e commenti; prove senza rete |
| PL-11 | unit, PHP, Playwright | suite completa, revisione indipendente, prove fisiche Win/macOS/iOS/Android/web; build distribuzione solo alla fine |

Tecnologie: preservare JS/Three.js, geometria pura e web-ifc attuali; valutare OpenCascade/IfcOpenShell per robustezza e round-trip, OpenCV/ONNX per tracing, OR-Tools per ricerca vincolata se il nucleo JS non basta, Blender/ezdxf per pipeline opzionali. Prima di adottare verificare versione, licenza, footprint, sicurezza e offline; nessuna nuova dipendenza in questo lotto.

## Contratto sperimentale PL-05
`shared/plan-layout.js` espone `generateLayoutCandidates(brief)`. Input in metri e m²: width, depth; rooms (id, minArea, minWidth?, minDepth?); requiredAdjacency/preferredAdjacency (coppie di ID), minSharedEdge (default 0.8 m), limit (1–12). Fino a 12 locali; massimo 192 partizioni candidate prima della deduplica. Output: status, reason, assumptions, candidates (rettangoli x/y/width/depth, punteggio preferenze). Ricerca deterministica per tagli ricorsivi e permutazioni limitate. La contiguità è un tratto di bordo condiviso, non una porta. Tolleranza assoluta 1e-7 nelle verifiche geometriche; 1e-6 m² nei test di conservazione area. Il modello occupa l'intero involucro con separazioni a spessore nullo: le aree non sono nette BIM. Nessuna attestazione normativa o strutturale, nessuna circolazione automatica, nessuna conversione in progetto. "no-candidate" non dimostra impossibilità generale. Valutare robustezza con brief estremi e confronto con solutore vincolato.

Test: 155 asserzioni eseguite nella stessa isolate JS V8 sulle funzioni sorgente (determinismo, limiti, conservazione area, contenimento, assenza sovrapposizione, contiguità, ranking, deduplica, input non valido). Il file node:test riusa la stessa funzione di verifica; Node/CI, lint, integrazione editor e revisore indipendente NON eseguiti. Nessuna build di distribuzione.

## Prossimo passo
1. Ripristinare controllo riuso e verificare PR concorrenti.
2. Testare nucleo con Node e benchmark geometrico; aggiungere casi avversi.
3. Ispezionare schema editor e costruire adattatore esplicito: anteprima non distruttiva, commit undo, nessuna sovrascrittura silenziosa; spessori reali e superfici nette ricalcolate.
4. Collegare UI al generatore dopo validazione e integrare controlli prima dell'uso professionale.
