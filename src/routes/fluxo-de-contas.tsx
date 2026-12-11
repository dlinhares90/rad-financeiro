import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, CheckSquare, ChevronDown, Lock, Stethoscope, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ContaCard } from "@/components/ContaCard";
import { AssistenteChat } from "@/components/AssistenteChat";
import { IaSugestaoDialog, type IaEstado } from "@/components/IaSugestaoDialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useAppStore } from "@/lib/app-store";
import {
  CONVENIOS,
  categoriasDe,
  HOJE,
  STAGES,
  dataEntrada,
  prazoProximo,
  prazoVencido,
  pendenciaConta,
  stageIndex,
  stageName,
  type Conta,
  type StageId,
} from "@/lib/mock-data";

export const Route = createFileRoute("/fluxo-de-contas")({
  head: () => ({
    meta: [
      { title: "Fluxo de Contas — HMV Financeiro" },
      {
        name: "description",
        content:
          "Kanban da esteira de contas hospitalares: revisão, auditoria, autorização e faturamento.",
      },
      { property: "og:title", content: "Fluxo de Contas — HMV Financeiro" },
      {
        property: "og:description",
        content: "Acompanhe e movimente contas hospitalares pela esteira de faturamento.",
      },
    ],
  }),
  component: FluxoPage,
});

