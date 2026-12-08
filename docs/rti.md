# [Claude] Relazione tecnica integrata (RTI) — bozza da Pianta Libera (2026-12-08)

**Cosa fa.** Prepara la bozza della RTI per la compravendita dai dati del fascicolo dell'immobile, sullo **schema condiviso dal Consiglio Notarile di Bologna** con:
- Ordine degli Architetti;
- Ordine degli Ingegneri;
- Collegio dei Geometri e G.L. di Bologna.

Il protocollo d'intesa è del 12/7/2017. Lo schema è pubblicato da [Collegio Geometri Bologna](https://www.collegiogeometri.bo.it/public/modulistica-documenti/relazione-tecnica-integrata/relazione_tecnica_integrata.pdf) e da [Ordine Architetti Bologna](http://www.archibo.it/news/relazione-tecnica-integrata-di-supporto-alle-compravendite).

**Chi firma.** La relazione è del tecnico: il software prepara la bozza, segnala e non assevera. Ogni documento porta in testa l'avviso «BOZZA».

## Struttura (come lo schema)
- **A. Attestazione di conformità catastale.** Contiene:
  - tecnico e committente;
  - immobile;
  - identificazione catastale (categoria, classe, consistenza);
  - sopralluogo e planimetria in atti;
  - DICHIARO (art. 29 c. 1-bis L. 52/85, D.L. 78/2010);
  - note sulla non conformità;
  - luogo, data, firma.
- **B. Relazione urbanistica edilizia.**
  - **I. Titoli dichiarati dal proprietario.** Divisi in anteriori al 1/9/1967, successivi, condoni (L. 47/1985, 724/1994, 326/2003), sanatoria e altre sanatorie.
  - **II. Accesso agli atti** (enti).
  - **A. Titoli edilizi individuati.** Vengono dai documenti del fascicolo e dalla RTI precedente letta.
  - **B. Agibilità/abitabilità.**
  - **C. Note e osservazioni.** Le compila il software:
    - confronto con il rilievo e tolleranza applicata;
    - APE e scadenza;
    - DiCo e DiRi per impianto;
    - avvisi.
  - **D. Corrispondenza** agli elaborati.
  - **Nota sulle verifiche non eseguite.** Il tecnico spunta quelle eseguite.

## Confronto stato legittimo / rilievo (`shared/rti.js`)
**Fonti dei due stati.**
- Stato legittimo: un piano del progetto con gli elaborati del titolo (importati da DXF, DWG o PDF), oppure un progetto `.json`.
- Rilievo: il piano corrente.

**Allineamento** (revisione RV-01, 8/12/2026).
- Con **punti omologhi** (almeno 2 coppie stato legittimo → rilievo): rototraslazione ai minimi quadrati, con lo scarto di ogni punto.
- **Dato a mano** o ripreso da un altro piano della stessa tavola: rotazione in gradi qualsiasi (anche 45°, seno e coseno non arrotondati) e spostamento.
- **Automatico:** se i disegni coincidono si confrontano così; altrimenti centri del riquadro dei muri e rotazioni a 0/90/180/270°. Se due soluzioni si equivalgono (piante simmetriche) l'allineamento è **ambiguo** e l'esito resta indeterminato.

**Cosa trova.**
- Locali, con l'area esatta di sovrapposizione dei poligoni (anche concavi): superficie diversa, accorpati o divisi, nuovi o assenti.
- Muri per copertura lungo l'asse: tolti, nuovi, accorciati o allungati (anche di pochi centimetri), spessore diverso. Una parete divisa in più tratti, o con gli estremi disegnati al filo invece che all'asse, non è una differenza.
- Aperture abbinate per vicinanza (entro 1 m): porta trasformata in finestra e viceversa, spostamento di almeno 3 cm, larghezza diversa; chiuse o nuove.

**Geometrie non valide.** Coordinate non numeriche, muri di lunghezza nulla, locali con contorno che si incrocia: esclusi con un avviso. Se uno dei due stati resta senza muri né locali, l'esito è **indeterminato** e non si elencano differenze.

**Soglia numerica (art. 34-bis D.P.R. 380/2001, testo dopo il D.L. 69/2024 conv. L. 105/2024).** Comma 1: 2% delle misure del titolo. Comma 1-bis, interventi realizzati entro il 24/05/2024:

| Superficie utile assentita | Soglia |
| --- | --- |
| inferiore a 60 m² | 6% |
| da 60 a meno di 100 m² | 5% |
| da 100 a 300 m² | 4% |
| da 300 a 500 m² (500 compreso) | 3% |
| superiore a 500 m² | 2% |

