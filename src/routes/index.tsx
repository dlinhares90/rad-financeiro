import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CalendarRange,
  CheckCircle2,
  ChevronRight,
  Clock,
  FilterX,
  Hourglass,
  Percent,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useAppStore } from "@/lib/app-store";
import { CONTAS_POS, REPASSES, situacaoRepasse } from "@/lib/pos-faturamento";
import {
  CONVENIOS,
  FATURADAS_MES,
  HOJE,
  HOSPITAIS,
  INDICADORES_CONVENIO,
  META_DIAS_ALTA_ENVIO,
  META_MES,
  STAGES,
  categoriasDe,
  dataAlta,
  dataEntrada,
  dataUltimaMov,
  diasDesde,
  diasParaPrazo,
  formatBRL,
  formatBRLCompacto,
  nivelPrazo,
  pendenciaConta,
  rotuloConvenio,
  situacaoPrazo,
  stageName,
  type Conta,
} from "@/lib/mock-data";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Visão geral — HMV Financeiro" },
      {
        name: "description",
        content:
          "Visão geral do ciclo da conta hospitalar: valor em esteira, prazos de envio, gargalos por etapa, convênios e prioridades do dia.",
      },
      { property: "og:title", content: "Visão geral — HMV Financeiro" },
    ],
  }),
  component: VisaoGeralPage,
});

/** Faixas de dias desde a alta (DNFB): quanto mais tempo, mais escura. */
const FAIXAS = [
  { id: "f1", nome: "Até 5 dias", ate: 5, cor: "var(--aging-1)" },
  { id: "f2", nome: "6 a 10 dias", ate: 10, cor: "var(--aging-2)" },
  { id: "f3", nome: "11 a 20 dias", ate: 20, cor: "var(--aging-3)" },
  { id: "f4", nome: "Mais de 20 dias", ate: Infinity, cor: "var(--aging-4)" },
] as const;

const faixaDe = (dias: number) => FAIXAS.find((f) => dias <= f.ate)!;

const soma = (cs: Conta[]) => cs.reduce((s, c) => s + c.valor, 0);
const media = (ns: number[]) => (ns.length ? ns.reduce((a, b) => a + b, 0) / ns.length : 0);
const fmtDias = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
const fmtPct = (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

const DIAS_SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];

