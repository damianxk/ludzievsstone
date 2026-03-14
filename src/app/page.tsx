import { CreateLobbyForm } from "@/components/lobby/CreateLobbyForm"
import { JoinLobbyForm } from "@/components/lobby/JoinLobbyForm"

export default function HomePage() {
  return (
    <div className="space-y-8">
      <div className="text-center space-y-3">
        <div className="text-6xl sm:text-7xl">🪨</div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">Stone Game</h1>
        <p className="text-muted-foreground text-base sm:text-lg">
          Ludzie vs Kamienie — kto wygra?
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <CreateLobbyForm />
        <JoinLobbyForm />
      </div>

      <div className="text-center text-sm text-muted-foreground space-y-1 pb-4">
        <p>Odpowiadaj na pytania, unikaj odpowiedzi kamienia.</p>
        <p>Grasz z drużyną — punkty są wspólne!</p>
      </div>
    </div>
  )
}
