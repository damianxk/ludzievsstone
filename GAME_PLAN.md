# Stone Game — Plan Gry

## Koncept

Gra multiplayer: **Ludzie vs Kamienie**.
Gracze odpowiadają na pytania (odpowiedź: 0, 1 lub 2). "Kamień" losuje odpowiedź (0, 1, 2).
Jeśli gracz trafi tę samą odpowiedź co kamień — przegrywa turę. Jeśli nie — wygrywa.

**Kluczowa zasada: system kolejkowy** — w każdej turze odpowiada tylko JEDNA osoba.
Kolejność to lista graczy w lobby (od pierwszego do ostatniego), potem od nowa.
Gramy do ustalonej liczby punktów (np. 5). Punkty są wspólne dla drużyny (ludzie vs kamień).

---

## Tech Stack

| Warstwa | Technologia | Powód |
|---|---|---|
| Frontend | **Next.js 15 (App Router)** | SSR, routing, React Server Components |
| WebSocket | **PartyKit** | Real-time, edge, dedykowany do multiplayer |
| Baza danych | **Supabase (PostgreSQL)** | Auth, DB, storage — hojny darmowy tier |
| Hosting | **Vercel** | Darmowy, natywna integracja z Next.js |
| Styling | **Tailwind CSS + shadcn/ui** | Szybki development, ładne komponenty |
| State | **Zustand** | Lekki state management |
| Walidacja | **Zod** | Wspólne schema walidacji client ↔ server |

---

## Architektura — Optymalizacja & Rozwojowość

### 1. Shared types — jeden źródło prawdy

Typy i schema zdefiniowane RAZ w `src/shared/`, używane zarówno przez klienta jak i serwer PartyKit.
Dodanie nowego eventu = dodanie go w jednym miejscu, TypeScript pilnuje reszty.

```
src/shared/
├── schemas.ts      # Zod schemas — walidacja wiadomości WS
├── types.ts        # Typy wynikające ze schemas (z.infer)
└── constants.ts    # TIMER_DURATION, MAX_PLAYERS, CODE_LENGTH itp.
```

### 2. State machine — logika gry jako automat stanów

Gra jako czysty automat stanów (pure function). Łatwe do:
- testowania (input → output, bez side effects)
- rozszerzania (nowy stan = nowy case)
- debugowania (cały stan jest serializowalny)

```typescript
// Stany: waiting → playing → paused → playing → finished
//                    ↑                              │
//                    └──────── play_again ───────────┘

type GameAction =
  | { type: "join"; player: Player }
  | { type: "leave"; playerId: string }
  | { type: "start_game"; categoryId: string; targetScore: number }
  | { type: "answer"; answer: 0 | 1 | 2 }
  | { type: "timeout" }
  | { type: "pause"; playerId: string }
  | { type: "resume" }
  | { type: "play_again" }

// Czysta funkcja — cała logika gry
function gameReducer(state: LobbyState, action: GameAction): {
  state: LobbyState
  effects: SideEffect[]  // eventy do wysłania klientom
}
```

**Dlaczego `effects`?** Reducer nie wysyła wiadomości — zwraca listę efektów.
PartyKit handler je wykonuje. Separacja logiki od I/O.

### 3. Message handler — registry pattern

Zamiast gigantycznego switch/case w PartyKit, handler rejestruje akcje:

```typescript
// party/handlers/answer.ts
export const handleAnswer: MessageHandler<AnswerMessage> = (state, msg, sender) => {
  // logika...
}

// party/lobby.ts — czysto, rozszerzalnie
const handlers: Record<string, MessageHandler> = {
  join: handleJoin,
  answer: handleAnswer,
  pause: handlePause,
  // dodanie nowej akcji = 1 plik + 1 linia tutaj
}
```

### 4. WebSocket — eventy, nie pełny stan

Klient dostaje pełny stan TYLKO przy połączeniu (sync).
Potem serwer wysyła **delta eventy** — tylko to co się zmieniło:

```
Połączenie:     → { type: "sync", state: FullLobbyState }
Potem:          → { type: "player_joined", player }      // NIE cały stan
                → { type: "score_update", score }         // NIE cały stan
                → { type: "new_turn", ... }
```

Klient aktualizuje swój Zustand store na podstawie eventów.
Mniejszy payload = mniejszy lag = lepsza responsywność.

### 5. Zustand — selektory, zero niepotrzebnych renderów

