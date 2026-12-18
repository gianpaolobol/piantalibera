# [Claude] Obiettivo: fare meglio di Homestyler (2026-12-18)

> Richiesta di Gian del 18/12/2026: Homestyler «è notevolmente migliorato e fa dei render anche gratuiti nella versione con filigrana veramente di livello: riusciamo a essere migliori e implementare tutte le sue funzionalità in Pianta Libera?». Poi: «procedi e metti questi punti nel repo e lavoraci immediatamente».
> Questo documento fissa i punti **H-01…H-12**, sullo stesso schema di `docs/obiettivo-plan7.md`: ogni punto ha una soglia misurabile e si dice «fatto» solo quando la soglia è misurata e scritta nella PR.
> Coordinamento con ChatGPT/Codex: issue Linear nel progetto «Ecosistema — Coordinamento Claude ↔ ChatGPT».

## 1. Che cosa offre Homestyler (verificato il 18/12/2026)

- **Piani** (pagina prezzi per professionisti): Basic gratuito, Pro+ da 6,8 $/mese, Master+ da 11,8 $/mese, Team da 19,9 $/postazione/mese, Enterprise su misura.
- **Render**: nel Basic 1K illimitati; 2K a 9 monete, 4K a 49, video a pagamento. Nei piani a pagamento 2K/4K/8K/12K con limiti mensili, panorami 360° e video a 540p–1080p. Filigrana Homestyler sui piani bassi; logo proprio dal piano Team, marchio completamente proprio solo in Enterprise.
- **Suite AI** (aggiornamento del 16/10/2026): AI Stager (progetto della stanza, *ristrutturazione parziale* che cambia un arredo lasciando il resto, addobbi festivi); AI Moodboard (da immagine o da testo); AI Render con modalità esterni (preset alba, mattina, tramonto, notte, pioggia, nebbia; persone, auto, piante, profondità di campo), luce «cinematografica» negli interni, vista fuori dalle finestre, annotazioni in stile realistico, acquerello o a linee; AI Planner (disposizione da planimetria, richieste scritte, pianta a colori).
- **Altro**: immagine/testo → modello 3D, caricamento di modelli e texture propri (3 nel gratuito), oltre 1 milione di arredi di marca e anteprima AR in scala 1:1 nell'app per telefono, import DWG multipiano, ritocco dei render, spazi di squadra.
- **Non dichiarato** nella pagina prezzi: formati di esportazione del modello.