- 300 m² è in entrambe le fasce «tra 300 e 500» e «tra 100 e 300»: si applica la più restrittiva (3%) e la nota lo segnala.
- **Superficie:** quella assentita dal titolo che ha abilitato la realizzazione, senza frazionamenti successivi (comma 1-ter). La inserisce il tecnico; non è mai la superficie rilevata né la somma dei locali disegnati. Esempio: 102 m² assentiti, 97,41 rilevati → −4,5%, oltre la soglia del 4%.
- **Data:** se non è indicato se gli interventi sono anteriori o successivi al 24/05/2024, non si presume nulla: la soglia resta un intervallo (2–6% o 2% fino alla percentuale della superficie). Entro il 2% una misura è comunque entro soglia; oltre il massimo possibile è oltre; nel mezzo è «da valutare dal tecnico».
- **Soglia, non applicabilità.** Il programma calcola solo la soglia numerica. Se le tolleranze si applichino (immobili tutelati, tolleranze esecutive dei commi 2 e 2-bis, disciplina regionale: in Emilia-Romagna art. 19-bis L.R. 23/2004 come modificato dalla L.R. 5/2025) lo valuta il tecnico; la relazione lo scrive.
- Muri, aperture e locali nuovi o tolti, e le porte trasformate in finestre, sono sempre oltre soglia; gli spostamenti di aperture sono «da valutare».

**Attestazione.** La corrispondenza agli elaborati (sezione D) non si ricava mai dal confronto: resta il modulo da compilare, con l'avviso «non attestata», finché il tecnico non sceglie «è corrispondente» o «non è corrispondente».

## Uscite
- **Word (`.docx`):** stili Titolo, Titolo 1 e Titolo 2; si apre in Word e LibreOffice, verificato con LibreOffice e python-docx.
- **PDF A4:** con la tavola del confronto in A4 orizzontale e le difformità numerate D1, D2…; con molte differenze la legenda continua in altre tavole. Numeri ed etichette sono gli stessi in Word, PDF e DXF.
- **DXF R12 con layer separati:** si apre in AutoCAD e si salva in DWG. Il DWG diretto non si genera: è un formato chiuso. Layer:
  - LEGITTIMO_MURI, LEGITTIMO_APERTURE;
  - RILIEVO_MURI, RILIEVO_APERTURE, RILIEVO_LOCALI, RILIEVO_TESTI;
  - DIFF_DEMOLITO, DIFF_NUOVO, DIFF_APERTURE, DIFF_NOTE;
  - CARTIGLIO.

## Dati e privacy
- I dati del tecnico restano nel dispositivo (`localStorage`, chiave `pl-tecnico`).
- La RTI del progetto sta in `P.rti`, ripulita in `sanitizeProject` (`rtiPulisci`) e tolta dal link per il cliente.
- Ogni esportazione aggiunge una voce al fascicolo.
- **Copia della RTI nel fascicolo condiviso:** in attesa del parere legale (fase F3 di `docs/fascicolo-immobile.md`).

## Prove
- **Unitarie:** `tests/rti.test.mjs`, 3 prove. Coprono:
  - tolleranze;
  - confronto su un disegno ruotato e spostato: tramezzo demolito, locali accorpati, porta chiusa e nuova, finestra entro tolleranza;
  - documento, Word, PDF e DXF.
- **e2e:** «RTI: confronto stato legittimo / rilievo e bozza in Word, PDF e DXF a layer».

## Prova su un caso reale (2026-12-08)
Prima prova su una pratica vera del titolare. I dati sono rimasti fuori dal repository, come per il banco CAD reale.

**Esito.** La bozza si genera con:
- concessione e varianti;
- sanatoria art. 17 L.R. 23/2004 in corso;
- DOCFA;
- convenzione P.E.E.P.;
- note e verifiche.

**Modifiche al generatore emerse dalla prova:**
- titolo «variante»;
- sanatoria ex art. 17 L.R. 23/2004 nella riga «Sanatoria edilizia»;
- testo libero per più committenti e per l'agibilità;
- note su punti separati;
- sezione «I. titoli dichiarati» omessa se vuota, come nelle RTI del titolare;
- titoli del PDF tenuti insieme al testo che segue.

**Limite trovato.** Il confronto automatico tra stato legittimo e rilievo richiede lo stato legittimo in vettoriale. Nelle pratiche vere spesso è una scansione delle tavole del titolo.

**Prossimo passo.** Ricalco assistito della scansione: catasto → BIM (`shared/catasto.js`) applicato alle tavole del titolo.

### Confronto da tavola DWG (8/12/2026) [Claude]

Prova sul caso reale con la tavola DWG della SCIA in sanatoria (stato legittimo, rilevato e comparativo affiancati): le due piante di ciascun piano passano dal riconoscimento CAD → BIM e da `rtiConfronto`.
- Piano terra: trovato il solo bagno ricavato dal ripostiglio; soggiorno-cucina uguale entro lo 0,2 %.
- Seminterrato: cantina, una muratura tolta, due nuove, una porta e due finestre, cioè le opere della sanatoria. Un falso positivo: il garage del titolo è disegnato aperto e non diventa locale.
- Novità in `shared/rti.js`: `opt.allinea` (stesso allineamento per tutti i piani di una tavola) e `allineamento` restituisce anche lo spostamento.
- Allineamento più affidabile: sulle quote presenti in entrambi gli stati (stesso valore, stessa posizione relativa) invece che sul baricentro dei muri. Da portare nell'editor.
- Limite trovato: l'unità del disegno si sceglie per file. Una tavola con disegni in metri (planimetria del lotto) e piante in centimetri viene letta in metri. Serve l'unità per singolo disegno (gruppo di linee).