function VisaoGeralPage() {
  const { contas, abrirConta } = useAppStore();
  const navigate = useNavigate();

  const [unidade, setUnidade] = useState("todos");
  const [convenio, setConvenio] = useState("todos");
  const [categoria, setCategoria] = useState("todos");
  const [tipo, setTipo] = useState("todos");
  const [periodo, setPeriodo] = useState("todos");
  const categorias = categoriasDe(convenio);
  const filtrosAtivos =
    unidade !== "todos" ||
    convenio !== "todos" ||
    categoria !== "todos" ||
    tipo !== "todos" ||
    periodo !== "todos";

  const limparFiltros = () => {
    setUnidade("todos");
    setConvenio("todos");
    setCategoria("todos");
    setTipo("todos");
    setPeriodo("todos");
  };

  const filtradas = useMemo(() => {
    const limite =
      periodo === "todos" ? null : new Date(HOJE.getTime() - (Number(periodo) - 1) * 86400000);
    return contas.filter(
      (c) =>
        (unidade === "todos" || c.hospital === unidade) &&
        (convenio === "todos" || c.convenio === convenio) &&
        (categoria === "todos" || c.categoria === categoria) &&
        (tipo === "todos" || c.tipo === tipo) &&
        (!limite || dataEntrada(c) >= limite),
    );
  }, [contas, unidade, convenio, categoria, tipo, periodo]);

  // ---------- KPIs ----------
  const valorEsteira = soma(filtradas);
  const vencidas = filtradas.filter((c) => nivelPrazo(c) === "vencido");
  const proximas = filtradas.filter((c) => nivelPrazo(c) === "proximo");
  const valorRisco = soma(vencidas) + soma(proximas);
  const diasAltaMedio = media(filtradas.map((c) => diasDesde(dataAlta(c))));

  const diasNoMes = new Date(HOJE.getFullYear(), HOJE.getMonth() + 1, 0).getDate();
  const ritmoEsperado = (HOJE.getDate() / diasNoMes) * 100;
  const pctMeta = (FATURADAS_MES / META_MES) * 100;

  // Glosa ponderada pelo valor em esteira de cada convênio.
  const glosaPonderada =
    valorEsteira > 0
      ? filtradas.reduce(
          (s, c) => s + c.valor * (INDICADORES_CONVENIO[c.convenio]?.glosa ?? 0),
          0,
        ) / valorEsteira
      : 0;
  const recuperacaoPonderada =
    valorEsteira > 0
      ? filtradas.reduce(
          (s, c) => s + c.valor * (INDICADORES_CONVENIO[c.convenio]?.recuperado ?? 0),
          0,
        ) / valorEsteira
      : 0;

  // ---------- Esteira por etapa ----------
  const etapas = STAGES.map((s) => {
    const cs = filtradas.filter((c) => c.stage === s.id);
    return {
      ...s,
      qtd: cs.length,
      valor: soma(cs),
      tempoMedio: media(cs.map((c) => diasDesde(dataUltimaMov(c)))),
      vencidas: cs.filter((c) => nivelPrazo(c) === "vencido").length,
    };
  });
  const gargalo = etapas
    .filter((e) => e.qtd > 0)
    .reduce<(typeof etapas)[number] | null>(
      (pior, e) => (!pior || e.tempoMedio > pior.tempoMedio ? e : pior),
      null,
    );

  const aging = STAGES.map((s) => {
    const linha: Record<string, number | string> = { etapa: s.curto };
    for (const f of FAIXAS) linha[f.id] = 0;
    for (const c of filtradas.filter((x) => x.stage === s.id)) {
      const f = faixaDe(diasDesde(dataAlta(c)));
      linha[f.id] = (linha[f.id] as number) + 1;
    }
    return linha;
  });

  // ---------- Agenda de prazos (próximos 7 dias) ----------
  const agenda = Array.from({ length: 7 }, (_, i) => {
    const cs = filtradas.filter((c) => diasParaPrazo(c) === i);
    const d = new Date(HOJE.getTime() + i * 86400000);
    const rotulo =
      i === 0
        ? "Hoje"
        : i === 1
          ? "Amanhã"
          : `${DIAS_SEMANA[d.getDay()]} ${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
    return { rotulo, qtd: cs.length, valor: soma(cs) };
  });
  const maxAgenda = Math.max(1, ...agenda.map((a) => a.valor));

  // ---------- Convênios ----------
  const porConvenio = CONVENIOS.map((nome) => {
    const cs = filtradas.filter((c) => c.convenio === nome);
    return {
      nome,
      qtd: cs.length,
      valor: soma(cs),
      vencidas: cs.filter((c) => nivelPrazo(c) === "vencido").length,
      diasAlta: media(cs.map((c) => diasDesde(dataAlta(c)))),
      ind: INDICADORES_CONVENIO[nome],
    };
  })
    .filter((x) => x.qtd > 0)
    .sort((a, b) => b.valor - a.valor);

  // ---------- Pendências ----------
  const pendencias = Object.entries(
    filtradas.reduce<Record<string, { qtd: number; valor: number }>>((acc, c) => {
      const p = pendenciaConta(c) ?? (c.anexos.length === 0 ? "Sem documentação" : undefined);
      if (!p) return acc;
      acc[p] ??= { qtd: 0, valor: 0 };
      acc[p].qtd += 1;
      acc[p].valor += c.valor;
      return acc;
    }, {}),
  )
    .map(([motivo, v]) => ({ motivo, ...v }))
    .sort((a, b) => b.qtd - a.qtd || b.valor - a.valor);

  // ---------- Depois do envio (mock do pós-faturamento) ----------
  const pos = {
    aguardando: CONTAS_POS.filter((c) => c.etapa === "enviada").reduce(
      (t, c) => t + c.valorApresentado,
      0,
    ),
    glosasATratar: CONTAS_POS.filter((c) => c.situacaoGlosa === "a-tratar").length,
    valorATratar: CONTAS_POS.filter((c) => c.situacaoGlosa === "a-tratar").reduce(
      (t, c) => t + c.valorGlosado,
      0,
    ),
    emRecurso: CONTAS_POS.filter((c) => c.situacaoGlosa === "em-recurso").length,
    repassesBloqueados: REPASSES.filter((r) => situacaoRepasse(r) === "bloqueado").length,
  };

  // ---------- Prioridades ----------
  const prioridades = [...vencidas, ...proximas]
    .sort((a, b) => diasParaPrazo(a) - diasParaPrazo(b) || b.valor - a.valor)
    .slice(0, 8);

  const qtdFiltros = [unidade, convenio, categoria, tipo, periodo].filter(
    (v) => v !== "todos",
  ).length;

  return (
    <AppShell
      title="Visão geral"
      sub={
        <>
          O que está parado na esteira, o que vence primeiro e onde a conta trava.{" "}
          <span className="text-foreground">
            {filtradas.length} contas somando {formatBRL(valorEsteira)}
          </span>
          {vencidas.length > 0 && (
            <span className="font-medium text-bad">
              {" "}
              · {vencidas.length} fora do prazo de envio
            </span>
          )}
        </>
      }
    >
      <div className="space-y-6 p-4 md:p-6">
        {/* Filtros: uma linha, acima de tudo que eles afetam */}
        <div
          className="flex flex-wrap items-center gap-2 rounded-xl border bg-card/60 p-2"
          role="group"
          aria-label="Filtros"
        >
          <label className="flex items-center gap-2">
            <CalendarRange className="size-4 text-muted-foreground" aria-hidden="true" />
            <span className="sr-only">Entrada na esteira</span>
            <select className={sel} value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
              <option value="todos">Qualquer data de entrada</option>
              <option value="7">Entraram nos últimos 7 dias</option>
              <option value="30">Entraram nos últimos 30 dias</option>
              <option value="90">Entraram nos últimos 90 dias</option>
            </select>
          </label>
          <label className="min-w-0">
            <span className="sr-only">Unidade</span>
            <select
              className={`${sel} max-w-60`}
              value={unidade}
              onChange={(e) => setUnidade(e.target.value)}
            >
              <option value="todos">Todas as unidades</option>
              {HOSPITAIS.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0">
            <span className="sr-only">Convênio</span>
            <select
              className={`${sel} max-w-52`}
              value={convenio}
              onChange={(e) => {
                setConvenio(e.target.value);
                setCategoria("todos");
              }}
            >
              <option value="todos">Todos os convênios</option>
              {CONVENIOS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
          {categorias.length > 0 && (
            <Segmento
              nome="Categoria do convênio"
              valor={categoria}
              mudar={setCategoria}
              opcoes={[["todos", "Todas"], ...categorias.map((c): [string, string] => [c, c])]}
            />
          )}
          <Segmento
            nome="Tipo de conta"
            valor={tipo}
            mudar={setTipo}
            opcoes={[
              ["todos", "Todas"],
              ["Conta hospitalar", "Hospitalar"],
              ["Honorários médicos", "Honorários"],
            ]}
          />
          {filtrosAtivos && (
            <Button variant="ghost" size="sm" className="ml-auto" onClick={limparFiltros}>
              <FilterX className="size-4" aria-hidden="true" />
              Limpar ({qtdFiltros})
            </Button>
          )}
        </div>

        <h2 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
          Situação agora · {filtradas.length} contas no filtro
        </h2>
        {/* KPIs */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <Kpi icon={Wallet} label="Valor em esteira">
            <p className="valor text-3xl font-medium tabular-nums">
              {formatBRLCompacto(valorEsteira)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {filtradas.length} contas ainda não enviadas ao convênio
            </p>
          </Kpi>

          <Kpi
            icon={AlertTriangle}
            label="Receita em risco de prazo"
            tom={vencidas.length > 0 ? "danger" : proximas.length > 0 ? "warning" : undefined}
          >
            <p className="valor text-3xl font-medium tabular-nums">
              {formatBRLCompacto(valorRisco)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              <span className="font-medium text-danger-foreground">{vencidas.length} vencidas</span>
              {" · "}
              <span className="font-medium text-warning-foreground">
                {proximas.length} vencem em até 3 dias
              </span>
            </p>
          </Kpi>

          <Kpi
            icon={Hourglass}
            label="Dias desde a alta (média)"
            tom={diasAltaMedio > META_DIAS_ALTA_ENVIO ? "warning" : undefined}
          >
            <p className="valor text-3xl font-medium tabular-nums">
              {fmtDias(diasAltaMedio)}
              <span className="ml-1 text-base font-normal text-muted-foreground">dias</span>
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Meta: enviar em até {META_DIAS_ALTA_ENVIO} dias após a alta
            </p>
          </Kpi>

          <Kpi icon={TrendingUp} label="Contas faturadas no mês">
            <p className="valor text-3xl font-medium tabular-nums">
              {FATURADAS_MES.toLocaleString("pt-BR")}
              <span className="text-base font-normal text-muted-foreground">
                /{META_MES.toLocaleString("pt-BR")}
              </span>
            </p>
            <div className="relative mt-2">
              <Progress value={pctMeta} className="h-2" aria-label="Meta do mês" />
              <span
                className="absolute -top-1 h-4 w-0.5 rounded bg-foreground/60"
                style={{ left: `${ritmoEsperado}%` }}
                title={`Ritmo esperado para hoje: ${Math.round(ritmoEsperado)}%`}
              />
            </div>
            <p className="mt-1.5 text-xs text-muted-foreground">
              {Math.round(pctMeta)}% da meta · esperado hoje {Math.round(ritmoEsperado)}%
            </p>
          </Kpi>

          <Kpi icon={Percent} label="Glosa inicial estimada">
            <p className="valor text-3xl font-medium tabular-nums">{fmtPct(glosaPonderada)}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              ≈ {formatBRLCompacto((valorEsteira * glosaPonderada) / 100)} · recuperação média{" "}
              {Math.round(recuperacaoPonderada)}%
            </p>
          </Kpi>
        </div>

        {/* Esteira agora */}
        <section className="rounded-xl border bg-card p-5 md:p-6">
          <CabecalhoSecao
            titulo="Esteira agora"
            descricao="Contas por etapa, tempo médio parado na etapa atual e vencidas"
            acao={
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => navigate({ to: "/fluxo-de-contas" })}
              >
                Abrir fluxo de contas <ArrowRight className="size-3.5" />
              </Button>
            }
          />
          <ol className="mt-4 grid grid-cols-2 gap-2 lg:grid-cols-5">
            {etapas.map((e, i) => {
              const ehGargalo = gargalo?.id === e.id && etapas.filter((x) => x.qtd > 0).length > 1;
              return (
                <li key={e.id} className="relative">
                  <button
                    type="button"
                    onClick={() => navigate({ to: "/fluxo-de-contas" })}
                    className={`h-full w-full rounded-lg border bg-card p-3 text-left transition-colors hover:bg-accent ${
                      ehGargalo ? "border-warning ring-1 ring-warning/40" : "border-border"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ background: e.dot }}
                      />
                      <span className="truncate text-xs font-medium uppercase tracking-wide text-muted-foreground">
                        {i + 1}. {e.curto}
                      </span>
                    </div>
                    <p className="mt-2 font-mono text-2xl font-medium">{e.qtd}</p>
                    <p className="text-xs text-muted-foreground">{formatBRLCompacto(e.valor)}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                      <span className="inline-flex items-center gap-1 text-muted-foreground">
                        <Clock className="size-3" /> {fmtDias(e.tempoMedio)} d na etapa
                      </span>
                      {e.vencidas > 0 && (
                        <span className="inline-flex items-center gap-1 font-medium text-danger-foreground">
                          <AlertTriangle className="size-3" /> {e.vencidas} vencida
                          {e.vencidas > 1 ? "s" : ""}
                        </span>
                      )}
                    </div>
                    {ehGargalo && (
                      <span className="mt-2 inline-flex items-center gap-1 rounded bg-warning-soft px-1.5 py-0.5 text-[11px] font-medium text-warning-foreground">
                        <Hourglass className="size-3" /> Gargalo: maior tempo parado
                      </span>
                    )}
                  </button>
                  {i < etapas.length - 1 && (
                    <ChevronRight
                      aria-hidden
                      className="absolute -right-2.5 top-1/2 hidden size-4 -translate-y-1/2 text-muted-foreground lg:block"
                    />
                  )}
                </li>
              );
            })}
          </ol>
        </section>

        {/* Depois do envio: ponte para o pós-faturamento (glosa e repasse) */}
        <section className="rounded-xl border bg-card p-5 md:p-6">
          <CabecalhoSecao
            titulo="Depois do envio"
            descricao="Retorno do convênio, glosas e repasse ao médico"
            acao={
              <Button
                variant="outline"
                size="sm"
                className="h-8 text-xs"
                onClick={() => navigate({ to: "/pos-faturamento" })}
              >
                Abrir pós-faturamento <ArrowRight className="size-3.5" />
              </Button>
            }
          />
          <dl className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
            <ResumoPos rotulo="Aguardando retorno" valor={formatBRLCompacto(pos.aguardando)} />
            <ResumoPos
              rotulo="Glosas a tratar"
              valor={`${pos.glosasATratar} · ${formatBRLCompacto(pos.valorATratar)}`}
              tom={pos.glosasATratar > 0 ? "text-bad" : undefined}
            />
            <ResumoPos rotulo="Em recurso" valor={`${pos.emRecurso} contas`} />
            <ResumoPos
              rotulo="Repasse bloqueado sem NF"
              valor={`${pos.repassesBloqueados} médicos`}
              tom={pos.repassesBloqueados > 0 ? "text-warn" : undefined}
            />
          </dl>
        </section>

        {/* Aging + agenda de prazos */}
        <div className="grid gap-4 lg:grid-cols-3">
          <section className="rounded-xl border bg-card p-5 md:p-6 lg:col-span-2">
            <CabecalhoSecao
              titulo="Contas por etapa e dias desde a alta"
              descricao="Quanto mais escuro, mais tempo a conta está sem ser enviada ao convênio"
            />
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1" aria-label="Legenda">
              {FAIXAS.map((f) => (
                <span
                  key={f.id}
                  className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
                >
                  <span className="size-2.5 rounded-sm" style={{ background: f.cor }} />
                  {f.nome}
                </span>
              ))}
            </div>
            <div className="mt-2 h-[230px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={aging}
                  layout="vertical"
                  margin={{ left: 8, right: 16, top: 4, bottom: 0 }}
                >
                  <CartesianGrid horizontal={false} stroke="var(--border)" />
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="etapa"
                    width={118}
                    tick={{ fontSize: 11 }}
                    stroke="var(--muted-foreground)"
                    axisLine={false}
                    tickLine={false}
                  />
                  <RTooltip cursor={{ fill: "var(--muted)" }} content={<TooltipAging />} />
                  {FAIXAS.map((f, i) => (
                    <Bar
                      key={f.id}
                      dataKey={f.id}
                      name={f.nome}
                      stackId="a"
                      fill={f.cor}
                      stroke="var(--card)"
                      strokeWidth={2}
                      barSize={18}
                      radius={i === FAIXAS.length - 1 ? [0, 4, 4, 0] : 0}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="rounded-xl border bg-card p-5 md:p-6">
            <CabecalhoSecao
              titulo="Prazos de envio"
              descricao="Próximos 7 dias"
              icone={CalendarClock}
            />
            {vencidas.length > 0 && (
              <div className="mt-3 flex items-center justify-between rounded-md bg-danger-soft px-3 py-2 text-sm">
                <span className="inline-flex items-center gap-1.5 font-medium text-danger-foreground">
                  <AlertTriangle className="size-4" /> Já vencidas
                </span>
                <span className="font-mono text-danger-foreground">
                  {vencidas.length} · {formatBRLCompacto(soma(vencidas))}
                </span>
              </div>
            )}
            <ul className="mt-3 space-y-2.5">
              {agenda.map((a, i) => (
                <li
                  key={a.rotulo}
                  className="grid grid-cols-[80px_1fr_auto] items-center gap-3 text-sm"
                >
                  <span className={i <= 3 && a.qtd > 0 ? "font-medium" : "text-muted-foreground"}>
                    {a.rotulo}
                  </span>
                  <span className="h-2 overflow-hidden rounded-full bg-muted">
                    <span
                      className="block h-full rounded-full"
                      style={{
                        width: `${(a.valor / maxAgenda) * 100}%`,
                        background: i <= 3 ? "var(--warning)" : "var(--aging-2)",
                      }}
                    />
                  </span>
                  <span className="w-[112px] text-right font-mono text-xs text-muted-foreground">
                    {a.qtd > 0 ? `${a.qtd} · ${formatBRLCompacto(a.valor)}` : "—"}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* Convênios + pendências */}
        <div className="grid gap-4 lg:grid-cols-3">
          <section className="rounded-xl border bg-card p-5 md:p-6 lg:col-span-2">
            <CabecalhoSecao
              titulo="Convênios"
              descricao="Clique numa linha para filtrar a página pelo convênio"
            />
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b text-left text-xs text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Convênio</th>
                    <th className="py-2 pr-3 text-right font-medium">Contas</th>
                    <th className="py-2 pr-3 font-medium">Valor em esteira</th>
                    <th className="py-2 pr-3 text-right font-medium">Vencidas</th>
                    <th className="py-2 pr-3 text-right font-medium">Dias desde alta</th>
                    <th className="py-2 pr-3 text-right font-medium">Glosa inicial</th>
                    <th className="py-2 text-right font-medium">Prazo de envio</th>
                  </tr>
                </thead>
                <tbody>
                  {porConvenio.map((x) => (
                    <tr
                      key={x.nome}
                      className="cursor-pointer border-b last:border-0 hover:bg-accent/60"
                      onClick={() => {
                        setConvenio(x.nome);
                        setCategoria("todos");
                      }}
                    >
                      <td className="py-2 pr-3 font-medium">{x.nome}</td>
                      <td className="py-2 pr-3 text-right font-mono">{x.qtd}</td>
                      <td className="py-2 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
                            <span
                              className="block h-full rounded-full bg-[var(--aging-3)]"
                              style={{
                                width: `${(x.valor / (porConvenio[0]?.valor || 1)) * 100}%`,
                              }}
                            />
                          </span>
                          <span className="whitespace-nowrap font-mono text-xs">
                            {formatBRLCompacto(x.valor)}
                          </span>
                        </div>
                      </td>
                      <td
                        className={`py-2 pr-3 text-right font-mono ${x.vencidas > 0 ? "font-medium text-danger-foreground" : "text-muted-foreground"}`}
                      >
                        {x.vencidas}
                      </td>
                      <td
                        className={`py-2 pr-3 text-right font-mono ${x.diasAlta > META_DIAS_ALTA_ENVIO ? "text-warning-foreground" : ""}`}
                      >
                        {fmtDias(x.diasAlta)}
                      </td>
                      <td className="py-2 pr-3 text-right font-mono">
                        {x.ind ? fmtPct(x.ind.glosa) : "—"}
                      </td>
                      <td className="py-2 text-right font-mono text-muted-foreground">
                        {x.ind ? `${x.ind.prazoEnvio} d` : "—"}
                      </td>
                    </tr>
                  ))}
                  {porConvenio.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-6 text-center text-muted-foreground">
                        Nenhuma conta com esses filtros.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-xl border bg-card p-5 md:p-6">
            <CabecalhoSecao
              titulo="Pendências que travam a conta"
              descricao="Motivo principal de cada conta pendente"
            />
            <ul className="mt-4 space-y-3">
              {pendencias.map((p) => (
                <li key={p.motivo} title={`${p.qtd} contas · ${formatBRL(p.valor)}`}>
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span>{p.motivo}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {p.qtd} · {formatBRLCompacto(p.valor)}
                    </span>
                  </div>
                  <span className="mt-1 block h-2 overflow-hidden rounded-full bg-muted">
                    <span
                      className="block h-full rounded-full bg-[var(--aging-2)]"
                      style={{ width: `${(p.qtd / (pendencias[0]?.qtd || 1)) * 100}%` }}
                    />
                  </span>
                </li>
              ))}
              {pendencias.length === 0 && (
                <li className="py-6 text-center text-sm text-muted-foreground">Sem pendências.</li>
              )}
            </ul>
          </section>
        </div>

        {/* Prioridades: lista de trabalho no padrão da fila do Jornada */}
        <section className="rounded-xl border bg-card p-5 md:p-6">
          <CabecalhoSecao
            titulo="Prioridades"
            descricao="Contas vencidas e as que vencem em até 3 dias, em ordem de prazo e valor. Comece por cima."
            acao={
              <button
                type="button"
                onClick={() => navigate({ to: "/fluxo-de-contas" })}
                className="inline-flex shrink-0 items-center gap-1 text-sm text-primary hover:underline"
              >
                Ver esteira <ArrowRight className="size-4" aria-hidden="true" />
              </button>
            }
          />
          {prioridades.length === 0 ? (
            <div className="mt-4 flex items-center gap-3 rounded-lg bg-ok-bg px-4 py-6 text-sm text-ok">
              <CheckCircle2 className="size-5" aria-hidden="true" />
              Nenhuma conta vencida ou perto de vencer com esses filtros.
            </div>
          ) : (
            <ol className="mt-3 divide-y">
              {prioridades.map((c) => {
                const vencida = nivelPrazo(c) === "vencido";
                const pend = pendenciaConta(c);
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => abrirConta(c.id)}
                      className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-3 text-left hover:bg-accent/50"
                    >
                      <span
                        className={`h-10 w-1 rounded-full ${vencida ? "bg-bad" : "bg-destaque"}`}
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium">
                          {c.tipo === "Honorários médicos" ? c.medico : c.paciente}{" "}
                          <span className="font-normal text-muted-foreground">
                            · {c.tipo === "Honorários médicos" ? "honorários" : stageName(c.stage)}
                          </span>
                        </span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {c.id} · {rotuloConvenio(c)} · {c.hospital}
                          {pend ? ` · pendência: ${pend}` : ""}
                        </span>
                      </span>
                      <span className="flex flex-col items-end gap-1">
                        <span
                          className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            vencida ? "bg-bad-bg text-bad" : "bg-warn-bg text-warn"
                          }`}
                        >
                          {situacaoPrazo(c)}
                        </span>
                        <span className="text-xs tabular-nums text-muted-foreground">
                          {formatBRL(c.valor)}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>
    </AppShell>
  );
}

function Kpi({
  icon: Icon,
  label,
  tom,
  children,
}: {
  icon: typeof Wallet;
  label: string;
  tom?: "danger" | "warning" | undefined;
  children: ReactNode;
}) {
  // Mesmo cartão do Jornada: o tom pinta ícone e número; o vermelho também tinge o fundo.
  const casca =
    tom === "danger"
      ? "border-bad/40 bg-bad-bg/40 [&_.valor]:text-bad"
      : tom === "warning"
        ? "[&_.valor]:text-warn"
        : "";
  const corIcone = tom === "danger" ? "text-bad" : tom === "warning" ? "text-warn" : "";
  return (
    <div className={`h-full rounded-xl border bg-card p-4 ${casca}`}>
      <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <Icon className={`size-4 ${corIcone}`} aria-hidden="true" />
        {label}
      </p>
      <div className="mt-1">{children}</div>
    </div>
  );
}

const sel =
  "h-9 min-w-0 rounded-md border border-input bg-card px-2.5 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50";

function Segmento({
  nome,
  valor,
  opcoes,
  mudar,
}: {
  nome: string;
  valor: string;
  opcoes: [string, string][];
  mudar: (v: string) => void;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={nome}
      className="inline-flex h-9 rounded-md border bg-card p-0.5"
    >
      {opcoes.map(([v, r]) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={valor === v}
          onClick={() => mudar(v)}
          className={`rounded px-2.5 text-sm transition-colors ${
            valor === v
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:bg-accent"
          }`}
        >
          {r}
        </button>
      ))}
    </div>
  );
}

function CabecalhoSecao({
  titulo,
  descricao,
  acao,
  icone: Icone,
}: {
  titulo: string;
  descricao?: string;
  acao?: ReactNode;
  icone?: typeof Wallet;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h3 className="flex items-center gap-2 text-base font-medium">
          {Icone && <Icone className="size-4 text-muted-foreground" />}
          {titulo}
        </h3>
        {descricao && <p className="mt-1 text-sm text-muted-foreground">{descricao}</p>}
      </div>
      {acao}
    </div>
  );
}

function TooltipAging({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { dataKey?: string | number; value?: number; name?: string }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  const total = payload.reduce((s, p) => s + (p.value ?? 0), 0);
  return (
    <div className="rounded-md border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="mb-1 font-medium">
        {label} · {total} conta{total === 1 ? "" : "s"}
      </p>
      {FAIXAS.map((f) => {
        const v = payload.find((p) => p.dataKey === f.id)?.value ?? 0;
        return (
          <p key={f.id} className="flex items-center gap-2 text-muted-foreground">
            <span className="size-2 rounded-sm" style={{ background: f.cor }} />
            <span className="flex-1">{f.nome}</span>
            <span className="font-mono text-foreground">{v}</span>
          </p>
        );
      })}
    </div>
  );
}

function ResumoPos({
  rotulo,
  valor,
  tom,
}: {
  rotulo: string;
  valor: string;
  tom?: string | undefined;
}) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{rotulo}</dt>
      <dd className={`mt-1 text-xl font-medium tabular-nums ${tom ?? ""}`}>{valor}</dd>
    </div>
  );
}