Fonti: [prezzi per professionisti](https://www.homestyler.com/pricing/business), [novità del 16/10/2026](https://www.homestyler.com/forum/view/2110216405773144066), [App Store](https://apps.apple.com/app/id601137449), [confronto Dupple, ottobre 2026](https://dupple.com/learn/best-free-ai-room-design-tools).

## 2. Cosa abbiamo già (dal codice, 18/12/2026)

Ritocco AI con maschera (`052-avanguardia.js`), 4K e 360° della vista 3D, coda di render, video (`049-progetti.js`), import DWG/DXF → BIM, scansione AR iOS, link al cliente con commenti, tavole, computo, IFC, export GLB/OBJ/STL/3MF. Il render AI fotorealistico (FLUX.2 klein 4B) ha quote di 2 al giorno per visitatore e 50 in totale: **è la lacuna più grande rispetto a Homestyler**.

## 3. Punti

| Punto | Homestyler oggi | Pianta Libera oggi | Obiettivo: meglio di Homestyler | Fatto quando (soglia misurabile) | Chi |
|---|---|---|---|---|---|
| **H-01 Render fotorealistico gratuito nel dispositivo** | 1K illimitati nel gratuito, risoluzioni alte a monete o a pagamento, filigrana | render AI a quota; 4K e 360° solo della vista in tempo reale | **ray tracing progressivo nel browser** (WebGL2, sulla scheda grafica dell'utente): luce indiretta, ombre morbide, riflessi, vetri, sole vero da luogo/data/ora e cielo HDRI; riduzione del rumore; **nessuna filigrana, nessuna quota, risoluzione libera**, zero costo di server. L'AI diventa una rifinitura opzionale che parte da un'immagine già fisica | stanza di prova a 1920×1080 leggibile (rumore accettabile) in ≤ 60 s su un portatile con grafica integrata e ≤ 20 s con una scheda dedicata; 4K esportabile; immagine senza filigrana; nessuna chiamata di rete durante il calcolo (test automatico); geometria identica alla vista (stessa camera, scarto 0 px sui contorni) | Claude |
| **H-02 Panorama 360° e video a ray tracing** | panorami e video a monete/a pagamento | 360° e video della vista in tempo reale | gli stessi in qualità H-01, calcolati nel dispositivo | panorama 4096×2048 e video 1080p di 10 s esportati dalla scena di prova; giunzione del panorama senza scalino visibile | Claude |
| **H-03 Preset di luce e di stile** | alba, mattina, tramonto, notte, pioggia, nebbia; cinematografico; acquerello, linee | fedele/creativo con prompt libero | gli stessi preset in un clic, sia per H-01 (sole, cielo, esposizione) sia per il render AI; **in più** il sole è quello vero del luogo e dell'ora | 8 preset su H-01 e AI; stile acquerello e a linee anche senza AI (dai contorni del modello) | Claude |
| **H-04 Cambiare un solo oggetto** | Stager «ristrutturazione parziale» | ritocco con maschera ✔ | PL-15 «render a livelli»: la maschera nasce dall'oggetto del modello (nessun pennello), colore esatto, livelli esportabili | 20 sostituzioni di prova: fuori dalla maschera 0 pixel cambiati; maschera dell'oggetto esatta al pixel | Claude (PL-15) |
| **H-05 Arredo automatico** | AI Planner | manca | arredo per locale con **oggetti veri e modificabili** e regole (passaggi, aree di manovra secondo il D.M. 236/89 come verifica indicativa), da richiesta scritta | 30 locali di prova arredati senza collisioni e con passaggi ≥ 0,90 m; ogni oggetto resta selezionabile e quotato | Codex |
| **H-06 Catalogo** | oltre 1 milione di arredi di marca | ~70 oggetti + Poly Haven | il numero non è raggiungibile (contratti con i marchi): oggetti **parametrici** che si adattano al vano, librerie CC0/CC-BY con licenza verificata, oggetti generati da Officina 3D. Si aggancia a **P7-07** | come P7-07 (≥ 1.500 oggetti con licenza verificata, ricerca ≥ 90 % nei primi 5) | Claude |
| **H-07 Oggetto da foto o da testo** | AI Modeler | in lavorazione in `gianpaolobol/officina-3d` | il modello generato entra nel catalogo del progetto con misure reali | 10 oggetti di prova importati con ingombro entro ±3 cm dalla misura data | Claude + Officina 3D |
| **H-08 Materiale da foto** | AI Texturer | manca | foto → materiale **ripetibile** con rilievo e ruvidità, scala in cm | 10 foto di prova → materiali senza giunzioni visibili al ripetersi; scala impostata in cm | Codex |
| **H-09 AR del progetto intero** | anteprima AR degli arredi | scansione AR iOS ✔ | export USDZ e visita AR del progetto intero (stanza o plastico sul tavolo) | USDZ della scena di prova aperto in Quick Look su iPhone 13 mini in scala corretta (±1 %) | Codex |
| **H-10 Moodboard** | AI Moodboard | manca | moodboard dai materiali e dagli oggetti **del progetto**, coerente con il modello, esportabile in PDF | moodboard A3 generato in ≤ 5 s dalla scena di prova con tutti i materiali usati | Claude |
| **H-11 Squadra e marchio** | Team a pagamento; logo proprio dal Team, marchio completo in Enterprise | link al cliente ✔ | spazio di studio, libreria condivisa e logo dello studio sulle immagini già nel gratuito (decisione su prezzi: Gian, P7-13) | 2 account dello stesso studio vedono la stessa libreria; logo dello studio su render e tavole | Codex |
| **H-12 Galleria e ispirazioni** | galleria della comunità | manca | galleria pubblica di progetti, solo su consenso dell'autore, **duplicabili** come punto di partenza | pubblicazione solo con consenso esplicito (test); progetto duplicato apribile e modificabile | Codex |

## 4. Stato dei punti

- **H-01 — implementato e provato in grafica simulata, soglie di velocità da misurare** (18/12/2026, branch `feat/obiettivo-homestyler`). Fatto: motore di ray tracing WebGL2 (`editor-src/057-raytracing.js`, `shared/bvh.js`), riduzione del rumore, 4K, PNG senza filigrana; prove automatiche: BVH uguale alla forza bruta su 400 raggi, **0 pixel di geometria diversi** su 133 controllati rispetto alla vista, **0 richieste di rete** durante il calcolo. Da fare per dirlo «fatto»: misurare i tempi su un portatile con grafica integrata e su una scheda dedicata (il banco di questo ambiente non ha GPU: 1–2 s a campione a 480 px, numero che non dice nulla sulla velocità reale). Immagini di prova: `docs/img/h01-*.jpg`.

## 5. Ordine di lavoro

1. **H-01** (in corso da Claude, PR di questo stesso branch), poi **H-02** e **H-03**.
2. **H-04** con PL-15, **H-06** con P7-07.
3. **H-05**, **H-08**, **H-10**.
4. **H-07** quando Officina 3D dà risultati soddisfacenti; **H-09**, **H-11**, **H-12**.

## 6. Regole

- Valgono le regole di `docs/obiettivo-plan7.md` §6: nessuna cifra pubblicitaria senza misura; «meglio di Homestyler» si scrive solo dove la soglia del punto è misurata.
- Non si copia nulla di Homestyler (codice, grafica, testi, modelli): si replicano le funzioni.
- Il ray tracing nel dispositivo non manda nulla a terzi: va detto nell'interfaccia, è un vantaggio per la privacy.
