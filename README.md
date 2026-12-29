# Trener szachowy

Nauka szachów w przeglądarce, wszystko liczy się na Twoim urządzeniu: https://ewwx1.github.io/trener-szachowy-web/

Postępy są w pamięci przeglądarki. Przeniesienie z innego adresu lub urządzenia: menu → „Zapisz kopię postępów”, potem „Wczytaj kopię”.

Nowa wersja na stronę: `node scripts/publikuj.ts` (po zatwierdzeniu zmian w git).
- **Nauka**: plan na ok. 30 minut. Dzień A: powtórki błędów, „Co mi grozi?”, otwarcia z pamięci, „Co tu zagrać?”, końcówka z botem (9 pozycji sprawdzonych Stockfishem, `src/logika/koncowki.ts`). Dzień B: otwarcie, partia 10+0 z rutyną na ekranie, poprawa błędów z niej. Postęp: ranking blitz i grube błędy na 100 ruchów z partii chess.com. Test w przeglądarce: `node testy/plan-przegladarka.ts`.
- **Końcówki**: osobny dział z 17 pozycjami (na wygraną, na remis, rozwinięte), gra z Maia-3, ocena każdego ruchu.
- **Gra z botem** Maia-3 z oceną każdego ruchu, cofaniem, wznawianiem i podpowiedziami. Przy błędzie aplikacja mówi słowami, co popsuł ruch i co dawał lepszy.
- **Partie z chess.com**: na stronie głównej wpisujesz nick i pobierasz do 10 ostatnich partii rapid i blitz. Silnik ocenia Twoje ruchy (ok. 2-3 s na ruch, gdy strona główna jest otwarta), błędy trafiają do „Moich błędów”. Tylko publiczne API chess.com, bez logowania.
- **Ze znajomym przez kod** (na telefonie i komputerze): jedna osoba klika „Utwórz kod”, druga go wpisuje. Obaj widzą oceny wszystkich ruchów; wskazówki i cofania nie ma. Czat, propozycja remisu, +15 s dla rywala, rewanż ze zmianą kolorów, powrót do gry po zamknięciu strony. Ruchy idą zaszyfrowane przez publiczne serwery MQTT (broker.emqx.io, broker.hivemq.com; bez kont i bez gwarancji działania).
- **W partii**: niedokładność jest tylko podkreślona (bot czeka po błędzie, grubym błędzie i przeoczeniu), przewijanie ruchów wstecz (← →), obracanie planszy (x), remis, przerwanie przed pierwszym ruchem.
- **chess_v2** (tylko ze znajomym, „Utwórz kod do chess_v2”): każda strona ma inną ukrytą postać (człowiek, niedźwiedź, baran albo krokodyl) w przebraniu skoczka lub gońca i pionka, który naprawdę jest hetmanem. Pionek może awansować także na te postacie. Własne zasady w `src/logika/chess2.ts`, bez ocen ruchów, bo Stockfish ich nie zna. Ukrycie działa w interfejsie: kto grzebie w kodzie strony, może je podejrzeć. Test dwóch graczy: `node testy/chess2-przegladarka.ts`.
- **Partia bez podpowiedzi** (wybór w menu): bez ocen, wskazówek i cofania. Oceny i błędy pojawiają się po partii.
- **Debiuty**: osobne zakładki „Otwarcia” i „Gambity”. Na liście otwarć są 3 białymi i 4 czarnymi (z obroną królewsko-indyjską) (reszta jest w „Schowanych” i można ją przywrócić), gambity bez limitu, w tym Gambit Halloween. Do tego baza 3865 nazwanych linii z wyszukiwarką. Każdą linię można przejść krok po kroku i odtworzyć z pamięci.
- **Zadania**: taktyka dopasowana do rankingu (Glicko-2), bez limitu. Tryb „Pod moje błędy” daje ok. 70% zadań z motywów, na których ostatnio się mylisz, reszta jest zwykła.
- **Start**: klik w nazwę aplikacji otwiera karty wszystkich działów.
- **Nauka debiutu**: grasz tylko swoje ruchy, rywal odpowiada sam.
- **Moje błędy**: słabe ruchy z partii wracają jako mini puzzle. Od pozycji sprzed błędu grasz do 5 ruchów (spokojne ruchy, w których jest kilka równie dobrych, przewijają się same, a gdy dalej nic nie ma, puzzle się kończy), rywal broni się najlepszym ruchem silnika, zalicza się każdy ruch tracący mniej niż 0,05 szansy. Gdy nie ma zaległych, można ćwiczyć wszystkie od nowa.
- **Teoria po partii**: aplikacja pokazuje, kto i którym ruchem zszedł z teorii debiutu. Twoje zejście wraca w „Moich błędach” z pytaniem o ruch z teorii.

- **Podsumowanie** po partii: szacowane Elo, dokładność, lista miejsc na lepszy ruch i przegląd strzałkami ← →.

Klawiatura: ← → przewijają ruchy (także w debiutach, zadaniach i „Moich błędach”), ↑ ↓ skaczą na początek i koniec, K Q R B N P (albo K H W G S P) wybierają figurę, spacja następną taką samą, Esc odznacza, X obraca planszę w partii.

