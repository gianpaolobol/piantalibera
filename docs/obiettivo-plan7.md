# [Claude] Obiettivo: fare molto meglio di Plan7Architect (2026-12-14)

> Richiesta di Gian del 14/12/2026: «Noi dobbiamo cercare di colmare tutte le nostre lacune. Dove è più forte di noi dobbiamo diventare ancora meglio di lui, e quindi fissalo come punti, collabora con ChatGPT, mettilo nella repo».
> Questo documento fissa i punti **P7-01…P7-14**. Ogni punto si aggancia ai filoni PL già in uso (`docs/pl-05-layout-core.md` di Codex, PR #112; `docs/piano-sviluppo.md`, PR #116) e ha una soglia misurabile: un punto è «fatto» solo quando la soglia è misurata e scritta nella PR.
> Coordinamento con ChatGPT/Codex: issue Linear nel progetto «Ecosistema — Coordinamento Claude ↔ ChatGPT» (vedi in fondo).

## 1. Chi è Plan7Architect (verificato il 14/12/2026)

- Software CAD 3D per case, ristrutturazioni e giardini di Immocado UG (Bochum). Solo **Windows**: sul Mac gira con Parallels o UTM; non esistono una versione web né app per telefono.
- **Prezzo una tantum, senza abbonamento**: Basic 79,99 $, Expert 89,99 $, Pro 6 a 99,99 $ (prezzo pieno 259,99 $, «Black Friday –60 %»). Uso su 3 PC, aggiornamenti per 1 anno, rimborso entro 14 giorni, nessuna prova gratuita.
- Dichiara oltre 85.000 utenti; Trusted Shops 4,83/5 su 249 recensioni, raccolte in gran parte tramite l'azienda. Non c'è una prova indipendente seria. Pubblicità attiva in Italia (campagna Facebook con video «10 secondi»).
- Pro 6: piante, sezioni e prospetti per il permesso di costruire, con quote, retini, etichette, legenda e cartiglio; quotatura automatica esterna e interna; superficie abitabile; tetti automatici; scale; muri a strati con un materiale per strato; strutture in legno (pilastri, travi, travetti); impianti elettrici, di riscaldamento e idraulici; oltre 30.000 oggetti più quelli di SketchUp; import ed export DWG, DXF, OBJ, 3DS, STL, PDF e SketchUp; sole, sorvoli video, VR, integrazione con Twinmotion; export verso render e video AI esterni. Non ha un computo integrato: la stima dei costi è affidata a ChatGPT o Claude partendo dal DXF.

Fonti: [pagina italiana](https://plan7architect.com/it/), [Plan7 come alternativa a magicplan](https://plan7architect.com/?p=65750), [prova su e-architect](https://www.e-architect.com/articles/plan7architect-pro-put-to-the-test-by-architects), [Trusted Shops](https://www.trustedshops.eu/buyerrating/info_XF66A500374419A2A8152CB9262FF98DB.html), [Trustpilot](https://ca.trustpilot.com/review/plan7architect.com).

## 2. Cosa abbiamo già (dal codice, 14/12/2026)

Prima di confrontare ho verificato il codice: varie cose che sembrano mancare ci sono già.
- **Tavole tecniche** (`050-tavole.js`): una pianta per piano con catene di quote esterne automatiche, nord e linea di sezione; i quattro prospetti; **una** sezione A-A con le parti tagliate campite; cartiglio con i dati dello studio; fogli A4–A1 in scala 1:50/1:100/1:200; PDF, SVG e DXF.
- Superfici netta e lorda, perimetro, volume e **R.A.I.** con avviso sotto 1/8 (D.M. 5/7/1975); computo delle quantità; IFC4 verificato con web-ifc.
- Tetti a due falde, a padiglione, a una falda, piani e a falde personalizzate; scale dritte e a U con ringhiere; sole da luogo, data e ora; video (giro e volo tra le camere); visore 360°; STL e 3MF per la stampa in scala.
- Import DWG/DXF/PDF/immagini e di modelli DAE/OBJ/glTF/FBX/3DS/STL (SketchUp passando dal DAE); export GLB/OBJ/DXF/IFC/PNG.
- **Cose che Plan7 non ha:** browser, telefono e tablet; render AI integrato dalla scena; riconoscimento DWG → BIM con revisione dei dubbi; foto → 3D; catasto → 3D (#113); computo dai prezzari regionali (#114); area clienti con versioni e approvazione; prova gratuita; codice aperto (AGPL-3.0).

## 3. Dove Plan7 è più forte, e come lo superiamo

| Punto | Plan7 oggi | Pianta Libera oggi | Obiettivo: meglio di Plan7 | Fatto quando (soglia misurabile) | Filone |
|---|---|---|---|---|---|
| **P7-01 Tavole per la pratica** | sezioni e prospetti personalizzabili, retini, etichette, legenda, cartiglio | 1 sola sezione, campitura unica, niente legenda né annotazioni sul foglio | sezioni quante se ne vogliono (anche spezzate); retino per materiale e per strato; legenda automatica; testi, frecce e quote libere sul foglio; impaginazione con più viste per foglio. **In più, cose che Plan7 non ha:** tavola **comparativa automatica gialli e rossi** fra due versioni del modello (stato di fatto → progetto), tabella delle superfici e dei R.A.I. sul foglio, tavole che si aggiornano da sole quando cambia il modello | una villetta di 2 piani esce con pianta, 2 sezioni, 4 prospetti e comparativa in ≤ 15 min da modello finito; errore di scala ≤ 0,5 mm su un A3 stampato; nelle prove il 100 % degli elementi demoliti e costruiti è colorato; PDF che si apre in Acrobat e in un visualizzatore PDF/A | PL-04 |
| **P7-02 Quote e superfici** | quote esterne e interne automatiche, superficie abitabile | catene esterne automatiche; superfici netta/lorda e R.A.I. nell'Elenco | quote interne per locale e quote altimetriche automatiche; superfici secondo le **definizioni del Regolamento edilizio tipo** (intesa del 20/10/2016) e di quelle regionali scelte (utile, accessoria, lorda, complessiva); avvisi su altezze e superfici minime (D.M. 5/7/1975), con il riferimento normativo scritto, «verifica indicativa» | sul banco sintetico il 100 % dei locali ha le quote interne senza sovrapposizioni; su 5 progetti di prova le superfici combaciano con il calcolo a mano entro ±0,5 %; ogni avviso cita la norma | PL-01 · PL-04 |
| **P7-03 Muri e solai a strati** | muro a strati con materiale per strato | muro con un solo spessore; solaio con tipo di struttura | stratigrafie di muri, solai e coperture (materiale, spessore, retino), da una libreria modificabile. **In più:** gli strati alimentano il **computo** (PL-12) e una **trasmittanza U indicativa** (collegamento con APE Italia) | 10 stratigrafie tipo in libreria; il 3D, le tavole (retino per strato), l'IFC (`IfcMaterialLayerSet`) e il computo leggono gli stessi strati; U calcolata uguale al calcolo a mano entro ±1 % su 5 casi | PL-03 · PL-12 |
| **P7-04 Tetti e scale** | tetti automatici, generatore di scale | 5 tipi di tetto, scale dritte e a U | abbaini, lucernari, tetti a più quote; scale a L, a chiocciola ed elicoidali. **In più:** scala **progettata dai vincoli** (dislivello e spazio disponibile → numero di gradini, 2a + p, larghezza) con verifica indicativa; tetto dal perimetro scegliendo la pendenza in % | su 20 casi di prova la scala proposta rispetta 2a + p = 62–64 cm e l'altezza libera ≥ 2,00 m; abbaino e lucernario visibili nel 3D, nelle tavole, nell'IFC e nel computo | PL-03 |
| **P7-05 Strutture** | pilastri, travi, travetti, tetti e pareti in legno | solo la struttura del solaio come proprietà | pilastri e travi come oggetti (c.a., acciaio, legno) visibili in pianta, nelle sezioni e nell'IFC (`IfcColumn`, `IfcBeam`). **In più:** orditura del tetto in legno generata dalle falde (interasse, sezioni) con i m³ nel computo | orditura di un tetto a padiglione generata in < 1 s, travetti a interasse esatto ±1 cm; IFC rilette con web-ifc | PL-03 |
| **P7-06 Impianti** | elettrico, riscaldamento, idraulico | solo le luci (lumen, temperatura di colore) | simboli CEI in pianta (prese, punti luce, comandi, quadri), radiatori, sanitari e scarichi. **In più:** dotazioni minime per locale secondo il livello scelto della **CEI 64-8** proposte in automatico, con le quantità nel computo e un riepilogo utile alla dichiarazione del D.M. 37/2008 | su un alloggio di prova le dotazioni proposte combaciano con la tabella della norma (verificata da Gian); i simboli escono nelle tavole e nel DXF su layer separati | nuovo **PL-15** |
| **P7-07 Catalogo di oggetti** | oltre 30.000 oggetti più SketchUp | ~70 oggetti propri più Poly Haven online | non inseguire il numero ma la qualità: **oggetti parametrici** (cucine componibili, armadi, bagni, serramenti) che si adattano alle misure del vano; ricerca per testo; oggetti di produttori con licenza verificata. **In più:** «oggetto da foto o da testo» con l'AI (riuso del generatore di stampa3dbologna.com, da verificare) | ≥ 1.500 oggetti con licenza verificata (CC0/CC-BY o del produttore), tutti con anteprima; cucina e armadio parametrici; ricerca che trova l'oggetto giusto nei primi 5 risultati in ≥ 90 % di 50 ricerche di prova | nuovo **PL-16** |
| **P7-08 Formati** | export DWG/DXF/PDF, import SketchUp | export DXF (non DWG), SketchUp solo via DAE | export **DWG** con un motore dalla licenza verificata (la scelta e l'eventuale spesa, per esempio ODA, sono di Gian); import IFC; prova di andata e ritorno con AutoCAD/Archicad. **In più:** IFC4 già completo e collaudato, che Plan7 non dichiara | DWG esportato che si apre in AutoCAD e in un visualizzatore DWG gratuito senza errori su 10 progetti; andata e ritorno DXF e IFC senza perdita di unità, coordinate e layer (test automatici) | PL-08 |
| **P7-09 Sole, video e VR** | percorso del sole, sorvoli, VR, Twinmotion | sole, video, 360°, GLB per D5 | **VR nel browser con WebXR** (visore senza installare nulla); **studio delle ombre** (ore di sole per locale in un giorno scelto); video AI dai render. Twinmotion resta raggiungibile col GLB | visita in WebXR a ≥ 72 fps su un visore Quest con il progetto di prova; ore di sole per locale entro ±15 min rispetto al calcolo astronomico in 3 località | PL-06 · PL-07 |
| **P7-10 Stampa e plastico** | stampa in scala, STL | fogli in scala, STL/3MF con basamento | controllo di scala in stampa (righello di prova sul foglio). **In più:** plastico in un clic con preventivo e ordine a Stampa 3D Bologna (servizio di Gian: dati, prezzi e condizioni li decide lui) | il righello di prova misura 10,0 cm ±0,5 mm su A4/A3 stampati da 3 browser | PL-04 |
| **P7-11 Stabilità con i progetti grandi** | le recensioni lodano la stabilità sui progetti complessi | non misurata su progetti grandi | prestazioni misurate e garantite, salvataggio automatico con ripristino | progetto di prova di 3 piani, 300 muri e 500 oggetti: apertura < 3 s, ≥ 30 fps su un portatile medio, ≥ 20 fps su iPhone 13 mini; 0 perdite di dati in 100 chiusure forzate | PL-10 · PL-11 |
| **P7-12 Imparare in fretta** | «1–2 ore» per partire, video «Primi passi» di 50 min | nessun percorso guidato misurato | **prima pianta con 3D e render in 15 minuti**: tour interattivo nell'editor, progetto di esempio, video di 2–3 minuti per funzione | 5 persone mai viste prima arrivano a una pianta con render in ≤ 15 min senza aiuto (prova registrata, risultati nella PR) | PL-11 |
| **P7-13 Prezzo e fiducia** | una tantum ~100 $, rimborso 14 giorni, niente prova | gratis con quote; pagamento non ancora progettato | **decide Gian.** Opzioni da valutare: (a) licenza a vita per l'uso nel computer + abbonamento solo per i servizi cloud (render AI, riconoscimento, area clienti); (b) abbonamento unico mensile/annuale; (c) crediti. In ogni caso prova gratuita reale, che Plan7 non ha, e rimborso almeno uguale al suo | — (decisione di Gian; servono P.IVA e conto Stripe) | business |
| **P7-14 Farsi conoscere** | pagine «alternativa a …» con prezzi, recensioni raccolte, pubblicità video in Italia | pagina di download, nessuna campagna | pagine «alternativa a Plan7 / magicplan / Homestyler» con confronti onesti e verificabili; video brevi che mostrano ciò che loro non possono (DWG → 3D, render AI, link al cliente dal telefono); recensioni raccolte solo da utenti veri | pagine pubblicate solo dopo che i punti dichiarati sono misurati; mai cifre non verificate | marketing (Gian) |

## 4. Ordine di lavoro proposto

1. **P7-01** tavole: più sezioni, legenda, annotazioni, comparativa gialli e rossi. È ciò per cui un professionista paga, e la comparativa automatica non ce l'ha nessuno dei due.
2. **P7-03** strati: alimentano retini, computo e trasmittanza.
3. **P7-02** quote interne e superfici secondo il Regolamento edilizio tipo.
4. **P7-11** e **P7-12**: misure di stabilità e percorso guidato, prima di farci conoscere.
5. **P7-07** catalogo parametrico.
6. **P7-04**, **P7-05** tetti, scale e strutture.
7. **P7-08** DWG e IFC in andata e ritorno.
8. **P7-06** impianti, **P7-09** VR e ombre, **P7-10** plastico.
9. **P7-13**, **P7-14** quando Gian decide prezzo e lancio.

## 5. Divisione del lavoro con ChatGPT/Codex (proposta)

- **Claude** (modellatore e tavole, come da `CLAUDE.md`): P7-01, P7-02, P7-03, P7-04, P7-05, P7-07, P7-12.
- **Codex**: P7-08 (continua il suo PL-08: test di andata e ritorno DXF/IFC e ricerca di un motore DWG con licenza compatibile con AGPL), P7-11 (suite di prestazioni e prove fisiche del suo PL-11), P7-06 (nuovo PL-15, partendo dalla ricerca sulle norme CEI), revisione incrociata (RV) delle PR di Claude.
- **Claude rivede le PR di Codex** e viceversa, come da `LINEE_GUIDA.md` (cap. 3, regola 4).
- **Gian**: P7-13, P7-14, scelte di spesa (motore DWG, eventuali librerie di oggetti), verifica delle tabelle normative (CEI 64-8, definizioni regionali).

## 6. Regole

- Nessuna cifra pubblicitaria senza misura: «meglio di Plan7» si scrive solo dove la soglia del punto è misurata.
- Le verifiche normative sono sempre «indicative», citano la norma e la versione e non sostituiscono il professionista.
- Solo dati sintetici nei test; tavole e progetti veri restano fuori dal repository.
- Ogni punto in PR piccole, con i test eseguiti davvero, `STATO.md` aggiornato e la revisione incrociata.
