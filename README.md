> **Site-ul oficial** al A.P.C. A0120-0351, publicat la https://apc-deleanu3.github.io/ (din 20.12.2026 aceasta este
> versiunea nouă). Versiunea veche, păstrată ca arhivă, este în `old/` → https://apc-deleanu3.github.io/old/ (are banda
> „Versiunea veche”, noindex, iar documentele ei folosesc `_layouts/vechi-doc.html`; nu se mai actualizează).
> Copia de previzualizare din repo-ul apc-deleanu3/nou are `baseurl: "/nou"` și `previzualizare: true`.
> Previzualizare locală: `python _preview/construieste.py --serve` → http://localhost:4000/

# apc.deleanu3

Site-ul public al asociației de proprietari **A.P.C. A0120-0351** (str. Liviu Deleanu 3, Chișinău), publicat cu GitHub Pages. Tot conținutul este în română și rusă (butoanele RO / RU); butonul **A+** mărește textul.

| Fișier | Ce este |
|---|---|
| `index.html` | Pagina blocului: „Ce e nou în bloc” (caseta adunării, scrisă din `_data/adunari.json`, câmpul `acasa`; ultimele trei anunțuri din `_anunturi/`, fiecare cu legătură spre pagina lui), cardul „Apartamentul meu”, canalele Viber (coduri QR, „Trimite invitația”), reparații (lista lucrărilor aprobate, cu stadiul, costul și sursa banilor; secțiunea e ascunsă cât timp `data/reparatii.json` nu are nicio lucrare), documente, avarii și urgențe, întrebări frecvente, contact. |
| `404.html` | Pagina arătată pentru o adresă greșită; legăturile încep cu `/`, fiindcă pagina poate apărea la orice adresă (ca peste tot pe site). |
| `robots.txt` | Paginile pot apărea în căutări; dosarul `data/` nu se indexează. Nu ascunde nimic: tot ce este pe site este public. |
| `adunari.html` | Adunările generale: următoarea adunare (din `_data/adunari.json`: data, forma, ordinea de zi, unde se predă buletinul), cum hotărăște adunarea, cine votează, „Tipăriți «Cum se votează» (A4)” și adunările trecute cu legături la rezultate. Contorul de participare citește `data/vot.json` (numai totalul, rotunjit în jos la 5) și se arată doar cât cifra are cel mult 5 zile. |
| `documente.html` | Biblioteca documentelor, grupată (`_data/grupe_documente.json`) și construită din front matter-ul fiecărui document (`categorie`, `ordine`, `stare`, `rezumat`); formularele publice (de completat) și „Cum cer un document” (art. 66). Pagina blocului arată documentele cu `acasa: true`, în ordinea `ordine_acasa`. |
| `bani.html` | „Bani”: bugetul în cifre, din fiecare 100 lei, cum se ajunge la 2,70 lei/m², factura explicată rând cu rând (de completat după prima factură reală), cum plătesc și avertismentul despre înșelăciuni. Toate cifrele vin din `_data/bani.json`. |
| `fond.html` | Raportul fondului de reparație: intrarea lunară planificată (din `_data/bani.json`). Cât contul nu e deschis, o singură casetă. Tabelul pe trimestre apare singur când există `_data/fond.json`: `{ "trimestre": [ { "trimestru": "T1 2027", "incasat": 0, "cheltuit": 0, "sold": 0 } ] }` (sumele în lei, din extrasul bancar). Pe telefon îngust fiecare trimestru devine o listă scurtă. |
| `anunturi.html` | Anunțurile de durată, din `_anunturi/` (un fișier pe anunț: `titlu`, `titlu_ru`, `date`, `expira`, textul în două `div` cu `lang`). Ultimele trei apar și pe pagina blocului; fiecare dispare singur după `expira`. |
| `despre.html` | „Despre site”: ce rămâne pe dispozitiv (limba, textul mărit, apartamentul, reparațiile bifate) și butonul care le șterge, formularul de sugestii, cine întreține site-ul, cum se raportează o greșeală. |
| `apartament.html` | „Apartamentul meu” (fila „Eu”): cât plătesc pe lună după numărul apartamentului, unde merg banii, partea din fondul de reparație, scara pe fațadă și următoarea adunare (din `_data/adunari.json`, prima cu `stare: pregatire`). Script: `assets/apartament.js`. Numărul apartamentului rămâne doar pe dispozitiv. |
| `calculator.html` | „Cât mă costă reparațiile?”: partea apartamentului din lucrările aprobate, o simulare și tabelul tuturor apartamentelor (CSV). |
| `contact.html` | Contact (meniul „Contact”): e-mailul, „Raportați o problemă în părțile comune” (e-mail gata completat), adresa asociației și, la `#sugestie`, „Sugestii și observații”: formular anonim (fără nume, telefon sau apartament). La „Trimiteți mesajul”, textul pleacă la o aplicație web Google Apps Script a asociației, care îl adaugă în fișierul `sugestii.md` din Google Drive; mesajele se șterg automat după 12 luni. Adresa aplicației se scrie în atributul `data-endpoint` al formularului; cât timp este goală, pagina arată numai adresa de e-mail. Codul aplicației nu este în acest repo. |
| `afis.html` | Afiș A4 de tipărit pentru panoul informativ: coduri QR Viber și site, Adunarea Generală din 29 octombrie 2026 (caseta dispare singură la ora adunării, ca și cea de pe pagina blocului), numere de urgență, RO + RU. |
| `data/apartamente.csv` | Apartament, scară, suprafață (m²) din registrul cadastral: 222 de apartamente, 12.779,5 m². Scara e dedusă din numerotare (câte 36 de numere pe scară). |
| `_data/bani.json` | **Singura sursă** pentru cotizație, buget și tarife (pe m², pe persoană, radio, împărțirea pe categorii). O citesc `bani.html` și pagina blocului; scripturile o primesc prin `data/bani.json`, care se generează singur din ea. |
| `data/reparatii.json` | Lista oficială a lucrărilor aprobate de Adunarea Generală (goală până la aprobare). |
| `documente/` | Versiuni publice, fără date personale: Statut, Regulament, Buget 2026, ordinea de zi și rezultatele adunărilor — fiecare cu rezumat în rusă. Un document nou apare singur în bibliotecă dacă are în front matter `categorie`, `ordine`, `stare`, `rezumat` și `rezumat_ru`. |
| `assets/` | `style.css`, `site.js` (limba, textul mare, butonul „Sus”, tipărirea, tabelele late, alegerea 24 / 24a, textele care expiră singure), `icons.svg` (iconițe Tabler Icons, licență MIT), `ag-2026-10-29-ro.ics` și `ag-2026-10-29-ru.ics` (Adunarea Generală din 29 octombrie 2026, pentru calendarul telefonului). |
| `_layouts/baza.html` | Scheletul comun al paginilor: antetul (`_includes/cap.html`: titlu, previzualizarea pentru Viber/Telegram cu `assets/og.png`, limba, politica de securitate), meniul (`_includes/meniu.html`, elementele în `_data/meniu.json`), contactul de jos și legătura spre avarii (`_includes/subsol.html`). Paginile îl aleg în front matter cu `layout: baza`; meniul apare pe toate paginile, și pe pagina blocului (`meniu: acasa`); o pagină îl poate ascunde cu `fara_meniu: true`. Antetul rămâne sus; pe ecran lat (de la 1100 px) numele, meniul și butoanele stau pe un singur rând, care rămâne; mai îngust, la derulare în jos se strânge la rândul meniului (pe telefon iese din ecran) și revine la derulare în sus (`assets/site.js`). Pe telefon, meniul este bara de jos (`_includes/bara-jos.html`, aceleași elemente fără Contact). Butonul lună/soare schimbă fundalul luminos/întunecat; alegerea rămâne pe dispozitiv (`apc-tema`). Scriptul fiecărei pagini este în `assets/` și se numește în `scripts: [...]`. |
| `_layouts/doc.html` | Documentele: caseta „Stadiul documentului” (`_includes/stare.html`), din front matter-ul documentului (`stare`, `aprobat`, `sursa`, `in_vigoare`, `versiune`, fiecare cu varianta `_ru`; stările sunt în `_data/stari.json`). |