Prawy przycisk myszy rysuje strzałki i zaznacza pola, a przy zaplanowanych ruchach (premove) kasuje je. Dźwięki, tempo bota i wygląd planszy są w Ustawieniach.

## Uruchomienie
Dwuklik w skrót „Trener szachowy” na Pulpicie (albo w `Start.cmd`). Gra jest zawsze pod http://localhost:5173; okno, które się pojawi, musi zostać otwarte.

Ręcznie, przy pracy nad kodem:

    npm install
    npm run setup     # model Maia-3 (46 MB, sprawdza SHA-256), Stockfish, nazwy debiutów, zadania (pobiera ok. 310 MB)
    npm run dev       # http://localhost:5173

## Testy
    npm test                    # logika i oceny na prawdziwym Stockfishu (po npm run setup)
    npm run test:przegladarka   # buduje aplikację i przechodzi całą aplikację w Edge (KANAL=chrome dla Chrome)
    node testy/klawiatura-przegladarka.ts # skróty, strzałki i animacje
    node testy/znajomi-przegladarka.ts   # dwóch graczy przez prawdziwe serwery (potrzebuje internetu)

## Układ
- `src/logika/` zasady, oceny, partia, zapis (bez interfejsu)
- `src/silniki/` Stockfish i Maia-3 w Web Workerach
- `src/ui/` interfejs
- `src/dane/` kursy debiutowe z objaśnieniami (pisane ręcznie; `npm test` sprawdza je silnikiem)
- `dane/debiuty-dane.json` popularność debiutów i oceny silnika; `scripts/debiuty-dane.ts` tworzy ten plik od nowa
- `narzedzia/` skrypty Pythona do przygotowania danych na etapy 2 i 3 (jeszcze nieużywane); reszta projektu jest w TypeScript

## Zegar i analiza
- Zegar (1-20 minut, dodatek 0-60 s) stoi podczas oceny ruchu i decyzji po błędzie. Cofnięcie oddaje dodatek, nie zużyty czas.
- Bot liczy odpowiedź już podczas oceny Twojego ruchu. Od Twojego ruchu do jego odpowiedzi mija najwyżej ok. 8 s (tempo Spokojne) albo 4 s (Normalne).
- Czas myślenia bota wynika z tego, jak bardzo Maia-3 waha się między ruchami. Nie jest zmierzony na ludzkich partiach.
- „Pokaż dlaczego” otwiera boczną linię: grasz za obie strony, partia i lista błędów się nie zmieniają.

## Analiza partii i wygląd

- Po partii przycisk „Analiza partii” (dla starych partii „Analiza” na liście w menu): podsumowanie obu stron, wykres, potem przegląd ruch po ruchu.
- Strzałki ← → przewijają, ↑ ↓ skaczą na początek i koniec; to samo robią przyciski pod panelem.
- W każdej pozycji można zagrać własny wariant; „Bot odpowiada” włącza odpowiedzi Maia-3, „Zagraj stąd z botem” zaczyna z niej nową partię.
- Kafel „Analiza” w menu to swobodna tablica.
- Ocena ruchów bota jest liczona po partii tym samym sposobem co Twoich. Dokładność i podział na fazy to własne wzory aplikacji, nie chess.com.
- Wygląd strony (4 motywy) i kolor planszy (5) są w Ustawieniach.

Układ (od 23.12.2026): na szerokim ekranie po lewej stały pasek działów, w środku plansza, po prawej panel. Strona główna pokazuje na planszy
przerwaną partię, a gdy jej nie ma, pierwszy błąd z kolejki do poprawienia. Zasady wyglądu w `src/ui/styl.css`: odstępy co 4 px, promienie 4/8/12,
jeden kolor akcentu, bez poświat; napisy na kolorowych przyciskach mają kontrast co najmniej 4,5:1.
Jedna pozycja to jedna karta w „Moich błędach”; powtórzenie błędu w innej partii przywraca ją od razu.

## Czy bot gra jak człowiek (pomiar 22-23.12.2026)
400 partii ludzi z Lichess (240 na poziomie 1450, po 80 na 1100 i 1800), 26 928 pozycji. W każdej pozycji porównany ruch człowieka i ruch bota, ta sama ocena Stockfisha (60 tys. węzłów). Gruby błąd = strata co najmniej 20 pkt proc. szans.

| Elo Lichess | ludzie | bot przedtem | bot bez odcinania rzadkich ruchów |
|---|---|---|---|
| 1100 | 5,7% | 5,7% | 6,5% |
| 1450 | 5,1% | 4,5% | 5,1% |
| 1800 | 4,5% | 3,6% | 4,3% |

