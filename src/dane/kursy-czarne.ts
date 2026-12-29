// Kursy czarnymi i pułapki. Format wiersza: ruch, spacja, dlaczego. Objaśnienia napisane ręcznie, ruchy sprawdza silnik w testach.
import { kurs, w } from './format.ts'

export const KURSY_CZARNE = [
  kurs('e5-czarne', 'Klasyczne 1...e5', 'b', 'czarne', 'Grasz czarnymi przeciw 1.e4 i odpowiadasz tym samym', [
    'Broń e5 skoczkiem c6, potem Nf6, goniec i roszada.', 'Uderz d5, gdy tylko możesz to zrobić bezpiecznie.', 'Znaj odpowiedzi na gambity: tam najłatwiej szybko przegrać.',
  ], [
    w('e5-wloska', 'Przeciw włoskiej', 'gdy białe grają 3.Bc4', `
e4 Białe biorą centrum.
e5 Ty też.
Nf3 Atak na e5.
Nc6 Bronisz e5 rozwojem.
Bc4 Goniec celuje w f7.
Bc5 Twój goniec celuje w f2.
c3 Białe szykują d4.
Nf6 Atakujesz e4, więc białe nie mają czasu.
d3 Spokojna obrona e4.
d6 Bronisz e5 i otwierasz gońca c8.
O-O Roszada białych.
a6 Robisz gońcowi pole a7.
Re1 Podpora e4.
Ba7 Goniec chowa się przed d4 z tempem.
h3 Białe nie wpuszczają gońca na g4.
O-O Kończysz rozwój.`),
    w('e5-hiszpanska', 'Przeciw hiszpańskiej', 'gdy białe grają 3.Bb5', `
e4 Centrum.
e5 Centrum.
Nf3 Atak na e5.
Nc6 Obrona.
Bb5 Nacisk na skoczka.
a6 Pytasz gońca, co zamierza.
Ba4 Goniec zostaje.
Nf6 Atakujesz e4.
O-O Białe na razie nie bronią e4.
Be7 Spokojnie szykujesz roszadę.
Re1 Teraz e4 jest bronione i e5 zagrożone.
b5 Odpędzasz gońca, zanim zabierze skoczka.
Bb3 Goniec na f7.
d6 Wzmacniasz e5.
c3 Białe szykują d4.
O-O Król bezpieczny, pozycja solidna.`),
    w('e5-szkocka', 'Przeciw szkockiej', 'gdy białe grają 3.d4', `
e4 Centrum.
e5 Centrum.
Nf3 Atak na e5.
Nc6 Obrona.
d4 Otwarcie środka.
exd4 Bierzesz, bo inaczej stracisz pionka.
Nxd4 Skoczek w środku.
Nf6 Rozwój z atakiem na e4.
Nc3 Obrona e4.
Bb4 Wiążesz obrońcę e4.
Nxc6 Białe wymieniają.
bxc6 Odbijasz w stronę centrum: pionek c6 wesprze d5.
Bd3 Obrona e4.
d5 Uderzasz w środek w idealnym momencie.
exd5 Bicie.
cxd5 Masz zdrowe centrum.
O-O Roszada.
O-O Ty też. Pełna równowaga.`),
    w('e5-krolewski', 'Przeciw gambitowi królewskiemu', 'gdy białe grają 2.f4', `
e4 Centrum.
e5 Centrum.
f4 Białe oddają pionka.
exf4 Bierz śmiało: gambit osłabił króla białych.
Nf3 Białe pilnują h4.
d5 Najprostszy sposób: oddajesz pionka i rozwijasz figury.
exd5 Bicie.
Nf6 Atakujesz d5 i rozwijasz skoczka.
Bc4 Obrona d5.
Nxd5 Odzyskujesz pionka.
O-O Roszada.
Be7 Szykujesz roszadę i zasłaniasz linię e.
d4 Białe atakują f4.
O-O Król bezpieczny, a pionek f4 wciąż przeszkadza białym.`),
    w('e5-wiedenska', 'Przeciw gambitowi wiedeńskiemu', 'gdy białe grają 2.Nc3 i 3.f4', `
e4 Centrum.
e5 Centrum.
Nc3 Obrona e4.
Nf6 Rozwój.
f4 Gambit.
d5 Jedyna naprawdę dobra odpowiedź. Po exf4 e5 skoczek musiałby wrócić na g8.
fxe5 Bicie.
Nxe4 Odzyskujesz pionka i stawiasz skoczka w środku.
Nf3 Rozwój.
Be7 Zasłaniasz króla i szykujesz roszadę.
d4 Centrum.
O-O Roszada.
Bd3 Atak na skoczka.
f5 Podpierasz go. Po biciu w przelocie odbijesz i otworzysz linię f.`),
  ]),

  kurs('sycylijska', 'Obrona sycylijska', 'b', 'czarne', 'Grasz czarnymi przeciw 1.e4 na wygraną', [
    'Wymień pionka c za środkowego pionka d białych.', 'Graj na linii c i na skrzydle hetmańskim.', 'Pilnuj króla: białe zwykle atakują na skrzydle królewskim.',
  ], [
    w('si-smok', 'Przyspieszony smok', 'główne ustawienie z g6', `
e4 Centrum.
c5 Walczysz o d4 pionkiem z boku.
Nf3 Rozwój.
Nc6 Kontrola d4.
d4 Otwarcie.
cxd4 Zabierasz środkowego pionka.
Nxd4 Odbicie.
g6 Goniec stanie na długiej przekątnej i będzie patrzył na d4.
Nc3 Rozwój.
Bg7 Od razu naciskasz skoczka d4.
Be3 Obrona d4.
Nf6 Rozwój z atakiem na e4.
Bc4 Goniec na f7.
O-O Król bezpieczny.
Bb3 Goniec schodzi z drogi.
d6 Otwierasz gońca c8 i zabezpieczasz e5.`),
    w('si-klasyczna', 'Najdorf', 'najpopularniejszy wariant mistrzów', `
e4 Centrum.
c5 Obrona sycylijska.
Nf3 Rozwój.
d6 Zabierasz pole e5.
d4 Otwarcie.
cxd4 Bicie.
Nxd4 Odbicie.
Nf6 Zmuszasz białe do obrony e4.
Nc3 Obrona e4.
a6 Zabierasz figurom pole b5 i szykujesz b5.
Be2 Spokojny rozwój.
e5 Zajmujesz centrum z tempem na skoczku.
Nb3 Odwrót.
Be7 Szykujesz roszadę.
O-O Roszada.
O-O Ty też. Planem jest b5 albo d5.`),
    w('si-alapin', 'Przeciw Alapinowi', 'gdy białe grają 2.c3', `
e4 Centrum.
c5 Obrona sycylijska.
c3 Białe chcą mieć pionki e4 i d4.
d5 Uderzasz od razu: skoczek nie ma pola c3, więc hetman będzie bezpieczny.
exd5 Bicie.
Qxd5 Hetman w środku.
d4 Centrum.
Nf6 Rozwój.
Nf3 Rozwój.
Bg4 Wiążesz skoczka broniącego d4.
Be2 Zdjęcie związania.
e6 Otwierasz gońca f8.
O-O Roszada.
Nc6 Dokładasz nacisk na d4.`),
    w('si-morra', 'Przeciw Smithowi-Morrze', 'gdy białe oddają pionka', `
e4 Centrum.
c5 Obrona sycylijska.
d4 Otwarcie.
cxd4 Bicie.
c3 Gambit.
Nf6 Najspokojniej: nie bierzesz, tylko atakujesz e4.
e5 Pionek przepędza skoczka.
Nd5 Skoczek stoi mocno w środku.
Nf3 Rozwój.
Nc6 Rozwój.
cxd4 Odbicie.
d6 Rozbijasz przednią część centrum.
Bc4 Atak na skoczka.
Nb6 Uciekasz z tempem na gońcu.`),
    w('si-zamknieta', 'Przeciw zamkniętej', 'gdy białe grają 2.Nc3 i g3', `
e4 Centrum.
c5 Obrona sycylijska.
Nc3 Białe nie śpieszą się z d4.
Nc6 Kontrola d4.
g3 Goniec na g2.
g6 Ty też stawiasz gońca na długiej przekątnej.
Bg2 Goniec.
Bg7 Kontrolujesz d4 i e5.
d3 Spokojnie.
d6 Podobnie.
f4 Białe szykują atak na króla.
e6 Skoczek pójdzie na e7, żeby móc zatrzymać atak ruchem f5.
Nf3 Rozwój.
Nge7 Zgodnie z planem.
O-O Roszada.
O-O Teraz grasz na skrzydle hetmańskim: Rb8 i b5.`),
  ]),

  kurs('francuska', 'Obrona francuska', 'b', 'czarne', 'Grasz czarnymi przeciw 1.e4, solidnie', [
    'e6 i d5, a potem atak na d4 ruchem c5.', 'Goniec c8 jest Twoją trudną figurą: wymień go albo wyprowadź przez d7.', 'Gdy białe zamkną centrum, graj na skrzydle hetmańskim.',
  ], [
    w('fr-zamkniety', 'Wariant z 3.e5', 'gdy białe zamykają środek', `
e4 Centrum.
e6 Szykujesz d5.
d4 Centrum.
d5 Atakujesz e4.
e5 Białe zabierają przestrzeń.
c5 Uderzasz w podstawę łańcucha: d4.
c3 Obrona d4.
Nc6 Drugi atak na d4.
Nf3 Obrona.
Qb6 Trzeci atak na d4, a przy okazji na b2.
Be2 Rozwój.
cxd4 Wymieniasz, żeby d4 stało się słabe.
cxd4 Odbicie.
Nh6 Skoczek pójdzie na f5 i znów uderzy w d4.`),
    w('fr-wymienny', 'Wariant wymienny', 'gdy białe grają 3.exd5', `
e4 Centrum.
e6 Szykujesz d5.
d4 Centrum.
d5 Atak na e4.
exd5 Białe upraszczają.
exd5 Goniec c8 jest wolny: dla Ciebie to dobra wiadomość.
Nf3 Rozwój.
Nf6 Rozwój.
Bd3 Goniec na h7.
Bd6 Lustrzane ustawienie.
O-O Roszada.
O-O Ty też.
Bg5 Związanie skoczka.
Bg4 Odpowiadasz tym samym.`),
    w('fr-winawer', 'Klasyczna z 3.Nc3 Nf6', 'gdy białe bronią e4 skoczkiem', `
e4 Centrum.
e6 Szykujesz d5.
d4 Centrum.
d5 Atak na e4.
Nc3 Obrona e4.
Nf6 Drugi atak na e4.
e5 Białe gonią skoczka.
Nfd7 Skoczek cofa się i wspiera c5.
f4 Podpora e5.
c5 Atakujesz d4.
Nf3 Obrona d4.
Nc6 Dokładasz atak.
Be3 Kolejna obrona.
a6 Szykujesz b5 i grę na skrzydle hetmańskim.`),
    w('fr-tarrasch', 'Wariant Tarrascha', 'gdy białe grają 3.Nd2', `
e4 Centrum.
e6 Szykujesz d5.
d4 Centrum.
d5 Atak na e4.
Nd2 Skoczek unika związania z b4.
c5 Skoczek d2 nie naciska d5, więc możesz otworzyć grę.
exd5 Bicie.
Qxd5 Odbijasz hetmanem i nie masz odosobnionego pionka.
Ngf3 Rozwój.
cxd4 Bicie.
Bc4 Tempo na hetmanie.
Qd6 Hetman bezpieczny i wciąż broni d4.
O-O Roszada.
Nf6 Rozwój.
Nb3 Atak na d4.
Nc6 Bronisz d4.`),
  ]),

  kurs('skandynawska', 'Obrona skandynawska', 'b', 'czarne', 'Grasz czarnymi przeciw 1.e4, mało teorii', [
    'Od razu d5: białe nie zbudują wymarzonego centrum.', 'Ustawienie: Nf6, c6, Bf5 lub Bg4, e6.', 'Pilnuj hetmana: ruch c6 daje mu drogę odwrotu.',
  ], [
    w('sk-qa5', 'Główna linia: 3...Qa5', 'po 2.exd5 Qxd5 3.Nc3', `
e4 Centrum.
d5 Atakujesz e4 od pierwszego ruchu.
exd5 Bicie.
Qxd5 Odbijasz.
Nc3 Białe zyskują tempo.
Qa5 Hetman schodzi, ale zostaje aktywny.
d4 Centrum.
Nf6 Rozwój.
Nf3 Rozwój.
c6 Droga odwrotu dla hetmana i podpora d5.
Bc4 Aktywny goniec.
Bf5 Goniec wychodzi przed e6.
Bd2 Grozi skok skoczkiem z atakiem na hetmana.
e6 Otwierasz gońca f8 i zabierasz pole d5.
Qe2 Białe szykują długą roszadę.
Bb4 Wiążesz skoczka i szykujesz roszadę.`),
    w('sk-qd6', 'Nowocześniej: 3...Qd6', 'hetman bliżej domu', `
e4 Centrum.
d5 Atak na e4.
exd5 Bicie.
Qxd5 Odbicie.
Nc3 Tempo.
Qd6 Hetman trudniejszy do zaatakowania i patrzy na d4.
d4 Centrum.
Nf6 Rozwój.
Nf3 Rozwój.
c6 Zabierasz skoczkowi pole b5.
Be2 Rozwój.
Bf5 Goniec przed e6.
O-O Roszada.
e6 Solidnie. Dalej Be7 i roszada.`),
    w('sk-nf6', 'Ze skoczkiem: 2...Nf6', 'bez wychodzenia hetmanem', `
e4 Centrum.
d5 Atak na e4.
exd5 Bicie.
Nf6 Chcesz odbić skoczkiem.
d4 Białe wolą centrum.
Nxd5 Odzyskujesz pionka.
Nf3 Rozwój.
Bg4 Wiążesz skoczka broniącego d4.
Be2 Zdjęcie związania.
e6 Otwierasz gońca f8.
O-O Roszada.
Be7 Szykujesz roszadę.
c4 Białe gonią skoczka.
Nb6 Skoczek atakuje c4.`),
  ]),

  kurs('slowianska', 'Obrona słowiańska', 'b', 'czarne', 'Grasz czarnymi przeciw 1.d4 d5 2.c4', [
    'Broń d5 pionkiem c, dzięki temu goniec c8 jest wolny.', 'Wyprowadź gońca na f5 lub g4, potem e6.', 'Bierz na c4, gdy białe nie mogą od razu odbić.',
  ], [
    w('sl-glowna', 'Główna linia: 4...dxc4', 'po Nc3 i Nf3', `
d4 Centrum.
d5 Centrum.
c4 Atak na d5.
c6 Bronisz bez zamykania gońca.
Nf3 Rozwój.
Nf6 Rozwój.
Nc3 Nacisk na d5.
dxc4 Bierzesz i grozisz b5.
a4 Białe nie pozwalają na b5.
Bf5 Goniec wychodzi i kontroluje e4.
e3 Atak na c4.
e6 Otwierasz drugiego gońca.
Bxc4 Białe odzyskują pionka.
Bb4 Wiążesz skoczka: trudniej zagrać e4.
O-O Roszada.
O-O Pozycja solidna i aktywna.`),
    w('sl-wymienna', 'Wymienna: 3.cxd5', 'gdy białe upraszczają', `
d4 Centrum.
d5 Centrum.
c4 Atak na d5.
c6 Obrona.
cxd5 Białe wymieniają.
cxd5 Symetria.
Nc3 Rozwój.
Nf6 Rozwój.
Bf4 Goniec na zewnątrz.
Nc6 Nacisk na d4.
e3 Podpora.
Bf5 Twój goniec też wychodzi.
Nf3 Rozwój.
e6 Kończysz ustawienie; dalej Bd6 i roszada.`),
    w('sl-e3', 'Spokojna: 4.e3', 'gdy białe od razu bronią c4', `
d4 Centrum.
d5 Centrum.
c4 Atak na d5.
c6 Obrona.
Nf3 Rozwój.
Nf6 Rozwój.
e3 Białe zamykają własnego gońca c1.
Bf5 Korzystasz i wyprowadzasz swojego.
Nc3 Nacisk na d5.
e6 Podpora.
Nh4 Białe polują na gońca.
Bg6 Goniec odchodzi. Po wymianie dostaniesz otwartą linię h.
Nxg6 Wymiana.
hxg6 Wieża h8 zaczyna działać bez ruchu.`),
  ]),

  kurs('krolewskoindyjska', 'Obrona królewsko-indyjska', 'b', 'czarne', 'Grasz czarnymi przeciw 1.d4, na atak', [
    'Zasada 1, zbuduj domek: Nf6, g6, Bg7, d6, roszada.',
    'Zasada 2, czytaj piony: po d5 Twoje piony celują w króla, a białych w skrzydło hetmańskie.',
    'Zasada 3, przepis: skoczek z f6 ustępuje, f5, f4, g5, skoczek wraca, g4.',
    'Zasada 4, nie broń się, tylko ścigaj: atak na króla zwykle jest szybszy.',
    'Zasada 5, gdy białe atakują pierwsze (f3, długa roszada), uderz w centrum ruchem c5.',
    '„Ten sam domek na wszystko” to uproszczenie: po 1.e4 powstaje obrona Pirca, w której białe dostają mocne centrum. Po 2.Nc3 zamiast g6 lepsze jest d5.',
  ], [
    w('ki-klasyczna', 'Przepis na atak: skoczek, f5, f4, g5, g4', 'klasyczna: Nf3, Be2 i zamknięte centrum', `
d4 Białe zajmują centrum.
Nf6 Skoczek pilnuje e4. To pierwszy ruch „domku”.
c4 Białe biorą więcej miejsca.
g6 Robisz miejsce dla gońca.
Nc3 Białe szykują e4.
Bg7 Goniec na długiej przekątnej. To Twoja najważniejsza figura.
e4 Białe mają całe centrum. Oddajesz je celowo, żeby potem w nie uderzyć.
d6 Trzymasz e5 i szykujesz własne uderzenie.
Nf3 Rozwój.
O-O Król schowany za gońcem.
Be2 Rozwój.
e5 Zasada 2: teraz uderzasz w centrum.
O-O Roszada.
Nc6 Zmuszasz białe do decyzji w środku.
d5 Białe zamykają centrum. Ich piony celują w skrzydło hetmańskie, Twoje w króla.
Ne7 Skoczek idzie na skrzydło królewskie.
Ne1 Białe też przestawiają skoczka.
Nd7 Zasada 3, krok 1: skoczek schodzi z drogi pionkowi f.
Be3 Białe szykują c5.
f5 Krok 2: pionek f rusza na króla.
f3 Białe podpierają e4.
f4 Krok 3: zamykasz centrum i wszystkie figury patrzą na króla.
Bf2 Goniec ucieka.
g5 Krok 4: piony idą dalej. Wcześniej g5 nie miałoby podparcia.
Nd3 Białe wzmacniają skrzydło hetmańskie.
Nf6 Krok 5: skoczek wraca, żeby poprzeć g4.
c5 Atak białych jest prawdziwy. Zasada 4: nie broń się, ścigaj.
Ng6 Kolejna figura w stronę króla.
Rc1 Wieża na linię c.
Rf7 Wieża broni c7 i może przejść na g7.
Kh1 Król chowa się w róg.
h5 Przygotowujesz g4.
cxd6 Białe otwierają linię c.
cxd6 Odbijasz pionkiem.
Nb5 Skoczek celuje w d6.
a6 Przeganiasz go.
Na3 Za bierne: skoczek schodzi na brzeg.
b5 Zabierasz mu pole c4 i hamujesz atak.
Rc6 Wieża wchodzi do obozu.
Bf8 Śpiący goniec broni d6.
Nb4 Białe atakują wieżę.
g4 Młot spada. Atak na króla jest szybszy i masz przewagę.`),
    w('ki-saemisch', 'Atakują pierwsi: uderz c5 (Sämisch)', 'gdy białe grają 5.f3', `
d4 Białe zajmują centrum.
Nf6 Skoczek pilnuje e4. To pierwszy ruch „domku”.
c4 Białe biorą więcej miejsca.
g6 Robisz miejsce dla gońca.
Nc3 Białe szykują e4.
Bg7 Goniec na długiej przekątnej. To Twoja najważniejsza figura.
e4 Białe mają całe centrum. Oddajesz je celowo, żeby potem w nie uderzyć.
d6 Trzymasz e5 i szykujesz własne uderzenie.
f3 Białe betonują e4 i szykują długą roszadę z atakiem.
O-O Król bezpieczny.
Be3 Rozwój.
c5 Zasada 5: gdy atakują pierwsi, uderzasz w centrum od razu. e5 byłoby tu wolniejsze.
Nge2 Obrona d4.
Nc6 Kolejny atak na d4.
d5 Białe idą naprzód.
Ne5 Skoczek w centrum.
Ng3 Przestawienie skoczka.
e6 Otwierasz centrum, zanim białe dojdą do Twojego króla.`),
    w('ki-londyn', 'Londyn: c5 i Qb6', 'gdy białe grają Bf4', `
d4 Białe zajmują centrum.
Nf6 Skoczek pilnuje e4.
Bf4 System londyński.
g6 Ten sam domek.
e3 Podpora d4.
Bg7 Goniec na przekątnej.
Nf3 Rozwój.
O-O Król bezpieczny.
Be2 Rozwój.
d6 Zabierasz skoczkowi e5.
O-O Roszada.
c5 Zamiast e5 uderzasz z boku w d4.
c3 Obrona d4.
Qb6 Goniec londyński odszedł, więc b2 nie ma obrońcy.
Qb3 Białe proponują wymianę hetmanów.
Be6 Rozwijasz gońca z atakiem na hetmana.`),
    w('ki-colle', 'Colle: e5, gdy zagrają e4', 'gdy białe grają e3 i Bd3', `
d4 Centrum białych.
Nf6 Skoczek pilnuje e4.
Nf3 Rozwój.
g6 Ten sam domek.
e3 Spokojny układ Colle.
Bg7 Goniec.
Bd3 Białe szykują e4.
O-O Roszada.
O-O Białe też.
d6 Szykujesz e5.
Nbd2 Przygotowują e4.
Nbd7 Ty przygotowujesz e5.
e4 Białe ruszają.
e5 Odpowiadasz od razu. Jeśli zagrają d5, stosujesz przepis z atakiem.
c3 Trzymają d4.
b6 Goniec pójdzie na b7.`),
    w('ki-e3', 'Spokojne 4.e3', 'gdy białe boją się własnych pionów', `
d4 Centrum białych.
Nf6 Skoczek pilnuje e4.
c4 Miejsce.
g6 Domek.
Nc3 Rozwój.
Bg7 Goniec.
e3 Białe nie stawiają trzeciego piona, więc masz wolną rękę w centrum.
O-O Roszada.
Nf3 Rozwój.
d6 Szykujesz e5.
Be2 Rozwój.
Nbd7 Podpierasz e5.
O-O Roszada.
e5 Uderzasz w centrum.`),
    w('ki-fianchetto', 'Fianchetto: graj na skrzydle hetmańskim', 'gdy białe grają g3 i Bg2', `
d4 Centrum białych.
Nf6 Skoczek pilnuje e4.
c4 Miejsce.
g6 Domek.
Nf3 Rozwój.
Bg7 Goniec.
g3 Białe chowają króla za własnym gońcem.
O-O Roszada.
Bg2 Goniec.
d6 Szykujesz rozwój.
O-O Roszada białych. Ich król jest dobrze chroniony, więc go zostawiasz.
Nc6 Skoczek rozwija się.
Nc3 Rozwój.
a6 Szykujesz b5.
d5 Białe gonią skoczka.
Na5 Skoczek atakuje c4.
Nd2 Obrona c4.
c5 Zdobywasz miejsce.
Qc2 Obrona.
Rb8 Wieża staje za pionem b.
b3 Białe podpierają c4.
b5 Zabierasz skrzydło hetmańskie.`),
    w('ki-trompowsky', 'Goniec bije skoczka: odbij pionem e', 'gdy białe grają 2.Bg5', `
d4 Centrum białych.
Nf6 Skoczek.
Bg5 Białe od razu atakują skoczka.
g6 Spokojnie budujesz domek.
Bxf6 Oddają gońca za skoczka.
exf6 Odbijasz pionem e. Piony zdwojone, ale masz dwa gońce.
e3 Rozwój.
Bg7 Goniec.
c4 Miejsce.
O-O Roszada.
Nc3 Rozwój.
d6 Pozycja jest solidna.`),
    w('ki-hetmany', 'Pułapka 1: chciwy skoczek po wymianie hetmanów', 'gdy białe bardzo wcześnie biją na e5', `
d4 Białe zajmują centrum.
Nf6 Skoczek pilnuje e4. To pierwszy ruch „domku”.
c4 Białe biorą więcej miejsca.
g6 Robisz miejsce dla gońca.
Nc3 Białe szykują e4.
Bg7 Goniec na długiej przekątnej. To Twoja najważniejsza figura.
e4 Białe mają całe centrum. Oddajesz je celowo, żeby potem w nie uderzyć.
d6 Trzymasz e5 i szykujesz własne uderzenie.
Nf3 Rozwój.
O-O Król schowany za gońcem.
Be2 Rozwój.
e5 Uderzasz w centrum.
dxe5 Białe wymieniają, licząc na remis.
dxe5 Odbijasz.
Qxd8 Wymiana hetmanów.
Rxd8 Wieża staje na otwartej linii.
Nxe5 Wygląda na zysk piona.
Nxe4 Odbierasz piona.
Nxf7? Chciwość. Trzeba było bić Nxe4.
Bxc3+ Najpierw szach z biciem.
bxc3 Muszą odbić.
Kxf7 I zabierasz skoczka. Masz figurę więcej.`),
    w('ki-bg4', 'Pułapka 2: związanie Bg4 i pion d4', 'gdy białe grają Bd3 i wyganiają gońca', `
d4 Białe zajmują centrum.
Nf6 Skoczek pilnuje e4. To pierwszy ruch „domku”.
c4 Białe biorą więcej miejsca.
g6 Robisz miejsce dla gońca.
Nc3 Białe szykują e4.
Bg7 Goniec na długiej przekątnej. To Twoja najważniejsza figura.
e4 Białe mają całe centrum. Oddajesz je celowo, żeby potem w nie uderzyć.
d6 Trzymasz e5 i szykujesz własne uderzenie.
Nf3 Rozwój.
O-O Król schowany za gońcem.
Bd3 Goniec staje przed hetmanem i zasłania mu d4.
Bg4 Wiążesz skoczka broniącego d4.
O-O Roszada.
Nc6 Drugi atak na d4.
h3? Przeganiają gońca i tracą piona. Lepsze było Be2.
Bxf3 Bijesz obrońcę.
Qxf3 Odbicie.
Nxd4 Pion d4 jest Twój.`),
    w('ki-ng4', 'Pułapka 3: skok na g4', 'gdy białe grają Be3 i Bd3 bez skoczka na f3', `
d4 Białe zajmują centrum.
Nf6 Skoczek pilnuje e4. To pierwszy ruch „domku”.
c4 Białe biorą więcej miejsca.
g6 Robisz miejsce dla gońca.
Nc3 Białe szykują e4.
Bg7 Goniec na długiej przekątnej. To Twoja najważniejsza figura.
e4 Białe mają całe centrum. Oddajesz je celowo, żeby potem w nie uderzyć.
d6 Trzymasz e5 i szykujesz własne uderzenie.
Be3 Rozwój bez Nf3.
O-O Roszada.
Bd3? Pole g4 zostało bez kontroli.
Ng4 Skoczek atakuje gońca e3.
Bd2? Zły odwrót. Lepiej oddać parę gońców po Qe2.
Bxd4 Goniec d2 zasłonił hetmanowi drogę, więc bijesz piona.
Nh3 Białe bronią f2.
Ne5 Skoczek w centrum.
Be2 Uciekają gońcem.
Bxh3 Rozbijasz skrzydło królewskie.
gxh3 Odbicie. Masz piona więcej i lepszego króla.`),
    w('ki-czterech', 'Pułapka 4: atak czterech pionów', 'gdy białe grają 5.f4', `
d4 Białe zajmują centrum.
Nf6 Skoczek pilnuje e4. To pierwszy ruch „domku”.
c4 Białe biorą więcej miejsca.
g6 Robisz miejsce dla gońca.
Nc3 Białe szykują e4.
Bg7 Goniec na długiej przekątnej. To Twoja najważniejsza figura.
e4 Białe mają całe centrum. Oddajesz je celowo, żeby potem w nie uderzyć.
d6 Trzymasz e5 i szykujesz własne uderzenie.
f4 Cztery piony. Wygląda groźnie.
O-O Roszada.
Nf3 Rozwój.
c5 Uderzasz w centrum.
d5 Białe idą dalej.
e6 Podkopujesz d5.
Be2 Rozwój.
exd5 Otwierasz linię e.
cxd5 Odbicie.
Re8 Wieża patrzy na e4.
O-O? Zostawiają e4. Lepsze było e5.
Nxe4 Bierzesz.
Nxe4 Odbijają.
Rxe4 Wieża odbiera skoczka. Masz piona więcej.
Bd3 Atakują wieżę.
Re8 Wieża wraca.`),
    w('ki-pirc', 'Przeciw 1.e4: za wczesne e5', 'obrona Pirca, pułapka', `
e4 Białe grają pionem królewskim.
d6 Ten sam domek od innej strony: to obrona Pirca.
d4 Centrum białych.
Nf6 Atakujesz e4.
Nc3 Obrona.
g6 Goniec pójdzie na g7.
e5? Za wcześnie.
dxe5 Bijesz.
dxe5 Odbicie.
Qxd1+ Wymieniasz hetmany z szachem.
Kxd1? Król traci roszadę. Lepsze było Nxd1.
Ng4 Atakujesz e5 i f2.
Ke1 Król się cofa.
Nxe5 Odzyskujesz piona, a biały król nie zrobi już roszady.`),
    w('ki-pirc-150', 'Przeciw 1.e4: Be3 i Qd2', 'obrona Pirca, gdy chcą Bh6 i mata', `
e4 Białe grają pionem królewskim.
d6 Ten sam domek od innej strony: to obrona Pirca.
d4 Centrum białych.
Nf6 Atakujesz e4.
Nc3 Obrona.
g6 Goniec pójdzie na g7.
Be3 Białe szykują Qd2 i Bh6.
Bg7 Goniec.
Qd2 Hetman za gońcem.
c6 Nie rób teraz roszady.
Bh6 Chcą wymienić Twojego gońca.
Bxh6 Pozwalasz.
Qxh6 Odbicie.
Qa5 Wiążesz skoczka c3 z królem.
Nf3? Zapomnieli o związaniu.
Nxe4 Bierzesz piona: skoczek c3 nie może odbić.
Nd2 Atakują skoczka.
Nxc3 Wymieniasz i zostajesz z pionem więcej.`),
  ]),

  kurs('gambity-czarne', 'Gambity czarnymi', 'b', 'gambity', 'Budapeszteński, Albina, Benko i Stafforda', [
    'Oddajesz pionka za szybki rozwój i otwarte linie.', 'Znaj plan, nie tylko pułapki: dobrze grający rywal ich uniknie.', 'Warianty oznaczone jako ryzykowne silnik ocenia źle. Grają się w partiach szybkich.',
  ], [
    w('gc-budapeszt', 'Gambit budapeszteński', '1.d4 Nf6 2.c4 e5', `
d4 Centrum.
Nf6 Rozwój.
c4 Przestrzeń.
e5 Oddajesz pionka, żeby rozbić centrum.
dxe5 Bicie.
Ng4 Skoczek od razu atakuje e5.
Nf3 Obrona e5.
Nc6 Drugi atak.
Bf4 Druga obrona.
Bb4+ Szach z rozwojem.
Nbd2 Zasłona.
Qe7 Trzeci atak na e5: pionek wróci.
e3 Białe oddają pionka.
Ngxe5 Odzyskany. Masz swobodny rozwój.
Nxe5 Wymiana.
Nxe5 Odbicie.
Be2 Rozwój.
O-O Król bezpieczny.`, 'ryzyko'),
    w('gc-albin', 'Kontrgambit Albina', '1.d4 d5 2.c4 e5', `
d4 Centrum.
d5 Centrum.
c4 Atak na d5.
e5 Odpowiadasz gambitem.
dxe5 Bicie.
d4 Pionek d4 przeszkadza białym w rozwoju. Po e3? masz Bb4+ i pułapkę Laskera.
Nf3 Najlepsza odpowiedź.
Nc6 Bronisz d4.
g3 Goniec na g2.
Nge7 Skoczek idzie na g6 atakować e5.
Bg2 Goniec.
Ng6 Atak na e5.
O-O Roszada.
Ngxe5 Odzyskujesz pionka.`, 'ryzyko'),
    w('gc-benko', 'Gambit Benko', '1.d4 Nf6 2.c4 c5 3.d5 b5', `
d4 Centrum.
Nf6 Rozwój.
c4 Przestrzeń.
c5 Atak na d4.
d5 Białe idą naprzód.
b5 Oddajesz pionka za linie a i b.
cxb5 Bicie.
a6 Proponujesz jeszcze jednego.
bxa6 Białe biorą.
g6 Goniec na g7 i wieże na a i b dają trwały nacisk.
Nc3 Rozwój.
Bxa6 Odbijasz gońcem i zabierasz białym roszadę po e4.
e4 Centrum.
Bxf1 Król musi bić.
Kxf1 Białe tracą roszadę.
d6 Zatrzymujesz e5.
Nf3 Rozwój.
Bg7 Goniec patrzy na b2 przez całą planszę.`, 'ryzyko'),
    w('gc-stafford', 'Gambit Stafforda', '1.e4 e5 2.Nf3 Nf6 3.Nxe5 Nc6', `
e4 Centrum.
e5 Centrum.
Nf3 Atak na e5.
Nf6 Kontratak na e4.
Nxe5 Bicie.
Nc6 Oddajesz pionka za otwarte linie. Obiektywnie słabe, w blitzu niebezpieczne.
Nxc6 Bicie.
dxc6 Oba gońce i hetman mają otwarte drogi.
d3 Najrozsądniejsza obrona.
Bc5 Goniec na f2, najsłabsze pole białych.
Be2 Dobra odpowiedź: białe szykują roszadę.
h5 Szykujesz Ng4. Jeśli białe zrobią roszadę i zagrają h3, linia h może się otworzyć.`, 'ryzyko'),
    w('gc-marshall', 'Atak Marshalla', 'przeciw partii hiszpańskiej, w pełni poprawny', `
e4 Centrum.
e5 Centrum.
Nf3 Atak na e5.
Nc6 Obrona.
Bb5 Nacisk.
a6 Pytanie.
Ba4 Odwrót.
Nf6 Atak na e4.
O-O Roszada.
Be7 Rozwój.
Re1 Obrona e4.
b5 Odpędzasz gońca.
Bb3 Odwrót.
O-O Zamiast d6. Coś szykujesz.
c3 Białe chcą d4.
d5 Oddajesz pionka e5 za atak na króla.
exd5 Bicie.
Nxd5 Odbicie.
Nxe5 Białe biorą.
Nxe5 Wymiana.
Rxe5 Wieża wciągnięta do przodu.
c6 Podpierasz skoczka. Dalej Bd6 i Qh4 z silnym atakiem.`),
  ]),

  kurs('pulapki-biale', 'Pułapki rywali, gdy grasz białymi', 'w', 'pulapki', 'Jak ukarać popularne sztuczki czarnych', [
    'Nie bierz wszystkiego, co rywal podstawia.', 'Najpierw sprawdź: co on mi teraz grozi?', 'Zwykły rozwój jest najlepszą odpowiedzią na większość sztuczek.',
  ], [
    w('pb-englund', 'Gambit Englunda', '1.d4 e5, bardzo częsty w blitzu', `
d4 Centrum.
e5 Czarne podstawiają pionka i liczą na pułapkę.
dxe5 Bierzesz spokojnie.
Nc6 Atak na e5.
Nf3 Bronisz.
Qe7 Drugi atak i pomysł z Qb4+.
Bf4 Bronisz, ale teraz trzeba uważać.
Qb4+ Podwójny atak na króla i gońca f4.
Bd2 Wracasz.
Qxb2 Czarne biorą pionka i czekają na błąd Bc3, po którym Bb4 wygrywa hetmana.
Nc3 Właściwy ruch: rozwój i groźba Rb1.
Bb4 Czarne wiążą skoczka.
Rb1 Hetman jest w opałach.
Qa3 Ucieczka.
Nd5 Skoczek atakuje gońca b4 i pole c7. Masz dużą przewagę.`),
    w('pb-blackburne', 'Pułapka Blackburne\'a', '1.e4 e5 2.Nf3 Nc6 3.Bc4 Nd4', `
e4 Centrum.
e5 Centrum czarnych.
Nf3 Atak na e5.
Nc6 Obrona.
Bc4 Goniec na f7.
Nd4 Przynęta: po Nxe5 Qg5 atakuje skoczka i g2 naraz.
Nxd4 Nie bierz e5, tylko wymień skoczka.
exd4 Odbicie.
O-O Król bezpieczny, a Ty masz przewagę w rozwoju.
Bc5 Naturalny, ale słaby ruch: goniec stoi tu bez obrony.
Bxf7+ Karzesz to od razu ofiarą gońca.
Kxf7 Król musi bić.
Qh5+ Szach i jednocześnie atak na gońca c5.
g6 Zasłona.
Qxc5 Odzyskujesz figurę. Masz pionka więcej, a król czarnych nie może już zrobić roszady.`),
    w('pb-stafford', 'Gambit Stafforda', '1.e4 e5 2.Nf3 Nf6 3.Nxe5 Nc6', `
e4 Centrum.
e5 Centrum czarnych.
Nf3 Atak na e5.
Nf6 Kontratak.
Nxe5 Bierzesz.
Nc6 Gambit Stafforda.
Nxc6 Bierzesz.
dxc6 Czarne mają otwarte linie, ale pionka mniej.
d3 Skromnie i pewnie. Bez tego e5 i Bc5 bywają groźne.
Bc5 Goniec na f2.
Be2 Najprościej: zabierasz skoczkowi g4 i szykujesz roszadę.
h5 Czarne szykują Ng4.
c3 Szykujesz d4, które zatrzyma gońca c5.`),
    w('pb-rousseau', 'Gambit Rousseau', '1.e4 e5 2.Nf3 Nc6 3.Bc4 f5', `
e4 Centrum.
e5 Centrum czarnych.
Nf3 Atak na e5.
Nc6 Obrona.
Bc4 Goniec na f7.
f5 Czarne osłabiają własnego króla.
d4 Otwierasz środek, póki król czarnych stoi na e8.
exd4 Bicie.
e5 Pionek odbiera skoczkowi pole f6.
d5 Czarne zasłaniają przekątną.
exd6 Bicie w przelocie otwiera linie.
Bxd6 Odbicie.
O-O Król czarnych został w środku, a Ty masz wieżę gotową na e1.`),
    w('pb-elephant', 'Gambit Elephant', '1.e4 e5 2.Nf3 d5', `
e4 Centrum.
e5 Centrum czarnych.
Nf3 Atak na e5.
d5 Czarne kontratakują zamiast bronić.
exd5 Bierz pionka.
e4 Pionek goni skoczka.
Qe2 Wiążesz pionka e4 z królem.
Nf6 Obrona.
d3 Atakujesz e4 drugi raz.
Qxd5 Odbicie.
Nbd2 Trzeci atak: pionek e4 padnie.
Be7 Czarne zasłaniają króla.
dxe4 Zostajesz z pionkiem więcej.`),
  ]),

  kurs('pulapki-czarne', 'Pułapki rywali, gdy grasz czarnymi', 'b', 'pulapki', 'Mat szewski, wątróbka i inne szybkie ataki', [
    'W pierwszych ruchach zawsze pilnuj f7.', 'Hetman, który wyszedł za wcześnie, to cel: rozwijaj się i go goń.', 'Po Ng5 w obronie dwóch skoczków graj d5, a po exd5 nie bij skoczkiem.',
  ], [
    w('pc-szewski', 'Mat szewski: 2.Qh5', 'hetman i goniec na f7', `
e4 Centrum.
e5 Centrum.
Qh5 Hetman atakuje e5 i patrzy na f7.
Nc6 Najpierw bronisz e5.
Bc4 Grozi mat na f7.
g6 Zasłaniasz i atakujesz hetmana.
Qf3 Znów grozi mat.
Nf6 Zasłaniasz i rozwijasz się.
Ne2 Białe się rozwijają.
Bg7 Goniec zajmuje przygotowane pole.
d3 Obrona e4.
d6 Otwierasz gońca c8, który może zaatakować hetmana z g4.
O-O Roszada.
O-O Atak się skończył, a Ty masz dobrą pozycję.`),
    w('pc-szewski-bc4', 'Mat szewski: 2.Bc4 i 3.Qf3', 'spokojniejsza wersja', `
e4 Centrum.
e5 Centrum.
Bc4 Goniec na f7.
Nf6 Rozwój, który zasłania f7 przed hetmanem z f3 i h5.
Qf3 Hetman zabiera skoczkowi najlepsze pole.
Nc6 Szykujesz Nd4 z atakiem na hetmana.
Ne2 Białe pilnują d4.
Bc5 Celujesz w f2.
d3 Obrona e4.
d6 Otwierasz gońca c8.
h3 Białe zabierają gońcowi g4.
Na5 Skoczek poluje na gońca c4.`),
    w('pc-watrobka', 'Atak na f7: 4.Ng5', 'obrona dwóch skoczków, „smażona wątróbka”', `
e4 Centrum.
e5 Centrum.
Nf3 Atak na e5.
Nc6 Obrona.
Bc4 Goniec na f7.
Nf6 Atak na e4.
Ng5 Podwójny atak na f7.
d5 Jedyny dobry sposób: zasłaniasz gońca.
exd5 Bicie.
Na5 Nie bij skoczkiem na d5: po Nxf7 król trafia pod atak. Atakujesz gońca.
Bb5+ Szach.
c6 Zasłona z atakiem na gońca.
dxc6 Bicie.
bxc6 Oddałeś pionka, ale masz tempo i rozwój.
Be2 Odwrót.
h6 Gonisz skoczka.
Nf3 Odwrót.
e4 I znów go gonisz. Masz pełną inicjatywę.`),
    w('pc-tennison', 'Gambit Tennisona', '1.e4 d5 2.Nf3, częsty przeciw skandynawskiej', `
e4 Centrum.
d5 Atak na e4.
Nf3 Białe podstawiają pionka.
dxe4 Bierzesz.
Ng5 Atak na e4 i f7.
e5 Nie trzymasz się pionka e4, tylko zajmujesz środek i otwierasz gońca.
Nxe4 Białe odzyskują pionka.
f5 Gonisz skoczka i zyskujesz miejsce.
Ng3 Odwrót.
Nf6 Rozwój. Masz ładne centrum, a białe tylko skoczka na g3.`),
    w('pc-blackmar', 'Gambit Blackmara-Diemera', '1.d4 d5 2.e4', `
d4 Centrum.
d5 Centrum.
e4 Białe oddają pionka za atak.
dxe4 Bierzesz.
Nc3 Atak na e4.
Nf6 Obrona.
f3 Białe chcą otworzyć linię f.
exf3 Bierzesz drugi raz.
Nxf3 Białe mają rozwój za pionka.
Bg4 Wiążesz najlepszego skoczka.
h3 Pytanie do gońca.
Bxf3 Wymieniasz atakującą figurę.
Qxf3 Odbicie.
c6 Podpierasz środek i bronisz b7. Masz pionka więcej i zdrową pozycję.`),
    w('pc-ponziani', 'Partia Ponzianiego', '1.e4 e5 2.Nf3 Nc6 3.c3', `
e4 Centrum.
e5 Centrum.
Nf3 Atak na e5.
Nc6 Obrona.
c3 Białe chcą d4.
Nf6 Od razu atakujesz e4, bo skoczek nie ma już pola c3.
d4 Centrum.
exd4 Wymieniasz, zamiast wchodzić w ostre linie po Nxe4.
e5 Pionek goni skoczka.
Nd5 Skoczek staje mocno w środku.
cxd4 Odbicie.
d6 Rozbijasz centrum białych.
Bb5 Związanie skoczka c6.
dxe5 Bierzesz, zanim białe umocnią środek.
Nxe5 Drugi atak na związanego skoczka c6.
Bb4+ Szach z rozwojem. Zaraz roszada.`),
  ]),
]