```typescript
// Store podzielony na slice'y
const useGameStore = create<GameStore>((set) => ({
  lobby: null,
  game: null,
  // ...
}))

// Komponenty subskrybują TYLKO to czego potrzebują
const score = useGameStore(s => s.game?.score)        // ScoreBoard
const activePlayer = useGameStore(s => s.activePlayer) // PlayerQueue
const status = useGameStore(s => s.lobby?.status)      // GameView
// Zmiana score NIE rerenderuje PlayerQueue
```

### 6. Pytania — batch prefetch

Serwer PartyKit pobiera paczkę pytań na start gry (np. 20), nie jedno po jednym.
Zero czekania między turami.

```typescript
// Na "start_game" — pobierz pulę pytań z Supabase
const questions = await fetchQuestions(categoryId, count: 20)
// Serwuj z pamięci, doładuj gdy pula < 5
```

### 7. Komponent lazy loading

Strona główna nie ładuje kodu gry. Gra nie ładuje formularzy lobby.

```typescript
// lobby/[code]/page.tsx
const GameView = dynamic(() => import("@/components/GameView"), { ssr: false })
const LobbyView = dynamic(() => import("@/components/LobbyView"))
```

### 8. Question provider — abstrakcja źródła pytań

```typescript
interface QuestionProvider {
  getQuestions(categoryId: string, count: number): Promise<Question[]>
  getCategories(): Promise<Category[]>
}

// Dziś: SupabaseQuestionProvider
// Jutro: APIQuestionProvider, StaticQuestionProvider, AIQuestionProvider
```

Zmiana źródła pytań = 1 nowa klasa, 0 zmian w logice gry.

---

## Flow Aplikacji

```
STRONA GLOWNA
├── "Stwórz lobby" → tworzy lobby, dostaje KOD (np. "ABCD12")
└── "Dołącz do gry" → wpisuje KOD → jeśli lobby ma hasło → wpisuje hasło → dołącza

LOBBY (poczekalnia)
├── Widoczna lista graczy
├── Host wybiera kategorię pytań
├── Host ustawia do ilu gramy (np. 5)
├── Host startuje grę
├── Nowi gracze mogą dołączać w każdym momencie (lobby + w trakcie gry)
└── KOD lobby widoczny do udostępnienia

GRA (ten sam ekran co lobby, zmienia się widok)
├── Wskazanie kto teraz odpowiada (kolejka)
├── Pytanie + 3 opcje
├── Timer (15s) — tylko aktywny gracz odpowiada
├── Kamień losuje
├── Wynik tury
├── Następny gracz w kolejce
└── Powtarzaj aż ktoś wygra (ludzie lub kamień)

KONIEC GRY
├── Podsumowanie (ludzie X — Y kamień)
├── "Zagraj ponownie" (nowa gra, ten sam lobby)
└── "Wróć do lobby"
```

---

## Mechanika Gry — Szczegóły

### System kolejkowy

```
Gracze w lobby: [Ania, Bartek, Celina, Darek]

Tura 1: Ania odpowiada     → kamień losuje → wynik
Tura 2: Bartek odpowiada   → kamień losuje → wynik
Tura 3: Celina odpowiada   → kamień losuje → wynik
Tura 4: Darek odpowiada    → kamień losuje → wynik
Tura 5: Ania odpowiada     → ... (od nowa)

Jeśli w trakcie gry dołączy Ewa → trafia na koniec kolejki:
[Ania, Bartek, Celina, Darek, Ewa]
```

### Punktacja

Punkty są **wspólne drużynowe** — ludzie vs kamień:

| Wynik tury | Efekt |
|---|---|
| Gracz ≠ Kamień | Ludzie +1 punkt |
| Gracz = Kamień | Kamień +1 punkt |
| Timeout (brak odpowiedzi) | Kamień +1 punkt, kolejka idzie dalej |

Gra kończy się gdy ludzie LUB kamień osiągną target score.

### Dołączanie w trakcie gry

- Nowy gracz wpisuje KOD lobby
- Jeśli gra trwa — dołącza i widzi aktualny stan (wynik, kto odpowiada)
- Trafia na koniec kolejki
- Czeka na swoją turę

### Pauza