## Actualizări

- **Suprafețe:** actualizați `data/apartamente.csv` (aceleași coloane). Numerele cu literă (ex. `24a`) sunt apartamente separate.
- **Lucrări:** adăugați în `data/reparatii.json` numai lucrările aprobate de Adunarea Generală, de exemplu:
  ```json
  { "denumire": "Hidroizolarea acoperișului", "denumire_ru": "Гидроизоляция крыши", "scara": 0, "cost_lei": 250000,
    "stare": "aprobata", "sursa": "fondul de reparație și dezvoltare", "sursa_ru": "фонд ремонта и развития",
    "hotarare": "Adunarea Generală din 05.10.2026, pct. 5", "hotarare_ru": "Общее собрание 05.10.2026, п. 5" }
  ```
  `scara: 0` = tot blocul; `1`–`6` = doar scara respectivă. `stare`: `aprobata`, `executie` sau `finalizata`. Câmpurile `_ru`, `sursa` și `hotarare` sunt opționale. Pagina blocului arată lista, iar calculatorul împarte costurile pe apartamente. Fără nume de firme cu prețuri din contracte nepublice și fără nume de persoane.
- **Un anunț nou:** un fișier în `_anunturi/`, cu numele `AAAA-LL-ZZ-subiect.md`; copiați unul existent. Cu `fixat: true` în front matter, anunțul stă primul în listă și pe pagina blocului, oricât de vechi ar fi (așa e „Bine ați venit”). Fiecare anunț are pagina lui, `/anunturi/AAAA-LL-ZZ-subiect.html` (`_layouts/anunt.html`), care rămâne și după `expira`, cu o notă că nu mai este de actualitate; din listă și de pe pagina blocului dispare singur.
- **Tarifele și bugetul:** numai în `_data/bani.json` (după o hotărâre a adunării sau o factură nouă). Pagina „Bani” și calculatorul de pe pagina blocului se schimbă singure.
- **Datele de plată:** nu se publică pe site (IBAN, IDNO, banca). Secțiunea „Cum plătesc?” trimite la factura lunară și la adresa de e-mail a asociației.
- **Caseta adunării de pe pagina blocului:** se scrie singură din `_data/adunari.json`: prima adunare care are câmpul `acasa` (eticheta, titlul, câte apartamente au votat, pașii cu date, butonul spre rezultate), iar un ultim pas, punctat, vine din adunarea în pregătire numai dacă aceasta are `acasa_pas` (puneți-l doar după ce data e hotărâtă). `prag` din `acasa` este cvorumul, arătat ca semn galben pe bară. La o adunare nouă: mutați `acasa` pe ea și schimbați textele. Fișierele `assets/ag-2026-10-29-*.ics` au rămas de la adunarea din 29.10.2026.
- **Texte care expiră singure:** orice element cu `data-until="2026-10-05T20:00:00+03:00"` dispare de la acea oră; unul cu `data-from="…"` apare abia de atunci (`assets/site.js`). Data se scrie cu fusul orar (`+03:00` vara, `+02:00` iarna). În textele construite din script se folosește `APC.past("…")`. Așa, după o dată cunoscută (termenul de vot, sfârșitul unei lucrări), pagina nu mai spune lucruri depășite, chiar dacă nu a actualizat-o nimeni.
- **Numere de urgență:** numai în `index.html`, secțiunea `#avarii` (și în `afis.html`, de tipărit). Celelalte locuri trimit doar spre ea: butonul „Avarii” de pe pagina blocului, meniul și rândul din subsol. Nu le repetați în alte părți ale paginii. Verificate pe 29 septembrie 2026 pe acc.md (Apă-Canal), chisinaugaz.md, premierenergydistribution.md, termoelectrica.md și liftservice.md (lift: dispeceratul central 022 47 11 01 și serviciul de intervenție Buiucani 022 23 20 11). Iconița liftului este desenată direct în `index.html`, nu în `icons.svg`.
- **Data „Actualizat pe”:** în subsolul din `index.html` (RO și RU).
- **După ce schimbați un fișier din `assets/`** (stiluri, scripturi, iconițe, coduri QR): puneți data zilei la `versiune:` în `_config.yml`. Toate paginile o citesc de acolo; altfel, browserele care au vizitat site-ul în ultimele 10 minute pot combina pagina nouă cu stilurile vechi. Fișierele din `data/` se verifică la fiecare vizită și nu au nevoie de asta.
- **O adunare nouă:** un bloc nou la începutul lui `_data/adunari.json` (`stare`: `pregatire`, `vot` sau `incheiata`); după vot, `stare: incheiata`, `rezumat` și `legaturi` spre rezultate. În timpul unui vot, `data/vot.json` primește de două ori pe săptămână numărul de buletine predate și data (`"actualizat": "2027-02-20"`).
- **Meniul** de sus: `_data/meniu.json` (adresa, iconița, textul RO și RU; `scurt` = eticheta scurtă din rândul unic al antetului și din bara de jos; `"jos": false` = nu apare în bara de jos de pe telefon: Bani și Avarii; pentru Avarii, prima pagină are pe telefon butonul roșu „Avarii: numere de urgență”). **Data „Pagina actualizată la”** de jos: `actualizat:` în front matter-ul paginii.
- **Stadiul unui document** (proiect, adoptat, în vigoare, înlocuit): numai în front matter-ul lui, nicăieri altundeva. Un document adoptat nu se rescrie: versiunea nouă este o pagină nouă, iar cea veche primește `stare: inlocuit` și `inlocuit_de:`.
- **Legături în rusă:** adăugați `?lang=ru` la orice adresă (de exemplu `https://apc-deleanu3.github.io/?lang=ru#viber`), ca pagina să se deschidă în rusă; butonul „Trimiteți invitația” o adaugă singur.
- **Politica de securitate** (`_includes/csp.html`): browserul încarcă numai fișiere de pe acest site. Singurul script scris direct în pagină este cel din `_includes/cap.html`; dacă îl schimbați, schimbați și amprenta `sha256-…` din `csp.html` (previzualizarea spune care este). O pagină care trimite date în altă parte o declară în front matter (`csp_connect`, ca `contact.html`).
- **De completat:** ce lipsește încă se notează pentru noi, nu pentru cititori: `{% comment %}DE COMPLETAT (intern, nu apare pe site): …{% endcomment %}` în pagină, `# DE COMPLETAT (intern): …` în front matter, `note_interne` în `_data/*.json`. Cititorul vede un text neutru („se anunță…”) sau nimic. Caseta galbenă `<span class="ph">[…]</span>` se folosește numai cât lucrați la previzualizare.
- **Înainte de publicare:** `python _preview/construieste.py` și apoi `python _verificari/fara-ciorne.py` și `python _verificari/legaturi.py` (toate legăturile interne și ancorele #). Verificarea iese cu eroare dacă pe vreo pagină a rămas o casetă `class="ph"`, un cod intern al planului (D02, P27, B4…), un rol de lucru (jurist-apc, redactor-documente), o cale din repo (`_data/…`) sau o notă de lucru. Previzualizarea afișează aceleași constatări ca avertisment.

## Reguli pentru acest repo (public)

Nu adăugați nume, telefoane, numere de apartament legate de persoane sau datorii individuale, date bancare (IBAN), IDNO sau numere cadastrale.

Fontul Golos Text (licență SIL OFL, `assets/fonturi/OFL.txt`) este găzduit chiar pe site, în `assets/fonturi/` (fără Google Fonts), ca adresa IP a vizitatorilor să nu ajungă la terți. Nu adăugați scripturi, fonturi sau imagini încărcate de pe alte site-uri.

**Singura excepție** (6 octombrie 2026): formularul din `contact.html` (fost `sugestii.html`, care acum trimite doar acolo) trimite mesajul la `script.google.com` numai când vizitatorul apasă „Trimiteți mesajul” (răspunsul vine prin `script.googleusercontent.com`, tot de la Google). Pagina nu încarcă nimic de la Google; nicio altă pagină nu face cereri către alte site-uri.

## Previzualizare locală

Înainte de publicare, site-ul se poate vedea pe calculator exact cum îl construiește GitHub Pages: `jekyll serve` (dacă Ruby și Jekyll sunt instalate), apoi http://localhost:4000/. Fără Jekyll se poate folosi un constructor local care nu intră în git (`_preview/`, exclus prin `.git/info/exclude`).

## Publicare

Settings → Pages → Source: *Deploy from a branch* → `main` / `(root)`. Adresa este `https://apc-deleanu3.github.io/`.