- Dlatego od 1450 bot nie odcina rzadkich ruchów, na 1100 odcina 5%, a pomiędzy przechodzi płynnie.
- Serie: na 1450 człowiek myli się (strata od 10 pkt) w 15% ruchów, a zaraz po własnym błędzie w 29%. Bot w tych samych pozycjach: 14% i 25%.
- Debiuty: ruchy sieci różniły się od ruchów ludzi średnio o 12 pkt proc., a dwa miesiące partii ludzi między sobą o 3. Teraz bot losuje je z częstością z ok. 976 tys. partii, gdy w pozycji jest co najmniej 30 partii z jego przedziału Elo.
- Kontrola, 120 całych partii poprawionego bota 1450 z samym sobą, do 30. ruchu: błędy (od 10 pkt) w 15,4% ruchów, u ludzi 15,4%; grube 6,4% i 6,0% (pozycje z szansą 10-90%).
- Nadal inaczej: partie ludzi bardziej różnią się między sobą liczbą błędów (rozrzut 1,6, u bota 1,1, gdzie 1 to czysty przypadek). Pomiar nie pokazał, skąd to się bierze: w pozycjach ludzi bot ma ten sam rozrzut co oni.
- Niezmierzone: czas myślenia bota i skala chess.com.
- Powtórzenie: `scripts/pobierz-partie.ts`, `statystyki-debiutow.ts`, `pomiar-debiutow.ts`, `pomiar-bota.ts`, `pomiar-wynik.ts`.

## Ocena ruchu: co jest przybliżeniem
- Progi i krzywa z sekcji 5 `KONTEKST.md`. 800 tys. węzłów na pozycję i 400 tys. na zagrany ruch. Limit czasu oceny: 3,5 s; przy zajętym komputerze silnik przerywa szybciej, więc ocena jest płytsza.
- "Najlepszy" tylko dla ruchu silnika albo równej surowej oceny. Inny ruch ze stratą 0 (skutek obcięcia do ±1000) to "Bardzo dobry".
- "Genialny": po ruchu rywal może wygrać co najmniej 2 punkty materiału, czego wcześniej nie mógł.
- "Świetny": pomija odbicia, wzięcie niebronionej figury i dawanie mata.
- "Przeoczenie": "pozycja nieprzegrana" znaczy szansa co najmniej 0,4.
- Książka: tylko pozycje z listy nazw debiutów.
- Teoria: nazwane linie Lichess i kursy. Polecany jest ruch z kursu, potem najczęściej grany; ruch ze stratą od 5 pkt proc. według silnika nie jest polecany. Zejście z teorii nie musi być błędem i aplikacja mówi, kiedy nie jest.

## Nauka i postępy
- Powtórki planuje FSRS. Liczy się pierwsze podejście; podpowiedź to pomyłka.
- Ranking zadań jest wewnętrzny (skala Lichess), nie odpowiada rankingowi chess.com.
- Procenty „ludzie grają” w debiucie pochodzą z partii Lichess (blitz i rapid, najbliższy przedział Elo, co najmniej 30 partii w pozycji). Dalej to prognoza modelu Maia-3.
- Postępy są w pamięci przeglądarki. W menu można zapisać i wczytać kopię.

## Baza debiutów
- Linie i nazwy: lichess-org/chess-openings. Popularność i wyniki: 163 426 partii blitz i rapid z września 2025, obaj gracze 1100-1799 w skali Lichess. Partia liczy się tylko pod swoją najdokładniejszą nazwą.
- Ocena linii: Stockfish, 200 tys. węzłów po ostatnim ruchu.
- Opisy ruchów w bazie powstają z pozycji na planszy i mówią tylko o faktach (co ruch atakuje, broni, otwiera). Objaśnienia planów są w kursach.
- W kursach uczony ruch traci mniej niż 0,05 szansy. Gambity oznaczone jako ryzykowne mogą tracić do 0,13.

## Elo za partię
- Maia-3 podaje, z jaką szansą człowiek o danym Elo zagrałby każdy z Twoich ruchów. Szacunek to Elo, które najlepiej pasuje do całej partii. Nie zależy od wyniku partii.
- Liczy się pierwszy wybór w każdej pozycji: ruch cofnięty tak, poprawka po cofnięciu i ruch po wskazówce nie.
- Strojone na 160 partiach z bazy Lichess, sprawdzone na 250 innych (Elo 600-2300): średnia pomyłka ok. 190 punktów w skali Lichess, a prawdziwe Elo mieści się w podanym zakresie w ok. 8 na 10 partii. Przeliczenie na chess.com dodaje kolejny błąd.
- Licznik w trakcie partii działa od 10. ruchu. Wtedy wie jeszcze mało i trzyma się średniej (1450 Lichess); z każdym ruchem zakres się zawęża.
- „Twój poziom” w menu łączy do 20 ostatnich skończonych partii. Na złożonych próbkach po 5 partii pomyłka spadała do ok. 90 punktów. To były partie różnych graczy o podobnym Elo, więc dla jednego gracza błąd może być większy.

## Zegar bota
- Bez zegara tempo bota wybierasz w Ustawieniach. Z zegarem bot wydaje czas jak człowiek (to przybliżenie, nie dane z partii) i w długiej partii 1+0 lub 3+0 może przekroczyć limit.

## Licencje
Kod tej aplikacji: AGPL-3.0 (plik LICENSE).
Zadania i nazwy debiutów: Lichess (CC0).
Stockfish (GPL-3.0) i Maia-3 (AGPL-3.0): udostępniając aplikację, udostępnij też kod źródłowy.
