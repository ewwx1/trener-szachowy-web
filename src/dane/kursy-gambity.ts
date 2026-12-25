// Gambit Halloween i gambit szkocki. Format wiersza: ruch, spacja, dlaczego; „?” po ruchu = celowo pokazany błąd.
// Ruchy i oceny sprawdzone Stockfishem (testy/debiuty.test.ts).
import { kurs, w } from './format.ts'

const UWAGA = 'Ten gambit jest niepoprawny: po 4.Nxe5 Stockfish daje czarnym przewagę, a po najlepszej obronie (5...Ng6) około 2 pionków. Działa tylko na rywala, który nie zna odpowiedzi.'

const START = `
e4 Zajmujesz centrum.
e5 Czarne robią to samo.
Nf3 Atakujesz e5.
Nc6 Skoczek broni e5.
Nc3 Trzeci skoczek w grze.
Nf6 Partia czterech skoczków.
Nxe5? Gambit Halloween: oddajesz skoczka za pionka, żeby pionkami d i e gonić czarne figury. Obiektywnie to błąd.
Nxe5 Czarne biorą skoczka.
d4 Atakujesz skoczka i zajmujesz całe centrum.`

export const KURSY_GAMBITY = [
  kurs('halloween', 'Gambit Halloween', 'w', 'gambity', '1.e4 e5 2.Nf3 Nc6 3.Nc3 Nf6 4.Nxe5', [
    'Po 4...Nxe5 graj d4, potem goń skoczki pionkami d5, f4 i e5.',
    'To gambit na niespodziankę: przy dobrej obronie zostajesz bez figury za pionka.',
    'W partii z botem aplikacja oznaczy 4.Nxe5 jako błąd, bo tak ocenia Stockfish.',
  ], [
    w('ha-pulapka', 'Pułapka z filmu: zysk hetmana', 'gdy czarne mylą się z 8...Qe7 i 9...Ng8', START + `
Nc6 Skoczek wraca. To nie najlepsze, lepsze jest 5...Ng6.
d5 Gonisz skoczka dalej.
Ne5 Skoczek skacze w środek.
f4 Znów go atakujesz.
Ng6 Skoczek chowa się na g6.
e5 Teraz atakujesz drugiego skoczka, na f6.
Qe7? Czarne wiążą pionka e5 z Twoim królem. Lepsze było cofnięcie 8...Ng8.
Qe2 Zasłaniasz króla i zdejmujesz związanie.
Ng8? Skoczek wraca do domu. To przegrywa. Trzeba było grać 9...d6.
d6 Pionek atakuje hetmana i rozcina pozycję czarnych.
cxd6 Czarne biją pionka.
Nd5 Skoczek atakuje hetmana na e7.
Qd8 Hetman też wraca do domu.
Nc7+ Ofiara skoczka z szachem: hetman musi bić.
Qxc7 Jedyny sposób na tego skoczka.
exd6+ Szach z odsłony od hetmana e2, a pionek jednocześnie atakuje hetmana c7.
Be7 Czarne zasłaniają króla i tracą hetmana.
dxc7 Bierzesz hetmana. Partia jest wygrana.`, UWAGA),
    w('ha-ng6', 'Najlepsza obrona: 5...Ng6', 'tak gra ktoś, kto zna gambit', START + `
Ng6 Najlepszy ruch: skoczek nie staje pionkom na drodze. Czarne mają około 2 pionków przewagi.
e5 Przepędzasz skoczka z f6.
Ng8 Skoczek spokojnie wraca. Figura więcej jest warta tempa.
Bc4 Celujesz w f7.
d5 Czarne oddają pionka, żeby otworzyć gońce.
Bxd5 Bierzesz i dalej patrzysz na f7.
c6 Czarne pytają gońca.
Bb3 Goniec zostaje na przekątnej do f7.
Be6 Czarne zasłaniają f7. Masz za figurę dwa pionki i centrum, ale stoisz wyraźnie gorzej.`, UWAGA),
    w('ha-ng8', 'Obrona 5...Nc6 z 8...Ng8', 'gdy czarne nie wpadają w pułapkę', START + `
Nc6 Skoczek wraca na c6.
d5 Gonisz go.
Ne5 Skoczek w środku.
f4 Atakujesz go drugi raz.
Ng6 Odwrót.
e5 Atakujesz skoczka f6.
Ng8 Spokojny odwrót. Czarne stoją trochę lepiej.
d6 Wbijasz klin, który utrudnia czarnym rozwój.
cxd6 Czarne go biją.
exd6 Pionek na d6 dalej dusi pozycję czarnych.
Qf6 Hetman wychodzi i celuje w f4. Pozycja jest ostra, silnik woli czarne.`, UWAGA),
    w('ha-d6', 'Ratunek po 8...Qe7: 9...d6', 'gdy czarne oddają figurę z powrotem', START + `
Nc6 Skoczek wraca.
d5 Gonisz go.
Ne5 Skok w środek.
f4 Znów atak.
Ng6 Odwrót.
e5 Atak na skoczka f6.
Qe7? Związanie pionka e5. Lepsze było 8...Ng8.
Qe2 Zdejmujesz związanie.
d6 Najlepsze teraz: czarne uderzają w e5 i rezygnują z ucieczki skoczkiem.
exf6 Odzyskujesz figurę.
Qxe2+ Czarne wymieniają hetmany.
Bxe2 Odbicie gońcem.
gxf6 Czarne odbijają pionka.
O-O Masz pionka więcej i lepszą pozycję.`, UWAGA),
    w('ha-bb4', 'Kontratak 6...Bb4', 'gdy czarne wiążą skoczka c3', START + `
Nc6 Skoczek wraca.
d5 Atakujesz go.
Bb4 Zamiast uciekać, czarne wiążą skoczka c3 i szykują Nxe4.
dxc6 Bierzesz figurę z powrotem.
Nxe4 Czarne atakują c3 drugi raz.
Qd4 Hetman atakuje skoczka e4 i broni c3.
Qe7 Czarne bronią skoczka i szykują odkryty atak na króla.
Be3 Rozwijasz się i szykujesz długą roszadę.
O-O Król czarnych schowany.
Bd3 Atakujesz skoczka e4.
Nxc3 Czarne wymieniają go.
bxc3 Odbijasz pionkiem. Czarne stoją odrobinę lepiej, ale gra jest otwarta.`, UWAGA),
    w('ha-nb8', 'Odwrót do domu: 6...Nb8', 'gdy czarne wolą się schować', START + `
Nc6 Skoczek wraca.
d5 Gonisz go.
Nb8 Skoczek wraca aż na b8.
e5 Atakujesz drugiego skoczka.
Ng8 Oba czarne skoczki stoją w domu.
d6 Klin w obozie czarnych.
cxd6 Czarne biją.
exd6 Pionek blokuje rozwój czarnych.
Qf6 Hetman wychodzi, bo inne figury nie mogą.
Nb5 Grozisz Nc7+.
Nc6 Skoczek rozwija się i rywal pilnuje c7. Czarne mają przewagę, ale muszą grać dokładnie.`, UWAGA),
  ]),

  kurs('gambit-szkocki', 'Gambit szkocki', 'w', 'gambity', '1.e4 e5 2.Nf3 Nc6 3.d4 exd4 4.Bc4', [
    'Nie odbijaj od razu pionka d4, tylko rozwiń gońca na c4.', 'Atakuj f7 i gon skoczka f6 ruchem e5.', 'Roszada, potem f3 przepędza skoczka z e4.',
  ], [
    w('sz-gambit', 'Gambit szkocki', 'oddajesz pionka d4 za szybki atak', `
e4 Centrum.
e5 Centrum czarnych.
Nf3 Atak na e5.
Nc6 Obrona e5.
d4 Otwarcie.
exd4 Czarne biorą pionka.
Bc4 Nie odbijasz. Goniec celuje w f7, a pionek d4 poczeka.
Nf6 Najlepsza odpowiedź: rozwój z atakiem na e4.
e5 Gonisz skoczka.
d5 Kontratak na gońca, który ratuje czarne.
Bb5 Goniec wiąże skoczka c6.
Ne4 Skoczek zajmuje środek.
Nxd4 Dopiero teraz odzyskujesz pionka i naciskasz c6.
Bd7 Czarne zdejmują związanie.
Bxc6 Wymiana psuje pionki czarnych.
bxc6 Odbicie.
O-O Król bezpieczny, zaraz zagrasz f3 i przepędzisz skoczka.`),
  ]),
]
