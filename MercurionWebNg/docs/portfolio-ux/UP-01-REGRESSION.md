# UP-01 — confronto dei comportamenti osservabili

## Riferimento Angular 20

Il riferimento è `d5572fd55f23a3cb8fd9334b065fddebaa237bad`. Rispetto a `304ea438d1d14f123dc599862557b9f4d5ba8426` cambia solo la roadmap. La verifica locale su Windows usa Angular 20.3.35, CLI/build 20.3.42, Apollo Angular 10.0.3, Apollo Client 3.13.8, Node 22.24.0, npm 10.9.9 e Chrome 158.

La build precedente presente nel workspace conteneva il riferimento `0eb7b49e6`. Per il confronto sono stati estratti da Git in una directory temporanea i sorgenti Angular e Nest, i contratti, gli script necessari, i manifest, la configurazione npm e il lockfile del riferimento. Le configurazioni private non fanno parte della copia. L’installazione ha conservato il SHA-256 del lockfile, `e1e1a043cd92ff7fecf59d8dc6cd5010bc84ef1ca9dc095fa7765ca5bb8f6c70`. La build Angular con `BUILD_REVISION` impostata al riferimento completo incorpora lo SHA nel bundle `chunk-DDZB45CH.js` (SHA-256 `0039853e2d4cf0098378e7747e8c051f3d713678a58da2c66975c58c51cb4901`). Anche Nest è stato compilato dalla copia.

## Checkpoint Angular 21