- **Każdy gracz** może zapauzować grę w dowolnym momencie
- Pauza natychmiast zatrzymuje timer i blokuje odpowiadanie
- Wszyscy widzą kto zapauzował i overlay "Gra wstrzymana"
- **Tylko host** może odpauzować (wznowić grę)
- Po odpauzowaniu timer resetuje się do pełnych 15s dla aktualnej tury
- Jeśli gracz pauzuje w trakcie czyjejś tury — ta tura jest "zamrożona", nie przepada

---

## Struktura Projektu

```
stone-game/
├── src/
│   ├── app/
│   │   ├── page.tsx                    # Strona główna (stwórz/dołącz)
│   │   ├── layout.tsx                  # Root layout
│   │   └── lobby/
│   │       └── [code]/
│   │           └── page.tsx            # Lobby + gra (jeden widok)
│   │
│   ├── shared/                         # WSPÓLNE client + server
│   │   ├── schemas.ts                  # Zod schemas (walidacja WS messages)
│   │   ├── types.ts                    # TypeScript types (z.infer ze schemas)
│   │   ├── constants.ts                # TIMER_DURATION, MAX_PLAYERS, itp.
│   │   └── game-logic.ts              # gameReducer — czysta logika gry
│   │
│   ├── components/
│   │   ├── ui/                         # shadcn/ui
│   │   ├── lobby/
│   │   │   ├── CreateLobbyForm.tsx
│   │   │   ├── JoinLobbyForm.tsx
│   │   │   └── LobbyView.tsx
│   │   └── game/
│   │       ├── GameView.tsx
│   │       ├── QuestionCard.tsx
│   │       ├── StoneResult.tsx
│   │       ├── ScoreBoard.tsx
│   │       ├── PlayerQueue.tsx
│   │       ├── Timer.tsx
│   │       ├── PauseOverlay.tsx
│   │       └── GameOver.tsx
│   │
│   ├── lib/
│   │   ├── supabase.ts                 # Supabase client
│   │   ├── partykit.ts                 # PartyKit connection hook
│   │   └── utils.ts                    # Generowanie kodów itp.
│   │
│   ├── stores/
│   │   └── gameStore.ts                # Zustand — selektory per komponent
│   │
│   └── hooks/
│       ├── usePartySocket.ts           # Hook: połączenie WS + event routing
│       └── useGameActions.ts           # Hook: wysyłanie akcji (answer, pause...)
│
├── party/
│   ├── lobby.ts                        # PartyKit entry — routing do handlerów
│   ├── handlers/                       # Handlery per akcja
│   │   ├── join.ts
│   │   ├── answer.ts
│   │   ├── pause.ts
│   │   ├── start.ts
│   │   └── index.ts                    # Registry handlerów
│   └── providers/
│       └── questions.ts                # QuestionProvider (Supabase)
│
├── supabase/
│   └── migrations/
│       └── 001_initial.sql
│
└── public/
    └── assets/
```

---

## Baza Danych

```sql
-- Kategorie pytań
CREATE TABLE categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    icon TEXT,
    color TEXT
);

-- Pytania
CREATE TABLE questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id UUID REFERENCES categories(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    option_0 TEXT NOT NULL,
    option_1 TEXT NOT NULL,
    option_2 TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Indexy
CREATE INDEX idx_questions_category ON questions(category_id);
```

> Stan gry (lobby, gracze, kolejka, wynik) żyje w pamięci PartyKit — nie w bazie.
> Baza trzyma tylko pytania i kategorie.

---

## WebSocket Events (PartyKit)

### Kody lobby

Lobby identyfikowane przez krótki kod (np. `ABCD12`) — 6 znaków, uppercase + cyfry.

### Events — Client → Server

```typescript
// Wszystkie walidowane przez Zod schema na serwerze
{ type: "join", playerName: string, password?: string }
{ type: "settings", categoryId: string, targetScore: number }  // host only
{ type: "start_game" }                                          // host only
{ type: "answer", answer: 0 | 1 | 2 }                          // active player only
{ type: "pause" }                                                // any player
{ type: "resume" }                                               // host only
{ type: "play_again" }                                           // host only
```

### Events — Server → Client

```typescript
// Pełny stan — TYLKO przy połączeniu
{ type: "sync", state: LobbyState }

// Delta eventy — potem
{ type: "player_joined", player: Player }
{ type: "player_left", playerId: string }
{ type: "settings_changed", settings: GameSettings }
{ type: "new_turn", activePlayerId: string, question: Question, turnNumber: number }
{ type: "turn_result", playerAnswer: number, stoneAnswer: number,
  won: boolean, score: Score }
{ type: "game_over", winner: "humans" | "stone", finalScore: Score }
{ type: "timer", seconds: number }
{ type: "paused", pausedBy: string }
{ type: "resumed" }
{ type: "error", message: string }
```

