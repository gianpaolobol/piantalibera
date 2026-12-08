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

---

# [Claude] Fascicolo condiviso — schema dati v1 (2026-12-08)

**Decisione di Gian (8/12/2026):** il fascicolo condiviso si implementa ora, in attesa del parere legale. Il quesito è pronto per l'avvocato: [Quesito legale — Fascicolo dell'immobile e planimetrie catastali](https://claude.ai/artifact/6ggZqH9TPKi9ngYYtM4TNk). La parte pubblica (fase F3) non va online prima del parere. Se il parere cambia qualcosa, si corregge lo schema prima dell'apertura.

## Vincoli dal parere preliminare (5 revisioni incrociate, 8/12)
1. **Nessun archivio delle planimetrie catastali.** La scheda resta nel progetto di chi l'ha ottenuta. Nel fascicolo vanno solo:
   - elaborati dei professionisti (modello ridisegnato, superfici, relazioni);
   - documenti propri (APE, dichiarazioni di conformità, pratiche);
   - fatti datati.
2. **L'accesso si dà per titolo, non per visura.** La visura per immobile la può chiedere chiunque, quindi non prova nulla. Prove valide:
   - planimetria fornita dall'Agenzia delle Entrate, che la rilascia solo agli aventi diritto o ai delegati;
   - delega o incarico con estremi e data;
   - invito del proprietario.
   Il pagamento è il prezzo del servizio, non un titolo.
3. **Gli identificativi catastali sono dati personali.** Con una visura chiunque risale agli intestatari. Conseguenze:
   - nessuna ricerca libera per indirizzo o estremi;
   - a chi non ha titolo non si rivela nemmeno che il fascicolo esiste.
4. **Conservazione a termine.** Ogni accesso va registrato. Il fascicolo passa al nuovo proprietario o agli eredi, e chi non ha più titolo perde l'accesso.

## Modello
```
unita ──< identificativi (storia dei foglio/particella/sub nel tempo)
  │  └──< derivazioni >── unita        genealogia: frazionamenti, fusioni, variazioni
  ├──< eventi ──< allegati              storico datato, append-only
  ├──< titoli                           chi ha titolo e con quale prova
  ├──< inviti                           accessi concessi dal titolare, a tempo
  └──< accessi                          registro di letture e scritture
```

### 1. Unità e identificativi
- **`unita`** è l'oggetto stabile a cui si attacca il fascicolo. Ha un `id` interno (UUID) che non cambia anche se cambiano gli identificativi catastali. Stato: `attiva` o `soppressa`.
- **`identificativi`** è la storia catastale dell'unità. Campi:
  - `codice_comune` (codice catastale, es. A944);
  - `sezione`, `foglio`, `particella`, `sub`;
  - `dal`, `al`;
  - indirizzo, interno e piano come testo.
- Una stessa unità può avere più identificativi contemporanei, cioè unità graffate (tracciato AdE: «una unità immobiliare può avere più identificativi»).
- Chiave di ricerca interna: `(codice_comune, sezione, foglio, particella, sub)` più la data. Si usa solo per chi ha titolo.

### 2. Genealogia dei subalterni (`derivazioni`)
Ogni variazione catastale che crea o sopprime unità diventa un nodo del grafo:
- **campi:** `tipo`, `data`, `protocollo` (Docfa, se noto), `origini[]` → `derivate[]`;
- **tipi:** frazionamento, fusione, frazionamento e fusione, ampliamento, variazione degli identificativi, nuova costruzione, demolizione;
- **fonte:** visura storica per immobile, che non riporta gli intestatari e mostra le unità soppresse, originarie e costituite. Si legge dal PDF caricato dall'utente, nel dispositivo, senza scaricare nulla dall'Agenzia.

Regole di eredità dello storico:
- **Frazionamento** (sub 5 → sub 7 + sub 8): ogni unità derivata vede lo storico di sub 5 fino alla data del frazionamento, segnato come «ereditato». Dopo, ciascuna ha il suo storico.
- **Fusione** (sub 3 + sub 4 → sub 9): sub 9 vede lo storico di entrambe le origini, ciascuna voce con l'unità di provenienza.
- **Diversa distribuzione degli spazi interni:** non cambia l'unità. È un evento edilizio o catastale della stessa unità.
- Lo storico ereditato si legge ma non si modifica: le correzioni sono rettifiche (vedi § 3).

### 3. Eventi (`eventi`)
Lo storico è **append-only**: non si cancella e non si riscrive. Una correzione è un nuovo evento `rettifica` che punta a quello corretto.

| Categoria | Esempi |
| --- | --- |
| catastale | frazionamento, fusione, diversa distribuzione, variazione di classamento, nuova costruzione |
| edilizio | CILA, SCIA, PdC, sanatoria, demolizione di tramezzi, creazione di nuovi ambienti, accorpamento di ambienti, cambio d'uso |
| energetico | APE, cappotto, serramenti, generatore, fotovoltaico, pompa di calore |
| agibilità | SCEA, aggiornamento dell'agibilità |
| impianti | dichiarazioni di conformità (D.M. 37/2008), libretto d'impianto |
| strutturale | interventi strutturali, collaudi, sismabonus |
| manutenzione | ordinaria e straordinaria |
| valutazione | perizie, stime, CTU/CTP |
| mercato | compravendita (solo la data, nessun nome), locazione, annuncio |
| nota | qualunque altra informazione |

Campi:
- `id`, `unita_id` (anche più unità, per lavori su parti comuni), `data`, `categoria`, `tipo`, `titolo`, `descrizione`;
- `estremi` (numero e data della pratica, ente);
- `autore`: ruolo, nome e, facoltativi, ordine e numero di iscrizione;
- `fonte`: dichiarato, documento allegato o automatico;
- `verifica`: non verificato, documento allegato o confermato da un secondo professionista;
- `spazi`: facoltativo, differenza prima/dopo dei vani e delle superfici, con riferimento alla versione del modello Pianta Libera;
- `creato_il`, `creato_da`, `rettifica_di`.

### 4. Allegati (`allegati`)
- **Campi:** `id`, `evento_id`, `tipo`, `nome`, `mime`, `dimensione`, `sha256`, `conserva_fino`, `visibilita` (tutti i titolari oppure solo l'autore e il proprietario).
- **Escluse le planimetrie catastali** in qualunque forma, in attesa del parere. Il controllo avviene al caricamento e con il riconoscimento già presente nell'editor.
- **Dati di terzi:** gli allegati con nomi o firme (APE, perizie) si coprono prima del caricamento, come già si fa per la scheda catastale.

### 5. Titoli, inviti, accessi
- **`titoli`**: chi ha titolo sull'unità.
  - Ruoli: proprietario, comproprietario, usufruttuario, erede, delegato, incaricato, amministratore di condominio per le parti comuni.
  - Prova: planimetria AdE di cui si conserva solo l'impronta `sha256` e la data, non il file; delega con estremi, data e scadenza; incarico; invito.
  - Validità: `dal`, `al`.
- **`inviti`**: concessi da un titolare, intestati a una persona (non inoltrabili, legati all'account).
  - Ruolo e permessi: leggere, aggiungere eventi, allegare.
  - Scadenza obbligatoria, revocabili.
  - Con più comproprietari, ognuno vede gli inviti degli altri.
- **`accessi`**: registro append-only di letture, scritture ed esportazioni. Registra chi, quando, cosa, con quale titolo o invito e con quale ID dispositivo o IP ridotto. Si conserva per il periodo deciso con l'avvocato.
- **Cambio di proprietà:**
  1. Il nuovo proprietario chiede il fascicolo con il suo titolo.
  2. I titoli del venditore si chiudono alla data dell'atto.
  3. Gli inviti concessi dal venditore decadono.
  4. Lo storico resta.
  Per gli eredi vale lo stesso, con titolo da erede.

## Schema SQL (Cloudflare D1, bozza)
```sql
CREATE TABLE unita (id TEXT PRIMARY KEY, stato TEXT NOT NULL DEFAULT 'attiva', creata_il TEXT NOT NULL);
CREATE TABLE identificativi (unita_id TEXT NOT NULL REFERENCES unita(id), codice_comune TEXT NOT NULL, sezione TEXT, foglio TEXT NOT NULL,
  particella TEXT NOT NULL, sub TEXT, dal TEXT NOT NULL, al TEXT, indirizzo TEXT, interno TEXT, piano TEXT);
CREATE INDEX ix_ident ON identificativi (codice_comune, foglio, particella, sub);
CREATE TABLE derivazioni (id TEXT PRIMARY KEY, tipo TEXT NOT NULL, data TEXT NOT NULL, protocollo TEXT, fonte TEXT NOT NULL);
CREATE TABLE derivazioni_unita (derivazione_id TEXT NOT NULL REFERENCES derivazioni(id), unita_id TEXT NOT NULL REFERENCES unita(id),
  verso TEXT NOT NULL CHECK (verso IN ('origine','derivata')), PRIMARY KEY (derivazione_id, unita_id));
CREATE TABLE eventi (id TEXT PRIMARY KEY, data TEXT NOT NULL, categoria TEXT NOT NULL, tipo TEXT NOT NULL, titolo TEXT NOT NULL, descrizione TEXT,
  estremi TEXT, autore_ruolo TEXT NOT NULL, autore_nome TEXT, autore_albo TEXT, fonte TEXT NOT NULL, verifica TEXT NOT NULL DEFAULT 'non_verificato',
  spazi TEXT, rettifica_di TEXT REFERENCES eventi(id), creato_il TEXT NOT NULL, creato_da TEXT NOT NULL);
CREATE TABLE eventi_unita (evento_id TEXT NOT NULL REFERENCES eventi(id), unita_id TEXT NOT NULL REFERENCES unita(id), PRIMARY KEY (evento_id, unita_id));
CREATE TABLE allegati (id TEXT PRIMARY KEY, evento_id TEXT NOT NULL REFERENCES eventi(id), tipo TEXT NOT NULL, nome TEXT, mime TEXT, dimensione INTEGER,
  sha256 TEXT NOT NULL, conserva_fino TEXT, visibilita TEXT NOT NULL DEFAULT 'titolari');
CREATE TABLE titoli (id TEXT PRIMARY KEY, unita_id TEXT NOT NULL REFERENCES unita(id), utente_id TEXT NOT NULL, ruolo TEXT NOT NULL,
  prova_tipo TEXT NOT NULL, prova_estremi TEXT, prova_sha256 TEXT, dal TEXT NOT NULL, al TEXT);
CREATE TABLE inviti (id TEXT PRIMARY KEY, unita_id TEXT NOT NULL REFERENCES unita(id), da_titolo_id TEXT NOT NULL REFERENCES titoli(id),
  a_utente_id TEXT NOT NULL, ruolo TEXT NOT NULL, permessi TEXT NOT NULL, scade_il TEXT NOT NULL, revocato_il TEXT);
CREATE TABLE accessi (id INTEGER PRIMARY KEY AUTOINCREMENT, quando TEXT NOT NULL, utente_id TEXT NOT NULL, unita_id TEXT NOT NULL,
  azione TEXT NOT NULL, via_titolo TEXT, via_invito TEXT, ip_ridotto TEXT);
```
Gli eventi e il registro degli accessi non hanno `UPDATE` né `DELETE` nelle API: solo inserimenti. La cancellazione a fine conservazione la fa un job programmato, che la registra.

## Rapporto con la v0
La v0 (`P.fascicolo` nel progetto) diventa la **copia locale**:
- `immobile` corrisponde a un identificativo;
- le `voci` corrispondono a eventi con `fonte` dichiarato o automatico.
L'esportazione `.json` resta per chi non usa l'archivio condiviso. La migrazione v0 → v1 è una funzione pura in `shared/fascicolo.js`, con test.

## Fasi
| Fase | Contenuto | Vincolo legale |
| --- | --- | --- |
| F1 | Schema v1 nel progetto locale: eventi per categoria, genealogia, rettifiche, migrazione dalla v0, PDF A4 | nessuno: dati nel dispositivo dell'utente |
| F2 | Lettura della visura storica (PDF caricato dall'utente) → identificativi e derivazioni, con revisione guidata dei dubbi | nessuno: elaborazione nel dispositivo |
| F3 | Archivio condiviso su Worker + D1: titoli, inviti, registro accessi, allegati su R2 | **solo dopo il parere legale**; servono DPIA, informativa artt. 13–14, nomine art. 28 |
| F4 | Cambio di proprietà, eredi, comproprietari; voci automatiche dalle app collegate (APE Italia) | dopo F3 |

## Domande aperte per il parere legale
Sono elencate nel quesito. Quelle che decidono lo schema:
- Basta l'impronta della planimetria come prova del titolo?
- Per quanto tempo si conservano eventi, allegati e registro?
- La piattaforma è titolare o contitolare del trattamento, insieme al proprietario?
- Il modello ridisegnato può entrare nel fascicolo condiviso?

---

# [Claude] Documenti e stato dell'immobile — fascicolo v2 (2026-12-08)

Implementato nel progetto locale (fase F1).

**Modulo e documenti gestiti.** Il codice è in `shared/fascicolo.js` (`documenti`, `fascStato`, `fascPraticheDaTesto`, `fascDaApeItalia`). Tipi di documento:
- pratiche edilizie precedenti: licenza, concessione, autorizzazione, condono, DIA, SCIA, sanatoria, PdC, CILA, CIL;
- RTI;
- agibilità: abitabilità, certificato di conformità edilizia e agibilità, SCA, SCEA;
- DiCo e DiRi per ognuno dei 7 impianti del D.M. 37/2008;
- APE, con classe e scadenza;
- AQE;
- variazioni catastali.

**Stato calcolato.** Sono promemoria, non attestazioni:
- **Agibilità:** presente, non risulta, oppure da verificare se dopo l'agibilità ci sono titoli edilizi che possono richiederne l'aggiornamento.
- **APE:** valido, in scadenza (entro 180 giorni), scaduto, assente, oppure da verificare se ci sono lavori successivi. La scadenza vale 10 anni dal rilascio (D.Lgs. 192/2005, art. 6 c. 5), salvo data indicata.
- **Impianti:** l'ultima DiCo o DiRi per tipo di impianto.

**Avvisi:**
- DiRi su un impianto realizzato dal 27/03/2008 in poi (la DiRi vale solo per impianti precedenti);
- titolo dal 1/10/2015 seguito da agibilità senza AQE;
- documenti ancora da verificare.

**RTI esistente.** Si carica in PDF o testo; la lettura avviene nel dispositivo. Il software riconosce titoli, numeri o P.G. e date. Ogni documento letto è segnato «da verificare» finché il tecnico non preme «Verificato».

**Contratto con APE Italia.** File JSON `{"schema":"ape-italia/certificate","version":"1","regionalId","energyClass","depositedAt","validUntil","sha256","region","certifier"}`. Sono gli stessi campi del certificato depositato nell'API di APE Italia (`certificate.controller.ts`). L'esportazione dal lato APE Italia è ancora da aggiungere.

**Prove:**
- `tests/fascicolo.test.mjs`: 5 prove, con una RTI di prova;
- e2e «fascicolo: documenti, RTI letta, APE da APE Italia, stato dell'immobile».

## Prossimo: redazione della RTI da Pianta Libera (proposta del 8/12)
- **Bozza dal fascicolo.** La RTI si imposta con titoli, agibilità, impianti, APE e dati catastali, più il confronto tra stato legittimo e modello rilevato. Le difformità si segnalano, non si correggono.
- **Fonte dei titoli: accesso agli atti.** Si usano i documenti ricevuti dal Comune e caricati dal tecnico. Un agente AI ne estrae i riferimenti, che restano «da verificare».
- **Responsabilità.** La relazione la firma il tecnico. Il software prepara, non assevera.
- **Copia della RTI nel fascicolo condiviso.** Rientra nella fase F3: va online solo dopo il parere legale. Restano anche gli altri vincoli: accesso per titolo, nessuna planimetria catastale, consenso del proprietario.