Il commit `beca6b98e` ha superato la CI completa su Node 22.24.0, inclusi i prerequisiti Windows e Linux, i test Angular e Nest, il catalogo visuale, i percorsi browser e le scansioni delle immagini. Il risultato del gate è consultabile nella [CI Angular 21](https://github.com/giuliomarinelli/MercurionWeb/actions/runs/48748573551).

## Ambiente Angular 22

Il frontend servito dal checkout durante il confronto espone `ng-version=22.3.3`. Usa Apollo Angular 14.2.0 e Apollo Client 4.3.10. Nest 11.2.9, Node 22.24.0, npm 10.9.9, Chrome 158, Tox21 e l’edge nginx sono gli stessi della prova legacy. I sorgenti del dominio collezioni e lo schema GraphQL Nest sono identici al riferimento. Il secondo confronto browser esercita il client costruito al primo utilizzo di GraphQL introdotto in `7ce2dff43` e i sorgenti Angular 22 registrati in `61a424906`. Il server è stato avviato dal checkout di sviluppo prima della registrazione di quei commit. Il gate dell’esatto SHA del rilascio è distinto dalla prova nel browser.

## Matrice

| Comportamento | Evidenza legacy | Evidenza dopo la migrazione |
|---|---|---|
| Lista delle collezioni con cache fredda e calda, mutazione e logout | Angular TestBed con Apollo e configurazione dell’app. La seconda lettura restituisce i dati senza traffico. La creazione impone una nuova lettura. Dopo il logout, la lettura seguente attende i dati del secondo proprietario. Il server HTTP è simulato. | Lo stesso spec passa con Apollo Client 4 e Apollo Angular 14. |
| Payload GraphQL, errori e retry | Il servizio distingue una ricerca canonica senza corrispondenze dai payload privi del campo, malformati e con errori. I casi validano il risultato osservato dal consumatore. | Passano gli stessi casi. Lo spec aggiuntivo del trasporto verifica anche il rifiuto dei dati parziali con errore GraphQL e le informazioni HTTP esposte per il retry. |
| Paginazione, filtri e invalidazione | Gli spec del servizio e della cache verificano la pagina richiesta, l’indipendenza dei filtri, la ripartenza dalla prima pagina e l’invalidazione in seguito alla mutazione. | Le fixture delle query paginate e delle policy di cache passano. |
| Risposte asincrone, retry e sessioni | Karma esegue le fixture dello scheduler dell’editor, dell’interceptor di autenticazione, dell’account e dello stato di sessione. Le prove misurano il comportamento client con tempo e risposte controllati. | Gli stessi scenari dell’editor, dell’interceptor e della sessione passano nelle suite Karma. |
| Pulsante Salva e distruzione dell’overlay | Lo spec del componente controlla input vuoti, blocco di chiusura e doppio invio, conservazione della bozza dopo errore, navigazione dopo successo e risposta tardiva dopo distruzione. | Passa lo stesso spec del dialogo di salvataggio. |
| Salvataggio, concorrenza e replay con PostgreSQL | `AddCustomMoleculeToCollection` eseguita sullo schema Nest e sul resolver applicativo. Un replay dopo commit e due richieste concorrenti sullo stesso elemento conservano riga e relazione uniche. Una seconda collezione crea una nuova relazione. La stessa struttura per un secondo proprietario crea un’altra riga. Un tentativo su collezione altrui non lascia orfani. Stato finale di tre elementi e quattro relazioni. | Passa sulla build Nest del checkout Angular 22 con un nuovo PostgreSQL vuoto. Tre elementi e quattro relazioni. |
| Effetti successivi al commit | Il replay invoca di nuovo il publisher per `molecule/created` e `molecule-collection/content-changed`. Il conteggio delle righe è stabile. Si misurano le chiamate al publisher. | Identiche le due nuove pubblicazioni, l’ordine, l’utente destinatario e i riferimenti a elemento e collezione. Il replay può quindi generare nuovamente entrambe le notifiche su entrambe le versioni. |
| Notebook, Synthesis e Documents disabilitati | Karma verifica i flag nei quattro ambienti e l’assenza di route e navigazione abilitate. Passano i 34 casi Nest dei guard e delle integrazioni GraphQL e HTTP. I test eseguono i 46 campi GraphQL protetti per ambiente e le quattro operazioni HTTP dei documenti, controllando 403 e assenza di chiamate ai servizi. | Passano le verifiche di route Angular e tutti i 34 casi delle tre suite Nest. |
| Footer e layout | Chrome 158 serializza `justify-content: flex-end` come `flow-end`. Con l’asserzione geometrica passano ordine, distanza e allineamento al bordo nel test originale. | La suite mantiene il controllo geometrico e lo ripete limitando il contenitore a 240 px. |
| Navigazione pubblica | Chrome via Playwright MCP sull’edge nginx. Il dettaglio pubblico della molecola 1 mostra «Lead 1» dopo `GetMoleculeDetail` HTTP 200. Notebook porta alla pagina 404 e l’editor anonimo al login. | Stessi titoli, redirect e richiesta GetMoleculeDetail HTTP 200. Nessun errore JavaScript non gestito nei percorsi visitati. |
| Login e layout | Su 1280×800 e 390×844, il campo e-mail resta nel viewport e un indirizzo invalido disabilita «Continua». «Registrati» apre il modulo corretto. Nessun errore JavaScript non gestito durante questa prova. Il login ordinario è stato completato manualmente nel profilo dedicato. | Stessi esiti nei due viewport e link di registrazione funzionante. La sessione già autenticata apre le collezioni dopo il cambio del frontend. |
| Salvataggio dall’editor autenticato | La ricerca canonica ritorna `null`. Ketcher viene caricato, «Salva come nuova molecola» diventa disponibile e la mutazione ritorna il nome e lo SMILES richiesti. Il dettaglio apre l’ID restituito nel contesto della collezione scelta. Nome e struttura persistono dopo un ricaricamento completo. La collezione contiene il collegamento allo stesso elemento. | Passano gli stessi controlli con nome e struttura sintetici identici. Nuovi ID, stesso collegamento fra collezione, mutazione e dettaglio. |
| Rimozione dei dati sintetici | Eliminati separatamente collezione ed elemento tramite interfaccia. Entrambe le operazioni rispondono HTTP 200 con conferma positiva per i rispettivi ID, senza errori GraphQL. | Entrambe le eliminazioni ricevono HTTP 200 e conferma positiva per i due nuovi ID. |

Il gruppo Karma di caratterizzazione ha superato 116/116 test su Angular 20, inclusi gli spec comuni al bootstrap. L’asserzione sul testo CSSOM è stata rimossa solo dopo la build legacy. La stessa copia è stata usata per lo spec aggiuntivo della cache. Il run completo della pipeline remota è consultabile su [GitHub Actions](https://github.com/giuliomarinelli/MercurionWeb/actions/runs/48743098647).

La pagina autenticata Supporto su Angular 22 ha reso la tablist dopo l’avvio con la licenza locale. Nella stessa sessione Chrome non ha emesso warning `[PrimeUI]` e non ha creato l’elemento `#p-license-host` usato da PrimeNG per segnalare la licenza invalida. A fine percorso la ricerca per il nome sintetico ha restituito «Nessun risultato». Le due mutazioni di cancellazione avevano già confermato il rispettivo ID.

Dopo lo spostamento dell’inizializzazione Apollo alla prima operazione si è ripetuto l’intero percorso protetto su uno stato iniziale libero dalle precedenti fixture. Il primo accesso a Collezioni e il filtro per nome hanno prodotto due richieste `PaginatedCollections` con HTTP 200. Sono riusciti creazione e ricerca della collezione, ricerca canonica senza corrispondenze, caricamento di Ketcher, inserimento della molecola, apertura del dettaglio con la collezione corretta, ricaricamento, lettura della relazione e rimozione verificata di entrambi gli ID. Dopo l’eliminazione, una nuova apertura dell’editor ha provocato una ricerca canonica HTTP 200 senza corrispondenze per lo stesso SMILES. Il profilo di test ha conservato la sessione durante il riavvio completo dei tre servizi.

Durante l’uso dei server di sviluppo l’edge ha occasionalmente restituito HTTP 504 per risorse del frontend. Sul riferimento erano fogli di stile dei componenti e un font. Su Angular 22 un chunk JavaScript ha ritardato il caricamento di un collegamento diretto. Ricaricando lo stesso URL, la richiesta applicativa `MoleculeItem` ha restituito HTTP 200 e il relativo dettaglio ha permesso di completare il percorso. Queste osservazioni riguardano il server di sviluppo con aggiornamento a caldo.

## Ripetere il percorso integrato sull’edge locale

Avviare i tre servizi di sviluppo previsti dal [runtime del repository](../../../docs/autonomous-development/RUNTIME.md). Usare Chrome con un profilo di test dedicato, Playwright MCP e `http://localhost:8888`. Per la prova anonima usare un secondo profilo. La sessione autenticata tra le due versioni deve restare sullo stesso origin. La verifica locale del riferimento Angular 20 è stata autorizzata anche con esito negativo della sua CI remota.

1. Nel profilo anonimo verificare login, link di registrazione, dettaglio pubblico, Notebook disabilitato e redirect dell’editor.
2. Nel profilo autenticato filtrare le proprie collezioni per un nome sintetico univoco. Creare la collezione e ritrovarla tramite ricerca. Registrare l’ID restituito dal collegamento alla sua pagina.
3. Aprire l’editor con `mode=create`, `tab=std` e SMILES `[13CH3][13CH2][18OH]`. Attendendo la richiesta dell’applicazione, controllare che la ricerca canonica dia esito vuoto prima di creare la molecola. In caso di corrispondenza scegliere una struttura di test libera in entrambi i confronti.
4. Selezionare la collezione di test nel dialogo e assegnare un nome sintetico alla molecola. Controllare che `AddCustomMoleculeToCollection` usi la collezione richiesta e restituisca il nome, la struttura e l’ID dell’elemento. Aprire nuovamente il dettaglio e la collezione per controllare i dati dopo il ricaricamento della pagina.
5. Eliminare con conferma UI la sola collezione appena creata e successivamente la molecola sintetica identificata da ID e nome. Verificare le risposte di `DeleteMoleculeCollection` e `DeleteMoleculeItem`. Gli ID generati possono cambiare tra le versioni. Il confronto verifica la loro relazione.

Il database condiviso resta operativo durante il percorso integrato. La fixture seguente offre invece lo stesso stato iniziale vuoto a ogni esecuzione per le prove di concorrenza. La matrice controlla le pubblicazioni all’uscita del resolver. La ricezione da parte di un secondo browser via socket, l’espirazione naturale della sessione e l’invio di messaggi a servizi esterni restano fuori dalle misure integrate.

## Ritorno alla versione precedente

Per ripetere localmente il confronto usare una copia separata del riferimento indicato, con il suo lockfile e la sua toolchain. Arrestare soltanto i processi QA in esecuzione prima di riavviare la versione precedente sullo stesso edge. Il passaggio di versione non richiede una migrazione dello schema applicativo. Per un eventuale rilascio, identificare prima l’immagine o il bundle effettivamente distribuito e conservarne digest, configurazione e coppia frontend/backend. Il riferimento Git di caratterizzazione identifica il codice sottoposto a prova. Un ripristino operativo deve utilizzare gli artefatti del rilascio precedente e verificare readiness, login e il percorso sintetico sul relativo ambiente autorizzato.

## Ripetere la verifica di persistenza

Da una copia del checkpoint con le dipendenze installate e Docker Linux disponibile, usare la versione Node del checkpoint e l’immagine ufficiale PostgreSQL con il digest indicato.

```sh
docker pull postgres:16.15-alpine@sha256:aa6cb33cf4c19c765cefcf48d96176258800870a9a1e930ad126200f9d825139
npm run build --workspace mercurion_web_node
node scripts/test-up01-molecule-persistence.cjs
```

Il comando crea un container con database temporaneo in memoria, una porta casuale sul loopback e una password generata per l’esecuzione. TypeORM inizializza le tabelle dalle entità coinvolte. Ogni esecuzione comincia con un database vuoto e rimuove il container alla fine. Il documento GraphQL viene letto dai sorgenti del frontend. Il test esegue la mutazione in processo usando il resolver Nest, sostituisce la canonicalizzazione RDKit e registra le pubblicazioni all’uscita del resolver. La perdita della risposta viene simulata dopo il commit. Le garanzie misurate riguardano il resolver, le transazioni e i vincoli delle entità di test.
