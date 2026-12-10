import { Stethoscope } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import {
  diasParaPrazo,
  formatBRL,
  nivelPrazo,
  pendenciaConta,
  rotuloConvenio,
  rotuloPrazo,
  type Conta,
  type NivelPrazo,
} from "@/lib/mock-data";

const ESTILO_PRAZO: Record<NivelPrazo, { pill: string; barra: string }> = {
  vencido: { pill: "bg-danger-soft text-danger-foreground", barra: "bg-danger" },
  proximo: { pill: "bg-warning-soft text-warning-foreground", barra: "bg-warning" },
  ok: { pill: "text-muted-foreground", barra: "" },
};

/** Prazo em poucas letras para caber no canto do card; o texto completo vai no title. */
function prazoCurto(conta: Conta) {
  const d = diasParaPrazo(conta);
  if (d < 0) return `Vencida há ${-d}d`;
  if (d === 0) return "Vence hoje";
  if (d <= 3) return `Vence em ${d}d`;
  return conta.prazo.slice(0, 5);
}

export function ContaCard({
  conta,
  draggable,
  onClick,
  onDragStart,
  selecionando = false,
  selecionada = false,
}: {
  conta: Conta;
  draggable: boolean;
  onClick: () => void;
  onDragStart: (e: React.DragEvent) => void;
  /** No modo de seleção o clique marca o card em vez de abrir o detalhe. */
  selecionando?: boolean;
  selecionada?: boolean;
}) {
  const nivel = nivelPrazo(conta);
  const estilo = ESTILO_PRAZO[nivel];
  const honorario = conta.tipo === "Honorários médicos";
  const pendencia = pendenciaConta(conta);

  return (
    <div
      draggable={draggable && !selecionando}
      onDragStart={onDragStart}
      onClick={onClick}
      role="button"
      tabIndex={0}
      aria-pressed={selecionando ? selecionada : undefined}
      onKeyDown={(e) => e.key === "Enter" && onClick()}
      className={`card-surface relative w-full overflow-hidden px-3.5 py-3 text-left transition-shadow hover:shadow-md ${
        draggable && !selecionando ? "cursor-grab active:cursor-grabbing" : "cursor-pointer"
      } ${honorario ? "border-honorario/30 bg-honorario-soft/60" : ""} ${
        selecionada ? "ring-2 ring-stage-1 ring-offset-1" : ""
      }`}
    >
      {nivel !== "ok" && (
        <span className={`absolute inset-y-0 left-0 w-[3px] ${estilo.barra}`} aria-hidden />
      )}

      <div className="flex items-center gap-2">
        {selecionando && (
          <Checkbox
            checked={selecionada}
            aria-label={`Selecionar ${conta.id}`}
            // O card inteiro já alterna a seleção; o checkbox é só indicador.
            tabIndex={-1}
            onClick={(e) => e.preventDefault()}
          />
        )}
        <p className="text-sm font-semibold text-foreground">{conta.id}</p>
        {honorario && (
          <Stethoscope
            className="size-3.5 shrink-0 text-honorario"
            aria-label="Honorários médicos"
          />
        )}
        <span
          className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${estilo.pill}`}
          title={rotuloPrazo(conta)}
        >
          {prazoCurto(conta)}
        </span>
      </div>

      <p className="mt-0.5 truncate text-xs text-muted-foreground">
        {honorario && conta.medico ? conta.medico : conta.hospital}
      </p>

      <div className="mt-3 flex items-baseline justify-between gap-2">
        <p className="font-mono text-[15px] font-semibold tracking-tight text-foreground">
          {formatBRL(conta.valor)}
        </p>
        <span className="truncate text-xs text-muted-foreground">{rotuloConvenio(conta)}</span>
      </div>

      {pendencia && (
        <p className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-danger-foreground">
          <span className="size-1.5 shrink-0 rounded-full bg-danger" aria-hidden />
          {pendencia}
        </p>
      )}
    </div>
  );
}
