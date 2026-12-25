// Kursy białymi. Format wiersza: ruch, spacja, dlaczego. Objaśnienia napisane ręcznie, ruchy sprawdza silnik w testach.
import { kurs, w } from './format.ts'

export const KURSY_BIALE = [
  kurs('hiszpanska', 'Partia hiszpańska', 'w', 'e4', '1.e4 e5 2.Nf3 Nc6 3.Bb5', [
    'Naciskaj skoczka c6, obrońcę pionka e5.', 'Roszada, potem Re1, c3 i d4.', 'Goniec z b5 wraca przez a4 na b3 albo c2: szkoda go wymieniać bez powodu.',
  ], [
    w('hi-zamknieta', 'Główna linia', 'gdy czarne grają 3...a6 i 4...Nf6', `
e4 Bierzesz centrum i otwierasz gońca oraz hetmana.
e5 Czarne odpowiadają tym samym.
Nf3 Atakujesz e5.
Nc6 Skoczek broni e5.
Bb5 Naciskasz obrońcę pionka e5.
a6 Czarne pytają gońca, co dalej.
Ba4 Utrzymujesz nacisk na c6.
Nf6 Czarne atakują e4.
O-O Nie musisz bronić e4 od razu, bo po biciu wieża i centrum dają Ci grę.
Be7 Czarne szykują roszadę.
Re1 Teraz e4 jest bronione i naprawdę grozi Bxc6 z biciem e5.
b5 Czarne odpędzają gońca.
Bb3 Goniec celuje w f7.
d6 Czarne wzmacniają e5.
c3 Przygotowujesz d4 i pole c2 dla gońca.
O-O Obie strony są gotowe do gry w środku.`),
    w('hi-berlinska', 'Obrona berlińska', 'gdy czarne grają 3...Nf6', `
e4 Centrum.
e5 Czarne też biorą centrum.
Nf3 Atak na e5.
Nc6 Obrona e5.
Bb5 Nacisk na skoczka.
Nf6 Czarne od razu kontratakują e4.
d3 Spokojna obrona e4. Unikasz końcówki bez hetmanów, do której dążą czarne.
Bc5 Goniec celuje w f2.
c3 Szykujesz d4.
O-O Czarne chowają króla.
O-O Ty też.
d6 Czarne bronią e5.
Nbd2 Skoczek pójdzie przez f1 na g3, bliżej króla czarnych.`),
    w('hi-wymienna', 'Wariant wymienny', 'prosty plan: psujesz pionki czarnych', `
e4 Centrum.
e5 Odpowiedź w centrum.
Nf3 Atak na e5.
Nc6 Obrona e5.
Bb5 Nacisk na skoczka.
a6 Pytanie do gońca.
Bxc6 Oddajesz gońca za skoczka, ale czarne dostają zdwojone pionki c.
dxc6 Odbicie w stronę hetmana otwiera gońca c8.
O-O Teraz grozi Nxe5, bo e4 jest bezpieczny.
f6 Czarne solidnie bronią e5.
d4 Otwierasz centrum, zanim czarne się rozwiną.
exd4 Czarne wymieniają.
Nxd4 Skoczek staje w środku. Masz zdrowszą strukturę pionków na końcówkę.`),
  ]),

  kurs('szkocka', 'Partia szkocka', 'w', 'e4', '1.e4 e5 2.Nf3 Nc6 3.d4', [
    'Otwórz centrum już w trzecim ruchu.', 'Rozwijaj figury szybciej niż rywal: w otwartej pozycji liczy się tempo.', 'Po exd4 odbij skoczkiem i trzymaj go w centrum.',
  ], [
    w('sz-klasyczna', 'Szkocka z gońcem', 'gdy czarne grają 4...Bc5', `
e4 Centrum.
e5 Centrum czarnych.
Nf3 Atak na e5.
Nc6 Obrona e5.
d4 Od razu otwierasz grę.
exd4 Czarne biorą, bo inaczej stracą centrum.
Nxd4 Skoczek w środku planszy.
Bc5 Czarne atakują skoczka.
Be3 Bronisz go i przy okazji grozisz Nxc6 z odkrytym atakiem na gońca.
Qf6 Trzeci atak na d4.
c3 Solidnie podpierasz skoczka.
Nge7 Czarne kończą rozwój skoczków.
Bc4 Goniec na aktywnym polu, blisko roszady.`),
    w('sz-mieses', 'Szkocka ze skoczkiem', 'gdy czarne grają 4...Nf6', `
e4 Centrum.
e5 Centrum czarnych.
Nf3 Atak na e5.
Nc6 Obrona e5.
d4 Otwarcie centrum.
exd4 Wymiana.
Nxd4 Skoczek w centrum.
Nf6 Czarne atakują e4.
Nxc6 Wymieniasz, żeby skoczek f6 nie miał spokoju.
bxc6 Czarne wzmacniają środek pionkiem.
e5 Przepędzasz skoczka z tempem.
Qe7 Czarne wiążą pionka e5.
Qe2 Bronisz e5 i zdejmujesz związanie.
Nd5 Skoczek ucieka do środka.
c4 Znów go atakujesz i zajmujesz przestrzeń.`),
  ]),

  kurs('wiedenska', 'Partia wiedeńska i gambit wiedeński', 'w', 'gambity', '1.e4 e5 2.Nc3', [
    'Skoczek c3 broni e4, więc możesz śmiało zagrać f4.', 'Po f4 otwierasz linię f dla wieży.', 'Jeśli czarne biorą na f4, idź e5 i przepędź skoczka.',
  ], [
    w('wi-gambit', 'Gambit wiedeński: 3...d5', 'najlepsza odpowiedź czarnych', `
e4 Centrum.
e5 Centrum czarnych.
Nc3 Bronisz e4 i szykujesz f4.
Nf6 Naturalny rozwój.
f4 Gambit: atakujesz e5 i chcesz otworzyć linię f.
d5 Czarne odpowiadają uderzeniem w centrum.
fxe5 Bierzesz pionka.
Nxe4 Czarne odzyskują go od razu.
Nf3 Rozwijasz się i nie boisz się skoczka na e4.
Be7 Czarne szykują roszadę.
d4 Budujesz centrum i otwierasz gońca c1.
O-O Król czarnych schowany.
Bd3 Atakujesz skoczka e4 i celujesz w h7.`),
    w('wi-przyjety', 'Gambit przyjęty: 3...exf4', 'częsty błąd rywali', `
e4 Centrum.
e5 Centrum czarnych.
Nc3 Obrona e4.
Nf6 Rozwój.
f4 Gambit.
exf4 Czarne biorą pionka i wpadają w kłopoty.
e5 Skoczek f6 nie ma dobrego pola.
Ng8 Smutna konieczność: skoczek wraca do domu.
Nf3 Blokujesz szacha z h4 i rozwijasz się. Masz już dwa tempa przewagi.
d6 Czarne próbują rozbić e5.
d4 Umacniasz środek i odkrywasz atak gońca na f4.
dxe5 Wymiana.
Qe2 Związujesz pionka e5 z królem i szykujesz odbicie.`),
    w('wi-d6', 'Spokojna obrona: 3...d6', 'gdy czarne bronią e5', `
e4 Centrum.
e5 Centrum czarnych.
Nc3 Obrona e4.
Nf6 Rozwój.
f4 Gambit.
d6 Czarne trzymają e5 kosztem gońca f8.
Nf3 Dokładasz atak na e5.
Nc6 Czarne dokładają obrońcę.
Bb5 Wiążesz tego obrońcę z królem.
Bd7 Czarne zdejmują związanie.
d3 Bronisz e4 i otwierasz gońca c1.
Be7 Czarne szykują roszadę.
Bxc6 Zabierasz obrońcę pionka e5, który atakujesz już dwa razy.`),
    w('wi-nc6', 'Wiedeńska z gońcem: 2...Nc6', 'gdy czarne nie grają Nf6', `
e4 Centrum.
e5 Centrum czarnych.
Nc3 Obrona e4.
Nc6 Czarne bronią e5.
Bc4 Goniec na przekątnej do f7.
Nf6 Rozwój.
d3 Solidnie bronisz e4 i otwierasz drugiego gońca.
Bc5 Czarne symetrycznie celują w f2.
Bg5 Wiążesz skoczka z hetmanem.
h6 Czarne pytają gońca.
Bh4 Utrzymujesz związanie.
d6 Czarne otwierają gońca c8.
Na4 Skoczek poluje na silnego gońca c5.`),
  ]),

  kurs('krolewski', 'Gambit królewski', 'w', 'gambity', '1.e4 e5 2.f4', [
    'Oddajesz pionka f, żeby mieć centrum i linię f.', 'Graj szybko: Nf3, Bc4, d4, roszada.', 'Uważaj na własnego króla: pole f2 jest osłabione.',
  ], [
    w('gk-g5', 'Przyjęty: 3...g5', 'czarne trzymają pionka', `
e4 Centrum.
e5 Centrum czarnych.
f4 Gambit: chcesz odciągnąć pionka e5.
exf4 Czarne przyjmują.
Nf3 Najważniejszy ruch: zabierasz hetmanowi szacha z h4.
g5 Czarne bronią f4.
h4 Rozbijasz łańcuch pionków, zanim się umocni.
g4 Pionek atakuje skoczka.
Ne5 Skoczek wchodzi do środka i atakuje g4 oraz f7.
Nf6 Czarne bronią g4 i atakują e4.
Bc4 Celujesz w f7.
d5 Czarne zasłaniają przekątną.
exd5 Bierzesz pionka.
Bd6 Czarne atakują skoczka.
d4 Podpierasz skoczka i atakujesz f4 gońcem.`, 'ryzyko'),
    w('gk-d5', 'Przyjęty: 3...d5', 'nowoczesna obrona', `
e4 Centrum.
e5 Centrum czarnych.
f4 Gambit.
exf4 Przyjęty.
Nf3 Pilnujesz pola h4.
d5 Czarne oddają pionka za rozwój.
exd5 Bierzesz.
Nf6 Skoczek atakuje d5.
Bc4 Bronisz d5 i rozwijasz gońca.
Nxd5 Czarne odzyskują pionka.
O-O Król bezpieczny, wieża na linii f.
Be7 Czarne szykują roszadę.
Bxd5 Wymieniasz mocnego skoczka.
Qxd5 Odbicie hetmanem.
Nc3 Zyskujesz tempo na hetmanie.`, 'ryzyko'),
    w('gk-bc5', 'Odrzucony: 2...Bc5', 'gdy czarne nie biorą', `
e4 Centrum.
e5 Centrum czarnych.
f4 Gambit.
Bc5 Goniec blokuje Ci roszadę. Teraz fxe5 przegrywa przez Qh4+.
Nf3 Pilnujesz h4 i dopiero teraz naprawdę grozisz fxe5.
d6 Czarne bronią e5.
c3 Szykujesz d4, żeby przepędzić gońca.
Nf6 Czarne atakują e4.
d4 Zajmujesz centrum z tempem.
exd4 Wymiana.
cxd4 Masz szerokie centrum pionkowe.
Bb4+ Szach zyskuje czas.
Bd2 Zasłaniasz i proponujesz wymianę.`, 'ryzyko'),
    w('gk-falkbeer', 'Kontrgambit Falkbeera: 2...d5', 'czarne odpowiadają gambitem', `
e4 Centrum.
e5 Centrum czarnych.
f4 Gambit.
d5 Kontrgambit: czarne walczą o inicjatywę.
exd5 Bierz tym pionkiem. Po fxe5 Qh4+ masz kłopoty.
exf4 Czarne biorą na f4.
Nf3 Blokujesz szacha na h4.
Nf6 Atak na d5.
Bc4 Bronisz d5 i rozwijasz się.
Nxd5 Czarne odzyskują pionka.
O-O Król znika z niebezpiecznej linii e.`, 'ryzyko'),
  ]),

  kurs('evans', 'Gambit Evansa', 'w', 'gambity', '1.e4 e5 2.Nf3 Nc6 3.Bc4 Bc5 4.b4', [
    'Oddajesz pionka b, żeby z tempem zagrać c3 i d4.', 'Nie odzyskuj pionków na siłę: ważniejsze są figury i linie.', 'Hetman na b3 i goniec c4 razem atakują f7.',
  ], [
    w('ev-ba5', 'Przyjęty: 5...Ba5', 'najczęstszy odwrót', `
e4 Centrum.
e5 Centrum czarnych.
Nf3 Atak na e5.
Nc6 Obrona.
Bc4 Goniec celuje w f7.
Bc5 Goniec czarnych celuje w f2.
b4 Gambit: odciągasz gońca z ważnej przekątnej.
Bxb4 Czarne przyjmują.
c3 Atakujesz gońca i szykujesz d4.
Ba5 Goniec trzyma związanie pionka c3.
d4 O to chodziło: masz centrum z tempem.
exd4 Czarne biorą.
O-O Rozwój jest wart więcej niż pionek.
Nge7 Czarne ostrożnie szykują roszadę.
cxd4 Odbudowujesz szerokie centrum.
d5 Czarne muszą uderzyć w środek.
exd5 Otwierasz linię e dla wieży.
Nxd5 Odbicie.`),
    w('ev-be7', 'Przyjęty: 5...Be7', 'spokojna obrona', `
e4 Centrum.
e5 Centrum czarnych.
Nf3 Atak na e5.
Nc6 Obrona.
Bc4 Atak na f7.
Bc5 Lustrzany goniec.
b4 Gambit.
Bxb4 Przyjęty.
c3 Tempo na gońcu.
Be7 Goniec wraca bronić króla.
d4 Centrum.
Na5 Skoczek chce zabrać gońca c4.
Be2 Goniec odchodzi, a skoczek zostaje na brzegu.
exd4 Wymiana.
Qxd4 Hetman wchodzi z podwójnym celem: a5 i g7.
Nf6 Czarne zasłaniają g7 rozwojem.
e5 Gonisz skoczka.`),
    w('ev-bb6', 'Odrzucony: 4...Bb6', 'gdy czarne nie biorą', `
e4 Centrum.
e5 Centrum czarnych.
Nf3 Atak na e5.
Nc6 Obrona.
Bc4 Atak na f7.
Bc5 Lustrzany goniec.
b4 Gambit.
Bb6 Czarne odmawiają.
a4 Grozisz a5 i uwięzieniem gońca.
a6 Czarne robią mu pole a7.
c3 Szykujesz d4.
Nf6 Atak na e4.
d3 Bronisz e4. Masz darmową przestrzeń na skrzydle hetmańskim.`),
  ]),

  kurs('dunski', 'Gambit duński', 'w', 'gambity', '1.e4 e5 2.d4 exd4 3.c3', [
    'Oddajesz jednego lub dwa pionki za dwa gońce wycelowane w króla.', 'Rozwijaj się błyskawicznie: Nf3, Nc3, roszada.', 'To gambit ryzykowny: przy dobrej obronie czarne są bezpieczne.',
  ], [
    w('du-przyjety', 'Przyjęty z 5...d5', 'dobra obrona czarnych', `
e4 Centrum.
e5 Centrum czarnych.
d4 Otwierasz środek od razu.
exd4 Czarne biorą.
c3 Gambit: proponujesz pionka za rozwój.
dxc3 Przyjęty.
Bc4 Oddajesz jeszcze jednego pionka. Liczy się czas.
cxb2 Czarne biorą drugi raz.
Bxb2 Dwa gońce patrzą na skrzydło królewskie.
d5 Czarne oddają pionka, żeby otworzyć figury.
Bxd5 Bierzesz i dalej celujesz w f7.
Nf6 Rozwój z atakiem na gońca.
Bxf7+ Sztuczka: król musi bić.
Kxf7 Król odciągnięty od hetmana.
Qxd8 Zdobywasz hetmana...
Bb4+ ...ale czarne odzyskują go szachem.
Qd2 Oddajesz hetmana na dobrych warunkach.
Bxd2+ Bicie.
Nxd2 Materiał jest równy i gra się końcówkę.`, 'ryzyko'),
    w('du-odrzucony', 'Odrzucony: 3...d5', 'gdy czarne nie biorą', `
e4 Centrum.
e5 Centrum czarnych.
d4 Otwarcie środka.
exd4 Bicie.
c3 Gambit.
d5 Najpewniejsza odpowiedź: czarne oddają pionka od razu.
exd5 Bierzesz.
Qxd5 Hetman wychodzi do środka.
cxd4 Masz pionka w centrum i cel do ataku: hetmana.
Nc6 Nacisk na d4.
Nf3 Bronisz d4.
Bg4 Związanie obrońcy.
Be2 Zdejmujesz związanie.
Bb4+ Szach.
Nc3 Zasłaniasz i atakujesz hetmana.`),
  ]),

  kurs('londyn', 'System londyński', 'w', 'd4', '1.d4 i 2.Bf4', [
    'Niemal zawsze to samo ustawienie: d4, Bf4, e3, Nf3, c3, Nbd2, Bd3.', 'Goniec wychodzi na f4 przed ruchem e3.', 'Skoczek na e5 i atak na króla albo spokojny ruch e4.',
  ], [
    w('lo-glowna', 'Przeciw d5 i e6', 'najczęstsze ustawienie', `
d4 Zajmujesz centrum.
d5 Czarne nie wpuszczają Cię na e4.
Bf4 Goniec wychodzi, zanim zamkniesz go ruchem e3.
Nf6 Rozwój.
e3 Podpierasz d4 i otwierasz gońca f1.
e6 Czarne otwierają gońca f8.
Nf3 Rozwój i kontrola e5.
Bd6 Czarne proponują wymianę gońców.
Bg3 Pozwalasz bić: odbijesz pionkiem h i otworzysz wieżę.
O-O Roszada.
Bd3 Goniec celuje w h7.
c5 Czarne atakują d4.
c3 Trzymasz centrum.
Nc6 Drugi atak na d4.
Nbd2 Kończysz ustawienie. Teraz Ne5 albo e4.`),
    w('lo-c5', 'Przeciw szybkiemu c5 i Qb6', 'najbardziej kłopotliwe dla białych', `
d4 Centrum.
d5 Centrum czarnych.
Bf4 Goniec na zewnątrz.
c5 Czarne od razu atakują d4.
e3 Podpierasz d4.
Nc6 Nacisk na d4.
Nf3 Obrona d4.
Nf6 Rozwój.
Nbd2 Rozwijasz skoczka i zostawiasz pionkowi pole c3.
Qb6 Hetman atakuje b2.
dxc5 Najlepsza reakcja: hetman musi zdecydować.
Qxb2 Czarne biorą pionka z ryzykiem.
Rb1 Hetman staje się celem.
Qc3 Ucieczka.
Bb5 Wiążesz skoczka i rozwijasz się z tempem.`),
    w('lo-krolewskoindyjska', 'Przeciw g6', 'gdy czarne grają jak w obronie królewsko-indyjskiej', `
d4 Centrum.
Nf6 Czarne czekają z pionkami.
Bf4 Twoje stałe ustawienie.
g6 Goniec pójdzie na g7.
e3 Podpora d4.
Bg7 Goniec na długiej przekątnej.
Nf3 Rozwój.
O-O Roszada.
Be2 Tu goniec stoi skromniej: h7 jest dobrze chronione.
d6 Czarne pilnują e5.
h3 Robisz gońcowi pole h2, gdy skoczek go zaatakuje.
c5 Atak na d4.
c3 Trzymasz centrum.`),
    w('lo-jobava', 'Londyn Jobavy', 'ostrzejsza wersja ze skoczkiem na c3', `
d4 Centrum.
d5 Centrum czarnych.
Nc3 Inaczej niż zwykle: skoczek staje przed pionkiem c.
Nf6 Kontrola e4.
Bf4 Goniec i skoczek razem patrzą na c7: grozi Nb5.
a6 Czarne zapobiegają Nb5.
e3 Otwierasz drugiego gońca.
e6 Czarne zamykają swojego gońca c8.
Nf3 Rozwój.
Bd6 Propozycja wymiany.
Bd3 Celujesz w h7.
O-O Roszada.
O-O Też roszada; dalej Ne5 i f4.`),
  ]),

  kurs('hetmanski', 'Gambit hetmański', 'w', 'd4', '1.d4 d5 2.c4', [
    'Pionkiem c atakujesz d5. To nie jest prawdziwa ofiara: pionka c4 łatwo odzyskać.', 'Rozwiń Nc3, Nf3, gońca i zrób roszadę.', 'Szukaj ruchu e4 albo gry na linii c.',
  ], [
    w('he-przyjety', 'Przyjęty: 2...dxc4', 'jak odzyskać pionka', `
d4 Centrum.
d5 Centrum czarnych.
c4 Atakujesz d5.
dxc4 Czarne biorą i oddają centrum.
Nf3 Najpierw powstrzymujesz e5.
Nf6 Czarne powstrzymują e4.
e3 Teraz goniec atakuje c4.
e6 Czarne wiedzą, że pionka nie utrzymają.
Bxc4 Odzyskujesz pionka z rozwojem.
c5 Atak na d4.
O-O Król bezpieczny.
a6 Szykuje b5.
Bb3 Goniec schodzi z drogi, zanim zostanie zaatakowany.`),
    w('he-pionek', 'Gdy czarne trzymają pionka: 3...b5', 'częsty błąd', `
d4 Centrum.
d5 Centrum czarnych.
c4 Atak na d5.
dxc4 Bicie.
e3 Goniec atakuje c4.
b5 Czarne próbują zatrzymać pionka.
a4 Rozbijasz podporę.
c6 Czarne wzmacniają b5.
axb5 Wymiana otwiera linię a.
cxb5 Teraz przekątna do a8 jest pusta.
Qf3 Atakujesz wieżę a8 i nie ma dobrej obrony.`),
    w('he-nieprzyjety', 'Nieprzyjęty: 2...e6', 'wariant wymienny', `
d4 Centrum.
d5 Centrum czarnych.
c4 Atak na d5.
e6 Solidna podpora.
Nc3 Drugi atak na d5.
Nf6 Druga obrona.
cxd5 Ustalasz strukturę. Plan będzie prosty.
exd5 Odbicie.
Bg5 Wiążesz skoczka.
Be7 Zdjęcie związania.
e3 Otwierasz gońca f1.
O-O Roszada.
Bd3 Goniec na h7.
Nbd7 Rozwój.
Qc2 Hetman i goniec razem patrzą na h7.
c6 Podpora d5.
Nge2 Zostawiasz f3 wolne, żeby zagrać f3 i e4.`),
    w('he-slowianska', 'Obrona słowiańska: 2...c6', 'gdy czarne bronią pionkiem c', `
d4 Centrum.
d5 Centrum czarnych.
c4 Atak na d5.
c6 Obrona, która nie zamyka gońca c8.
Nf3 Rozwój.
Nf6 Rozwój.
Nc3 Nacisk na d5.
dxc4 Czarne biorą i chcą zagrać b5.
a4 Nie pozwalasz na b5.
Bf5 Goniec wychodzi.
e3 Atakujesz c4.
e6 Podpora.
Bxc4 Odzyskujesz pionka.
Bb4 Związanie skoczka c3.
O-O Roszada; planem jest e4.`),
    w('he-albin', 'Kontrgambit Albina: 2...e5', 'pułapka, którą trzeba znać', `
d4 Centrum.
d5 Centrum czarnych.
c4 Atak na d5.
e5 Czarne oddają pionka.
dxe5 Bierzesz.
d4 Pionek wbija się w Twoją pozycję. Nie graj teraz e3: po dxe3 i Bb4+ wpadasz w pułapkę.
Nf3 Spokojnie atakujesz d4.
Nc6 Obrona d4.
g3 Goniec pójdzie na g2.
Be6 Atak na c4.
Nbd2 Bronisz c4.
Qd7 Czarne szykują długą roszadę.
Bg2 Goniec na długiej przekątnej patrzy na skrzydło, gdzie schowa się król.`),
  ]),

  kurs('sycylijska-biale', 'Gambit Smitha-Morry', 'w', 'gambity', '1.e4 c5 2.d4 cxd4 3.c3', [
    'Oddajesz pionka za otwarte linie c i d.', 'Nc3, Nf3, Bc4, roszada, potem wieże na c1 i d1.', 'Spokojna odpowiedź na sycylijską (Alapin, 2.c3) jest w kursie „Przeciw innym obronom”.',
  ], [
    w('sy-morra', 'Smith-Morra przyjęty', 'aktywna gra za pionka', `
e4 Centrum.
c5 Czarne walczą o d4 z boku.
d4 Otwierasz środek.
cxd4 Bicie.
c3 Gambit.
dxc3 Przyjęty.
Nxc3 Skoczek stoi idealnie, a linie c i d są otwarte.
Nc6 Rozwój.
Nf3 Rozwój.
d6 Czarne pilnują e5.
Bc4 Goniec na f7.
e6 Czarne zasłaniają przekątną.
O-O Roszada.
Nf6 Rozwój.
Qe2 Zwalniasz d1 dla wieży, która naciśnie d6.
Be7 Czarne szykują roszadę.
Rd1 Wieża naprzeciw hetmana. Grozi e5.`, 'ryzyko'),
    w('sy-morra-nie', 'Smith-Morra odrzucony: 3...Nf6', 'najlepsza odmowa', `
e4 Centrum.
c5 Obrona sycylijska.
d4 Otwarcie.
cxd4 Bicie.
c3 Gambit.
Nf6 Zamiast brać czarne atakują e4.
e5 Gonisz skoczka.
Nd5 Skoczek w środku.
Nf3 Rozwój, d4 nie ucieknie.
Nc6 Rozwój.
cxd4 Odzyskujesz pionka i masz centrum.
d6 Atak na e5.
Bc4 Atak na skoczka d5.`),
  ]),

  kurs('inne-obrony', 'Przeciw innym obronom po 1.e4', 'w', 'e4', 'Sycylijska, francuska, Caro-Kann, skandynawska, Pirc, Philidor', [
    'Zajmuj centrum pionkami e4 i d4, gdy rywal na to pozwala.', 'Rozwijaj figury na naturalne pola i rób roszadę.', 'Gdy hetman rywala wyjdzie za wcześnie, atakuj go rozwojem.',
  ], [
    w('sy-alapin-d5', 'Alapin: 2...d5', 'spokojna alternatywa', `
e4 Centrum.
c5 Obrona sycylijska.
c3 Szykujesz d4 z podparciem.
d5 Czarne od razu uderzają.
exd5 Bierzesz.
Qxd5 Hetman wychodzi, ale nie możesz go zaatakować skoczkiem z c3.
d4 Centrum.
Nf6 Rozwój.
Nf3 Rozwój.
e6 Otwarcie gońca f8.
Bd3 Goniec na h7.
Nc6 Nacisk na d4.
O-O Roszada.`),
    w('sy-alapin-nf6', 'Alapin: 2...Nf6', 'gdy czarne atakują e4', `
e4 Centrum.
c5 Obrona sycylijska.
c3 Przygotowanie d4.
Nf6 Atak na e4.
e5 Pionek idzie naprzód z tempem.
Nd5 Skoczek w środku.
d4 Centrum.
cxd4 Bicie.
Nf3 Rozwój przed odbiciem.
Nc6 Rozwój.
cxd4 Odbicie.
d6 Atak na e5.
Bc4 Rozwój z atakiem na d5.
Nb6 Skoczek ucieka i atakuje gońca.
Bb5 Goniec wiąże skoczka c6.`),
    w('in-francuska', 'Obrona francuska', '1...e6, wariant z e5', `
e4 Centrum.
e6 Czarne szykują d5.
d4 Drugi pionek w centrum.
d5 Atak na e4.
e5 Zamykasz środek i zabierasz przestrzeń na skrzydle królewskim.
c5 Czarne atakują podstawę łańcucha.
c3 Wzmacniasz d4.
Nc6 Drugi atak na d4.
Nf3 Obrona d4.
Qb6 Trzeci atak na d4 i nacisk na b2.
a3 Szykujesz b4, żeby zyskać miejsce i rozładować nacisk.
c4 Czarne powstrzymują b4.
Nbd2 Szykujesz rozbicie pionków ruchem b3.`),
    w('in-caro', 'Obrona Caro-Kann', '1...c6, wariant z e5', `
e4 Centrum.
c6 Czarne szykują d5.
d4 Centrum.
d5 Atak na e4.
e5 Zabierasz przestrzeń.
Bf5 Goniec wychodzi przed łańcuch pionków.
Nf3 Spokojny rozwój.
e6 Podpora d5.
Be2 Szykujesz roszadę.
c5 Atak na d4.
Be3 Bronisz d4 rozwojem.
Nd7 Rozwój.
O-O Król bezpieczny. Dalej c4 albo a3.`),
    w('in-skandynawska', 'Obrona skandynawska', '1...d5 2.exd5 Qxd5', `
e4 Centrum.
d5 Czarne od razu atakują e4.
exd5 Bierzesz.
Qxd5 Hetman wychodzi za wcześnie.
Nc3 Rozwijasz się i zyskujesz tempo na hetmanie.
Qa5 Najczęstszy odwrót.
d4 Centrum.
Nf6 Rozwój.
Nf3 Rozwój.
c6 Hetman dostaje drogę odwrotu.
Bc4 Goniec na aktywnym polu.
Bf5 Rozwój.
Bd2 Goniec staje za skoczkiem i straszy hetmana odkrytym atakiem.
e6 Podpora.
Qe2 Szykujesz długą roszadę i d5.`),
    w('in-skandynawska-nf6', 'Skandynawska ze skoczkiem', '1...d5 2.exd5 Nf6', `
e4 Centrum.
d5 Atak na e4.
exd5 Bierzesz.
Nf6 Czarne chcą odbić skoczkiem.
d4 Nie trzymasz się pionka, bierzesz centrum.
Nxd5 Odbicie.
Nf3 Rozwój.
g6 Goniec pójdzie na g7.
c4 Przepędzasz skoczka.
Nb6 Odwrót.
Nc3 Masz centrum i swobodny rozwój.`),
    w('in-pirc', 'Obrona Pirca', '1...d6 i g6', `
e4 Centrum.
d6 Czarne oddają centrum i czekają.
d4 Bierzesz je w całości.
Nf6 Atak na e4.
Nc3 Obrona e4.
g6 Goniec na g7.
f4 Najambitniejszy plan: trzy pionki w centrum.
Bg7 Goniec na długiej przekątnej.
Nf3 Rozwój.
O-O Roszada.
Bd3 Goniec na h7, blisko roszady.
Nc6 Nacisk na d4.
O-O Roszada; planem jest e5.`),
    w('in-philidor', 'Obrona Philidora', '1...e5 2.Nf3 d6', `
e4 Centrum.
e5 Centrum czarnych.
Nf3 Atak na e5.
d6 Obrona, która zamyka gońca f8.
d4 Od razu otwierasz środek.
exd4 Czarne wymieniają.
Nxd4 Skoczek w centrum.
Nf6 Atak na e4.
Nc3 Obrona e4.
Be7 Szykuje roszadę.
Bf4 Aktywny goniec, wolna droga do długiej roszady.
O-O Roszada.
Qd2 Szykujesz O-O-O i atak pionkami g i h.`),
  ]),
]
