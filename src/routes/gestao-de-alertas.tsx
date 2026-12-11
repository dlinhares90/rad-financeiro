import { Link, createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  BellRing,
  CalendarClock,
  Lock,
  Paperclip,
  Pencil,
  Plus,
  Trash2,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAppStore } from "@/lib/app-store";
import {
  TIPOS_REGRA,
  avaliarRegra,
  descreverRegra,
  nomeTipoRegra,
  novaRegra,
  type RegraAlerta,
  type TipoRegra,
} from "@/lib/alertas";
import { CONVENIOS, categoriasDe } from "@/lib/mock-data";

export const Route = createFileRoute("/gestao-de-alertas")({
  head: () => ({
    meta: [
      { title: "Gestão de Alertas — HMV Financeiro" },
      {
        name: "description",
        content:
          "Regras de alerta da instituição: prazo de vencimento, contas sem anexo e valor por convênio.",
      },
    ],
  }),
  component: GestaoAlertasPage,
});

const ICONE: Record<TipoRegra, typeof BellRing> = {
  prazo: CalendarClock,
  "sem-anexo": Paperclip,
  "valor-convenio": Wallet,
};

function GestaoAlertasPage() {
  const { regras, contas, salvarRegra, removerRegra, podeGerirAlertas } = useAppStore();
  const [edit, setEdit] = useState<RegraAlerta | null>(null);

  if (!podeGerirAlertas) {
    return (
      <AppShell
        title="Gestão de Alertas"
        sub="Regras que avisam quando uma conta fica sem documento, passa de um valor ou se aproxima do prazo."
      >
        <div className="p-4 md:p-6">
          <div className="card-surface mx-auto max-w-md p-8 text-center">
            <Lock className="mx-auto size-6 text-muted-foreground" />
            <p className="mt-2 text-sm font-semibold">Acesso restrito ao administrador</p>
            <p className="mt-1 text-xs text-muted-foreground">
              As regras de alerta são definidas pela administração. Você continua recebendo os
              avisos das suas contas no sino.
            </p>
            <Button asChild size="sm" variant="outline" className="mt-4">
              <Link to="/fluxo-de-contas">Ir para o Fluxo de Contas</Link>
            </Button>
          </div>
        </div>
      </AppShell>
    );
  }

  const abrirNova = (tipo: TipoRegra = "prazo") => setEdit({ ...novaRegra(), tipo });

  return (
    <AppShell
      title="Gestão de Alertas"
      sub="Regras que avisam quando uma conta fica sem documento, passa de um valor ou se aproxima do prazo."
    >
      <div className="space-y-5 p-4 md:p-6">
        <div className="card-surface flex flex-wrap items-center justify-between gap-3 p-4 md:p-5">
          <div className="max-w-2xl">
            <h2 className="text-sm font-semibold">Regras de alerta</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              As regras valem para todos os usuários: cada responsável é avisado no sino sobre as
              próprias contas, e administradores sobre a esteira inteira. Só administradores acessam
              esta página.
            </p>
          </div>
          <Button size="sm" onClick={() => abrirNova()}>
            <Plus className="size-4" /> Nova regra
          </Button>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {TIPOS_REGRA.map((t) => {
            const Icone = ICONE[t.tipo];
            return (
              <button
                key={t.tipo}
                type="button"
                onClick={() => abrirNova(t.tipo)}
                className="card-surface flex cursor-pointer items-start gap-3 p-4 text-left transition-shadow hover:shadow-lg"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-secondary text-foreground">
                  <Icone className="size-4" />
                </span>
                <span>
                  <span className="block text-sm font-semibold">{t.nome}</span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">{t.descricao}</span>
                  <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-stage-1">
                    <Plus className="size-3" /> Criar regra
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {regras.length === 0 ? (
          <div className="card-surface p-8 text-center">
            <BellRing className="mx-auto size-6 text-muted-foreground" />
            <p className="mt-2 text-sm font-medium">Nenhuma regra cadastrada</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Escolha um dos tipos acima para criar o primeiro alerta.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {regras.map((r) => (
              <CartaoRegra
                key={r.id}
                regra={r}
                alertas={avaliarRegra(r, contas).length}
                onAtivar={(ativa) => salvarRegra({ ...r, ativa })}
                onEditar={() => setEdit(r)}
                onRemover={() => {
                  removerRegra(r.id);
                  toast.success(`Regra "${r.nome}" removida.`);
                }}
              />
            ))}
          </div>
        )}
      </div>

      <RegraDialog
        regra={edit}
        onClose={() => setEdit(null)}
        onSalvar={(r) => {
          salvarRegra(r);
          toast.success(
            r.id ? "Regra atualizada." : "Regra criada. Os alertas já vão para o sino.",
          );
          setEdit(null);
        }}
      />
    </AppShell>
  );
}

function CartaoRegra({
  regra,
  alertas,
  onAtivar,
  onEditar,
  onRemover,
}: {
  regra: RegraAlerta;
  /** Quantos alertas a regra gera agora na esteira inteira. */
  alertas: number;
  onAtivar: (ativa: boolean) => void;
  onEditar: () => void;
  onRemover: () => void;
}) {
  const Icone = ICONE[regra.tipo];
  return (
    <div className={`card-surface p-4 ${regra.ativa ? "" : "opacity-60"}`}>
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-navy text-navy-foreground">
          <Icone className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">{regra.nome}</p>
          <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
            {nomeTipoRegra(regra.tipo)}
          </p>
        </div>
        <Switch
          checked={regra.ativa}
          onCheckedChange={onAtivar}
          aria-label={regra.ativa ? "Desativar regra" : "Ativar regra"}
        />
      </div>

      <p className="mt-3 text-xs text-foreground">{descreverRegra(regra)}</p>

      <p className="mt-2 text-xs text-muted-foreground">
        {alertas === 0
          ? "Nenhuma conta atende à condição agora."
          : `${alertas} ${alertas === 1 ? "alerta" : "alertas"} no momento`}
      </p>

      <div className="mt-3 flex justify-end gap-1">
        <Button variant="ghost" size="sm" onClick={onEditar}>
          <Pencil className="size-3.5" /> Editar
        </Button>
        <Button variant="ghost" size="sm" className="text-danger" onClick={onRemover}>
          <Trash2 className="size-3.5" /> Excluir
        </Button>
      </div>
    </div>
  );
}

function RegraDialog({
  regra,
  onClose,
  onSalvar,
}: {
  regra: RegraAlerta | null;
  onClose: () => void;
  onSalvar: (r: RegraAlerta) => void;
}) {
  const { contas } = useAppStore();
  const [form, setForm] = useState<RegraAlerta | null>(regra);
  const [regraOrigem, setRegraOrigem] = useState(regra);

  // Reinicia o formulário quando o diálogo abre com outra regra.
  if (regra !== regraOrigem) {
    setRegraOrigem(regra);
    setForm(regra);
  }

  const previa = useMemo(() => (form ? avaliarRegra(form, contas).length : 0), [form, contas]);

  if (!form) return null;
  const set = (parcial: Partial<RegraAlerta>) => setForm({ ...form, ...parcial });

  const salvar = () => {
    if (form.tipo === "prazo" && (!Number.isFinite(form.diasAntes) || form.diasAntes < 0)) {
      toast.error("Informe a quantidade de dias antes do vencimento.");
      return;
    }
    if (form.tipo === "valor-convenio" && !(form.valorLimite > 0)) {
      toast.error("Informe um valor maior que zero.");
      return;
    }
    onSalvar({ ...form, nome: form.nome.trim() || nomeTipoRegra(form.tipo) });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{form.id ? "Editar regra" : "Nova regra de alerta"}</DialogTitle>
          <DialogDescription>
            Vale para todos os usuários: cada responsável é notificado no sino sobre as próprias
            contas.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label htmlFor="nome-regra" className="text-xs">
              Nome da regra
            </Label>
            <Input
              id="nome-regra"
              className="mt-1"
              value={form.nome}
              placeholder={nomeTipoRegra(form.tipo)}
              onChange={(e) => set({ nome: e.target.value })}
            />
          </div>

          <div>
            <Label className="text-xs">Tipo de alerta</Label>
            <div className="mt-1 grid gap-2 sm:grid-cols-3">
              {TIPOS_REGRA.map((t) => {
                const Icone = ICONE[t.tipo];
                const ativo = form.tipo === t.tipo;
                return (
                  <button
                    key={t.tipo}
                    type="button"
                    aria-pressed={ativo}
                    onClick={() => set({ tipo: t.tipo })}
                    className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-left text-xs transition-colors ${
                      ativo
                        ? "border-navy bg-navy text-navy-foreground"
                        : "border-border hover:bg-secondary"
                    }`}
                  >
                    <Icone className="size-4 shrink-0" />
                    {t.nome}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className={categoriasDe(form.convenio).length > 0 ? "grid gap-3 sm:grid-cols-2" : ""}
          >
            <div>
              <Label className="text-xs">Convênio</Label>
              <Select
                value={form.convenio}
                // Trocar o convênio descarta a categoria do anterior.
                onValueChange={(v) => set({ convenio: v, categoria: "todas" })}
              >
                <SelectTrigger className="mt-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todos">Todos os convênios</SelectItem>
                  {CONVENIOS.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {categoriasDe(form.convenio).length > 0 && (
              <div>
                <Label className="text-xs">Categoria</Label>
                <Select value={form.categoria} onValueChange={(v) => set({ categoria: v })}>
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="todas">Todas as categorias</SelectItem>
                    {categoriasDe(form.convenio).map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {form.tipo === "prazo" && (
            <div>
              <Label htmlFor="dias" className="text-xs">
                Avisar quantos dias antes do vencimento?
              </Label>
              <div className="mt-1 flex items-center gap-2">
                <Input
                  id="dias"
                  type="number"
                  min={0}
                  max={60}
                  className="w-24"
                  value={Number.isFinite(form.diasAntes) ? form.diasAntes : ""}
                  onChange={(e) => set({ diasAntes: e.target.valueAsNumber })}
                />
                <span className="text-xs text-muted-foreground">
                  dias. Contas já vencidas também são avisadas.
                </span>
              </div>
            </div>
          )}

          {form.tipo === "sem-anexo" && (
            <p className="rounded-md bg-secondary/70 p-3 text-xs text-muted-foreground">
              Avisa toda conta sem nenhum documento anexado. O alerta para de valer assim que um
              documento é anexado pelo detalhe da conta.
            </p>
          )}

          {form.tipo === "valor-convenio" && (
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="valor" className="text-xs">
                  Valor limite (R$)
                </Label>
                <Input
                  id="valor"
                  type="number"
                  min={0}
                  step={500}
                  className="mt-1"
                  value={Number.isFinite(form.valorLimite) ? form.valorLimite : ""}
                  onChange={(e) => set({ valorLimite: e.target.valueAsNumber })}
                />
              </div>
              <div>
                <Label className="text-xs">Comparar</Label>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  {(
                    [
                      ["conta", "Cada conta"],
                      ["total", "Soma"],
                    ] as const
                  ).map(([modo, rotulo]) => (
                    <button
                      key={modo}
                      type="button"
                      aria-pressed={form.modoValor === modo}
                      onClick={() => set({ modoValor: modo })}
                      className={`h-9 cursor-pointer rounded-md border px-3 text-xs transition-colors ${
                        form.modoValor === modo
                          ? "border-navy bg-navy text-navy-foreground"
                          : "border-border hover:bg-secondary"
                      }`}
                    >
                      {rotulo}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="rounded-md border border-border p-3 text-xs">
            <p className="font-medium">{descreverRegra(form)}</p>
            <p className="mt-1 text-muted-foreground">
              Hoje esta regra geraria{" "}
              <span className="font-semibold text-foreground">
                {previa} {previa === 1 ? "alerta" : "alertas"}
              </span>{" "}
              na esteira inteira.
            </p>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={salvar}>{form.id ? "Salvar" : "Criar regra"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