function FluxoPage() {
  const {
    contas,
    usuarios,
    moverConta,
    podeAtuar,
    podeVerTodas,
    podeVincular,
    usuarioAtual,
    vincularNovasContas,
    vincularResponsavel,
    abrirConta,
  } = useAppStore();
  const [apenasMinhas, setApenasMinhas] = useState(true);
  // Lista vazia = sem recorte por convênio (equivale a "todos").
  const [convenios, setConvenios] = useState<string[]>([]);
  const [categoriasMarcadas, setCategoriasMarcadas] = useState<string[]>([]);
  const [periodo, setPeriodo] = useState("todos");
  const [apenasVermelhos, setApenasVermelhos] = useState(false);
  const [apenasAmarelos, setApenasAmarelos] = useState(false);
  const [apenasHonorarios, setApenasHonorarios] = useState(false);
  const [apenasPendencias, setApenasPendencias] = useState(false);
  const [selecionando, setSelecionando] = useState(false);
  const [selecionadas, setSelecionadas] = useState<Set<string>>(() => new Set());
  const [responsavelLote, setResponsavelLote] = useState("");
  const [dragId, setDragId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<StageId | null>(null);
  const [retorno, setRetorno] = useState<{ conta: Conta; destino: StageId } | null>(null);
  const [justificativa, setJustificativa] = useState("");

  // Administrador vê o quadro inteiro, então o recorte por assistente não se aplica a ele.
  const filtroAtivo = apenasMinhas && !podeVerTodas;
  // Período pela data de entrada da conta na esteira; a janela inclui hoje.
  const limitePeriodo = useMemo(
    () =>
      periodo === "todos" ? null : new Date(HOJE.getTime() - (Number(periodo) - 1) * 86400000),
    [periodo],
  );

  /**
   * Marcar categorias de um convênio restringe só as contas dele; convênio sem
   * categoria marcada continua mostrando todas as suas contas.
   */
  const atendeCategoria = (c: Conta) => {
    const doConvenio = categoriasDe(c.convenio).filter((cat) => categorias.includes(cat));
    return doConvenio.length === 0 || (!!c.categoria && doConvenio.includes(c.categoria));
  };

  // Categorias só existem para os convênios selecionados que as têm (SUS, Unimed).
  const gruposCategoria = convenios
    .map((conv) => ({ convenio: conv, categorias: categoriasDe(conv) }))
    .filter((g) => g.categorias.length > 0);
  // Desmarcar o convênio descarta as categorias dele sem precisar limpar o estado.
  const categorias = categoriasMarcadas.filter((cat) =>
    gruposCategoria.some((g) => g.categorias.includes(cat)),
  );

  // Recorte antes dos atalhos de alerta e honorários, para os contadores dos
  // botões mostrarem quantas contas cada um vai deixar na tela.
  const contasRecorte = useMemo(
    () =>
      contas.filter(
        (c) =>
          (!filtroAtivo || c.assistente === usuarioAtual.nome) &&
          (convenios.length === 0 || convenios.includes(c.convenio)) &&
          atendeCategoria(c) &&
          (!limitePeriodo || dataEntrada(c) >= limitePeriodo),
      ),
    // atendeCategoria depende só de `categorias`, já listada.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [contas, filtroAtivo, usuarioAtual.nome, convenios, categorias.join("|"), limitePeriodo],
  );
  const totalVermelhos = contasRecorte.filter(prazoVencido).length;
  const totalAmarelos = contasRecorte.filter(prazoProximo).length;
  const totalHonorarios = contasRecorte.filter((c) => c.tipo === "Honorários médicos").length;
  const totalPendencias = contasRecorte.filter((c) => pendenciaConta(c)).length;

  const contasVisiveis = useMemo(
    () =>
      contasRecorte.filter(
        (c) =>
          // Vermelho e amarelo juntos somam: mostra as duas faixas.
          (!(apenasVermelhos || apenasAmarelos) ||
            (apenasVermelhos && prazoVencido(c)) ||
            (apenasAmarelos && prazoProximo(c))) &&
          (!apenasHonorarios || c.tipo === "Honorários médicos") &&
          (!apenasPendencias || !!pendenciaConta(c)),
      ),
    [contasRecorte, apenasVermelhos, apenasAmarelos, apenasHonorarios, apenasPendencias],
  );
  const filtrosAtivos =
    filtroAtivo ||
    convenios.length > 0 ||
    categorias.length > 0 ||
    !!limitePeriodo ||
    apenasVermelhos ||
    apenasAmarelos ||
    apenasHonorarios ||
    apenasPendencias;

  // Só conta como selecionado o que está na tela: filtrar esconde e tira da seleção.
  const idsSelecionados = contasVisiveis.filter((c) => selecionadas.has(c.id)).map((c) => c.id);

  const alternarSelecao = (ids: string[], marcar: boolean) =>
    setSelecionadas((prev) => {
      const prox = new Set(prev);
      for (const id of ids) {
        if (marcar) prox.add(id);
        else prox.delete(id);
      }
      return prox;
    });

  const encerrarSelecao = () => {
    setSelecionando(false);
    setSelecionadas(new Set());
    setResponsavelLote("");
  };

  const vincularLote = () => {
    if (!responsavelLote || idsSelecionados.length === 0) return;
    vincularResponsavel(idsSelecionados, responsavelLote);
    toast.success(
      `${idsSelecionados.length} ${idsSelecionados.length === 1 ? "conta vinculada" : "contas vinculadas"} a ${responsavelLote}.`,
    );
    encerrarSelecao();
  };

  // Perder a permissão de vincular (troca de usuário) encerra a seleção.
  useEffect(() => {
    if (!podeVincular) encerrarSelecao();
  }, [podeVincular]);

  const rotuloConvenios =
    convenios.length === 0
      ? "Todos os convênios"
      : convenios.length === 1
        ? convenios[0]!
        : `${convenios.length} convênios`;

  const rotuloCategorias =
    categorias.length === 0
      ? "Todas as categorias"
      : categorias.length === 1
        ? categorias[0]!
        : `${categorias.length} categorias`;

  const [ia, setIa] = useState<IaEstado | null>(null);
  const iaAberta = useRef(false);
  const picoEntrada = useRef(0);
  const etapaEntrada = STAGES[0]!.id;

  const minhasNaEntrada = useMemo(
    () =>
      contas.filter((c) => c.assistente === usuarioAtual.nome && c.stage === etapaEntrada).length,
    [contas, usuarioAtual.nome, etapaEntrada],
  );

  // Trocar de usuário reinicia a detecção, senão o pico do anterior vazaria.
  useEffect(() => {
    picoEntrada.current = 0;
    iaAberta.current = false;
    setIa(null);
  }, [usuarioAtual.id]);

  // Quando o usuário zera a própria fila de Entrada da Conta, a IA repõe o mesmo
  // volume que ele avançou no ciclo — o ritmo diário dele. Guardamos o pico da
  // fila, e não a contagem anterior: esta cairia 2 → 1 → 0 e renderia média 1.
  useEffect(() => {
    if (podeVerTodas) return;
    const pico = Math.max(picoEntrada.current, minhasNaEntrada);
    if (minhasNaEntrada === 0 && pico > 0 && !iaAberta.current) {
      iaAberta.current = true;
      picoEntrada.current = 0;
      setIa({ fase: "analisando", media: pico, novas: [] });
      return;
    }
    picoEntrada.current = pico;
  }, [minhasNaEntrada, podeVerTodas]);

  const iaFase = ia?.fase;
  const iaMedia = ia?.media;
  useEffect(() => {
    if (iaFase === "analisando") {
      const t = setTimeout(() => setIa((s) => (s ? { ...s, fase: "vinculando" } : s)), 1800);
      return () => clearTimeout(t);
    }
    if (iaFase === "vinculando") {
      const t = setTimeout(() => {
        const novas = vincularNovasContas(usuarioAtual.nome, iaMedia ?? 1);
        setIa((s) => (s ? { ...s, fase: "pronto", novas } : s));
      }, 2200);
      return () => clearTimeout(t);
    }
    return;
    // vincularNovasContas troca de identidade a cada alteração do store; incluí-lo
    // reiniciaria o timer no meio da animação.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iaFase, iaMedia, usuarioAtual.nome]);

  const fecharIa = () => {
    iaAberta.current = false;
    setIa(null);
  };

  const handleDrop = (destino: StageId) => {
    setOverStage(null);
    const conta = contas.find((c) => c.id === dragId);
    setDragId(null);
    if (!conta || conta.stage === destino) return;

    const delta = stageIndex(destino) - stageIndex(conta.stage);
    if (Math.abs(delta) !== 1) {
      toast.error("Movimentação fora do fluxo padrão. Ação bloqueada.");
      return;
    }
    if (!podeAtuar(conta.stage) || !podeAtuar(destino)) {
      toast.error("Seu setor não possui permissão nesta etapa.");
      return;
    }
    if (delta === -1) {
      setJustificativa("");
      setRetorno({ conta, destino });
      return;
    }
    moverConta(conta.id, destino);
    toast.success(`${conta.id} movida para ${stageName(destino)}.`);
  };

  return (
    <AppShell
      title="Fluxo de Contas"
      sub="A conta anda uma etapa por vez; para devolver à etapa anterior, é preciso justificar."
    >
      <div className="flex flex-wrap items-center justify-center gap-2 border-b border-border bg-card px-4 py-3 md:px-6 [&>*]:min-w-[170px] [&>*]:flex-1">
        <div className="flex h-9 items-center justify-center gap-2 rounded-md border border-input px-3">
          <Switch
            id="apenas-minhas"
            checked={filtroAtivo}
            disabled={podeVerTodas}
            onCheckedChange={setApenasMinhas}
          />
          <Label htmlFor="apenas-minhas" className="cursor-pointer text-xs font-medium">
            Minhas contas
          </Label>
        </div>

        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className="h-9 w-full justify-between px-3 text-xs font-normal"
              aria-label="Filtrar por convênio"
            >
              {rotuloConvenios}
              <ChevronDown className="size-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-[240px] p-2">
            <div className="flex items-center justify-between px-1 pb-2">
              <span className="text-xs font-semibold">Convênios</span>
              {convenios.length > 0 && (
                <button
                  type="button"
                  onClick={() => setConvenios([])}
                  className="cursor-pointer text-xs text-muted-foreground underline-offset-2 hover:underline"
                >
                  Limpar
                </button>
              )}
            </div>
            <div className="space-y-0.5">
              {CONVENIOS.map((c) => {
                const marcado = convenios.includes(c);
                return (
                  <label
                    key={c}
                    className="flex cursor-pointer items-center gap-2 rounded px-1 py-1.5 text-xs hover:bg-secondary"
                  >
                    <Checkbox
                      checked={marcado}
                      onCheckedChange={() =>
                        setConvenios((prev) =>
                          marcado ? prev.filter((x) => x !== c) : [...prev, c],
                        )
                      }
                    />
                    {c}
                  </label>
                );
              })}
            </div>
          </PopoverContent>
        </Popover>

        {gruposCategoria.length > 0 && (
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className="h-9 w-full justify-between px-3 text-xs font-normal"
                aria-label="Filtrar por categoria"
              >
                {rotuloCategorias}
                <ChevronDown className="size-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent align="start" className="w-[240px] p-2">
              <div className="flex items-center justify-between px-1 pb-2">
                <span className="text-xs font-semibold">Categorias</span>
                {categorias.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCategoriasMarcadas([])}
                    className="cursor-pointer text-xs text-muted-foreground underline-offset-2 hover:underline"
                  >
                    Limpar
                  </button>
                )}
              </div>
              {gruposCategoria.map((g) => (
                <div key={g.convenio} className="mb-1">
                  <p className="px-1 pt-1 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase">
                    {g.convenio}
                  </p>
                  {g.categorias.map((cat) => {
                    const marcado = categorias.includes(cat);
                    return (
                      <label
                        key={cat}
                        className="flex cursor-pointer items-center gap-2 rounded px-1 py-1.5 text-xs hover:bg-secondary"
                      >
                        <Checkbox
                          checked={marcado}
                          onCheckedChange={() =>
                            setCategoriasMarcadas((prev) =>
                              marcado ? prev.filter((x) => x !== cat) : [...prev, cat],
                            )
                          }
                        />
                        {cat}
                      </label>
                    );
                  })}
                </div>
              ))}
            </PopoverContent>
          </Popover>
        )}

        <Select value={periodo} onValueChange={setPeriodo}>
          <SelectTrigger className="h-9 w-full text-xs" aria-label="Filtrar por período">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todos">Todo o período</SelectItem>
            <SelectItem value="7">Entrada nos últimos 7 dias</SelectItem>
            <SelectItem value="30">Entrada nos últimos 30 dias</SelectItem>
            <SelectItem value="90">Entrada nos últimos 90 dias</SelectItem>
          </SelectContent>
        </Select>

        <Button
          variant="outline"
          aria-pressed={apenasVermelhos}
          title="Prazo vencido"
          onClick={() => setApenasVermelhos((v) => !v)}
          className={`h-9 gap-1.5 px-3 text-xs font-normal ${
            apenasVermelhos
              ? "border-danger bg-danger-soft text-danger-foreground hover:bg-danger-soft"
              : ""
          }`}
        >
          <AlertTriangle className="size-3.5 text-danger" />
          Vencidas
          <span className="font-mono font-semibold">{totalVermelhos}</span>
        </Button>

        <Button
          variant="outline"
          aria-pressed={apenasAmarelos}
          title="Vencem em até 3 dias"
          onClick={() => setApenasAmarelos((v) => !v)}
          className={`h-9 gap-1.5 px-3 text-xs font-normal ${
            apenasAmarelos
              ? "border-warning bg-warning-soft text-warning-foreground hover:bg-warning-soft"
              : ""
          }`}
        >
          <AlertTriangle className="size-3.5 text-warning" />
          Próximas do prazo
          <span className="font-mono font-semibold">{totalAmarelos}</span>
        </Button>

        <Button
          variant="outline"
          aria-pressed={apenasHonorarios}
          onClick={() => setApenasHonorarios((v) => !v)}
          className={`h-9 gap-1.5 px-3 text-xs font-normal ${
            apenasHonorarios
              ? "border-honorario bg-honorario-soft text-honorario-foreground hover:bg-honorario-soft"
              : ""
          }`}
        >
          <Stethoscope className="size-3.5 text-honorario" />
          Honorários médicos
          <span className="font-mono font-semibold">{totalHonorarios}</span>
        </Button>

        <Button
          variant="outline"
          aria-pressed={apenasPendencias}
          title="Contas com alerta ou problema em aberto (ex.: Sem CID)"
          onClick={() => setApenasPendencias((v) => !v)}
          className={`h-9 gap-1.5 px-3 text-xs font-normal ${
            apenasPendencias
              ? "border-danger bg-danger-soft text-danger-foreground hover:bg-danger-soft"
              : ""
          }`}
        >
          <span className="size-2 rounded-full bg-danger" aria-hidden />
          Com pendência
          <span className="font-mono font-semibold">{totalPendencias}</span>
        </Button>

        {podeVincular && (
          <Button
            variant={selecionando ? "default" : "outline"}
            onClick={() => (selecionando ? encerrarSelecao() : setSelecionando(true))}
            className="h-9 gap-1.5 px-3 text-xs font-normal"
          >
            <CheckSquare className="size-3.5" />
            {selecionando ? "Cancelar seleção" : "Selecionar para vincular"}
          </Button>
        )}
      </div>

      {!selecionando && (
        <p className="fixed bottom-6 left-4 z-20 max-w-[calc(100vw-12rem)] truncate rounded-full border border-border bg-card px-3 py-1.5 text-xs text-muted-foreground shadow-sm md:left-64 md:max-w-[calc(100vw-28rem)]">
          Exibindo{" "}
          <span className="font-semibold text-foreground">
            {contasVisiveis.length} de {contas.length}
          </span>{" "}
          contas
          {filtroAtivo && ` sob responsabilidade de ${usuarioAtual.nome}`}
          {convenios.length > 0 && ` · ${convenios.join(", ")}`}
          {categorias.length > 0 && ` (${categorias.join(", ")})`}
          {apenasVermelhos && " · vencidas"}
          {apenasAmarelos && " · próximas do prazo"}
          {apenasHonorarios && " · só honorários médicos"}
          {apenasPendencias && " · com pendência"}
          {podeVerTodas && ` · perfil ${usuarioAtual.perfil}`}.
        </p>
      )}

      <TooltipProvider delayDuration={150}>
        <div className="flex gap-4 overflow-x-auto p-4 pb-20 md:p-6 md:pb-20">
          {STAGES.map((stage) => {
            const cards = contasVisiveis.filter((c) => c.stage === stage.id);
            const permitido = podeAtuar(stage.id);
            const coluna = (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setOverStage(stage.id);
                }}
                onDragLeave={() => setOverStage((s) => (s === stage.id ? null : s))}
                onDrop={() => handleDrop(stage.id)}
                className={`flex h-full min-w-[270px] flex-1 flex-col rounded-xl border p-3 transition-colors ${
                  permitido
                    ? "border-border bg-secondary/60"
                    : "border-dashed border-border bg-muted/70 opacity-60"
                } ${overStage === stage.id ? "border-stage-1 bg-secondary" : ""}`}
              >
                <header className="mb-3 flex items-center gap-2 px-1">
                  {selecionando && cards.length > 0 && (
                    <Checkbox
                      checked={
                        cards.every((c) => selecionadas.has(c.id))
                          ? true
                          : cards.some((c) => selecionadas.has(c.id))
                            ? "indeterminate"
                            : false
                      }
                      onCheckedChange={(v) =>
                        alternarSelecao(
                          cards.map((c) => c.id),
                          v === true,
                        )
                      }
                      aria-label={`Selecionar todas em ${stage.nome}`}
                    />
                  )}
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: stage.dot }}
                  />
                  <h2 className="flex-1 truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {stage.nome}
                  </h2>
                  {!permitido && <Lock className="size-3 text-muted-foreground" />}
                  <span className="text-xs font-medium text-muted-foreground">{cards.length}</span>
                </header>

                <div className="flex min-h-[420px] flex-col gap-3">
                  {cards.map((conta) => (
                    <ContaCard
                      key={conta.id}
                      conta={conta}
                      draggable={permitido}
                      selecionando={selecionando}
                      selecionada={selecionadas.has(conta.id)}
                      onClick={() =>
                        selecionando
                          ? alternarSelecao([conta.id], !selecionadas.has(conta.id))
                          : abrirConta(conta.id)
                      }
                      onDragStart={() => setDragId(conta.id)}
                    />
                  ))}
                  {cards.length === 0 && (
                    <p className="px-1 text-xs text-muted-foreground">
                      {filtrosAtivos
                        ? "Nenhuma conta nesta etapa com os filtros atuais."
                        : "Nenhuma conta nesta etapa."}
                    </p>
                  )}
                </div>
              </div>
            );

            return permitido ? (
              <div key={stage.id} className="flex min-w-[270px] flex-1">
                {coluna}
              </div>
            ) : (
              <Tooltip key={stage.id}>
                <TooltipTrigger asChild>{coluna}</TooltipTrigger>
                <TooltipContent>Seu setor não possui permissão nesta etapa</TooltipContent>
              </Tooltip>
            );
          })}
        </div>
      </TooltipProvider>

      {selecionando && (
        <div className="card-surface fixed bottom-6 left-1/2 z-30 flex w-[min(640px,calc(100vw-2rem))] -translate-x-1/2 flex-wrap items-center gap-3 px-4 py-3 md:ml-30">
          <p className="text-sm font-medium">
            {idsSelecionados.length === 0
              ? "Clique nos cards para selecionar"
              : `${idsSelecionados.length} ${idsSelecionados.length === 1 ? "conta selecionada" : "contas selecionadas"}`}
          </p>
          <Select value={responsavelLote} onValueChange={setResponsavelLote}>
            <SelectTrigger className="h-9 w-[220px] text-xs" aria-label="Responsável">
              <SelectValue placeholder="Escolha o responsável" />
            </SelectTrigger>
            <SelectContent>
              {usuarios
                .filter((u) => u.ativo)
                .map((u) => (
                  <SelectItem key={u.id} value={u.nome}>
                    {u.nome} — {u.perfil}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
          <div className="ml-auto flex gap-2">
            <Button variant="ghost" size="sm" onClick={encerrarSelecao} className="gap-1">
              <X className="size-3.5" /> Cancelar
            </Button>
            <Button
              size="sm"
              onClick={vincularLote}
              disabled={!responsavelLote || idsSelecionados.length === 0}
            >
              Vincular
            </Button>
          </div>
        </div>
      )}

      <AssistenteChat onAbrirConta={abrirConta} />

      <IaSugestaoDialog estado={ia} usuario={usuarioAtual.nome} onClose={fecharIa} />

      <Dialog open={!!retorno} onOpenChange={(o) => !o && setRetorno(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Justificativa obrigatória</DialogTitle>
            <DialogDescription>
              {retorno &&
                `A conta ${retorno.conta.id} retornará para "${stageName(retorno.destino)}". Informe o motivo do retorno.`}
            </DialogDescription>
          </DialogHeader>
          <Textarea
            rows={4}
            value={justificativa}
            onChange={(e) => setJustificativa(e.target.value)}
            placeholder="Descreva o motivo da devolução..."
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRetorno(null)}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                if (justificativa.trim().length < 5) {
                  toast.error("Informe uma justificativa com ao menos 5 caracteres.");
                  return;
                }
                if (retorno) {
                  moverConta(retorno.conta.id, retorno.destino, justificativa.trim());
                  toast.success(`${retorno.conta.id} retornada com justificativa registrada.`);
                }
                setRetorno(null);
              }}
            >
              Confirmar retorno
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