### Typy

```typescript
interface LobbyState {
  code: string
  hostId: string
  players: Player[]
  status: "waiting" | "playing" | "paused" | "finished"
  settings: GameSettings
  game: GameState | null
}

interface GameSettings {
  categoryId: string | null
  targetScore: number           // default: 5
}

interface GameState {
  score: Score
  currentPlayerIndex: number
  currentQuestion: Question | null
  turnNumber: number
  pausedBy: string | null
}

interface Score {
  humans: number
  stone: number
}

interface Player {
  id: string
  name: string
  isHost: boolean
}

interface Question {
  id: string
  text: string
  options: [string, string, string]
  category: string
}
```

---

## Fazy Implementacji

### Faza 1 — Fundament
- [ ] Setup: Next.js 15 + Tailwind + shadcn/ui + PartyKit + Zod
- [ ] `src/shared/` — types, schemas, constants, game-logic reducer
- [ ] PartyKit server z handler registry pattern
- [ ] Zustand store + usePartySocket hook

### Faza 2 — Lobby
- [ ] Strona główna: stwórz / dołącz po kodzie
- [ ] Lobby: lista graczy, ustawienia hosta, kod do udostępnienia
- [ ] Hasło opcjonalne
- [ ] Dołączanie w trakcie gry (mid-game join)

### Faza 3 — Gra
- [ ] Mechanika: kolejka → pytanie → odpowiedź → kamień → wynik
- [ ] Timer 15s (server-authoritative)
- [ ] Pauza / wznowienie
- [ ] ScoreBoard (ludzie vs kamień)
- [ ] Ekran końca + "zagraj ponownie"

### Faza 4 — Pytania z Supabase
- [ ] Supabase: tabele categories + questions
- [ ] QuestionProvider + batch prefetch
- [ ] Seed: kilka kategorii po ~20 pytań
- [ ] Wybór kategorii w lobby

### Faza 5 — Polish
- [ ] Animacja kamienia
- [ ] Responsywność (mobile first)
- [ ] UI polish (kolory, ikony kategorii)
- [ ] Dźwięki (opcjonalne)

---

## Przykładowe Kategorie Pytań

| Kategoria | Przykładowe pytanie | 0 | 1 | 2 |
|---|---|---|---|---|
| Geografia | Który kraj ma największą populację? | Indie | Chiny | USA |
| Film | Kto wyreżyserował "Incepcję"? | Spielberg | Nolan | Scorsese |
| Sport | Ile setów w meczu tenisa mężczyzn (GS)? | 3 | 5 | 7 |
| Nauka | Jaki gaz stanowi większość atmosfery? | Tlen | Azot | CO2 |
| Muzyka | Który zespół nagrał "Bohemian Rhapsody"? | Beatles | Queen | Led Zeppelin |
| Historia | W którym roku zburzono Mur Berliński? | 1987 | 1989 | 1991 |

---

## Zasady Rozwojowości

1. **Nowy event** = dodaj Zod schema + typ + handler + case w reducerze. TypeScript wyłapie brakujące miejsca.
2. **Nowy tryb gry** = nowy reducer (lub rozszerzenie istniejącego). Reszta (WS, UI) się adaptuje.
3. **Nowe źródło pytań** = nowa klasa implementująca `QuestionProvider`. Zero zmian w logice gry.
4. **Nowy komponent UI** = subskrybuje tylko swój slice ze store. Zero wpływu na resztę.
5. **Testy** = gameReducer to czysta funkcja, testowalna bez WS/DB/React.

## Notatki

- Lobby = gra — to jeden widok, zmienia się stan (waiting → playing → paused → finished)
- Stan gry żyje w PartyKit (in-memory), nie w bazie — prostota
- Baza tylko na pytania/kategorie
- Kody lobby: 6 znaków (A-Z0-9), generowane losowo
- Gracz nie potrzebuje konta — wpisuje tylko imię przy dołączaniu
- Host to pierwszy gracz który stworzył lobby
- Timer jest server-authoritative — serwer odlicza, klient wyświetla
- Cała logika gry w gameReducer — PartyKit jest tylko "transport layer"
