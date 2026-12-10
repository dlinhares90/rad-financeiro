import { CONVENIOS, diasParaPrazo, formatBRL, situacaoPrazo, type Conta } from "./mock-data";

/**
 * Regras de alerta da instituição, definidas pelo Administrador no menu Gestão de
 * Alertas. Valem para todos: cada usuário é notificado no sino sobre as contas sob
 * sua responsabilidade, e administradores sobre a esteira inteira.
 */

export type TipoRegra = "sem-anexo" | "valor-convenio" | "prazo";

/** "conta": cada conta acima do limite; "total": soma das contas do convênio. */
export type ModoValor = "conta" | "total";

export type RegraAlerta = {
  id: string;
  nome: string;
  tipo: TipoRegra;
  ativa: boolean;
  /** Convênio observado, ou "todos". Vale para qualquer tipo de regra. */
  convenio: string;
  /** Categoria do convênio (SUS e Unimed), ou "todas". */
  categoria: string;
  valorLimite: number;
  modoValor: ModoValor;
  /** prazo: com quantos dias de antecedência avisar. */
  diasAntes: number;
};

export type Disparo = {
  /** Identifica o disparo entre avaliações, para notificar uma vez só. */
  chave: string;
  titulo: string;
  descricao: string;
  contas: Conta[];
};

export const TIPOS_REGRA: { tipo: TipoRegra; nome: string; descricao: string }[] = [
  {
    tipo: "prazo",
    nome: "Prazo de vencimento",
    descricao: "Avisa quando faltar a quantidade de dias escolhida para a conta vencer.",
  },
  {
    tipo: "sem-anexo",
    nome: "Contas sem anexo",
    descricao: "Avisa quando uma conta não tem nenhum documento anexado.",
  },
  {
    tipo: "valor-convenio",
    nome: "Valor por convênio",
    descricao: "Avisa quando contas de um convênio passam do valor definido.",
  },
];

export const nomeTipoRegra = (t: TipoRegra) => TIPOS_REGRA.find((x) => x.tipo === t)?.nome ?? t;

export const novaRegra = (): RegraAlerta => ({
  id: "",
  nome: "",
  tipo: "prazo",
  ativa: true,
  convenio: "todos",
  categoria: "todas",
  valorLimite: 15000,
  modoValor: "conta",
  diasAntes: 5,
});

/** Frase que resume a condição da regra, usada na lista e na pré-visualização. */
export function descreverRegra(r: RegraAlerta) {
  const alcance = "cada responsável sobre as próprias contas";
  const conv =
    r.convenio === "todos"
      ? "qualquer convênio"
      : `${r.convenio}${r.categoria === "todas" ? "" : ` (${r.categoria})`}`;
  const doConvenio = r.convenio === "todos" ? "" : ` do convênio ${conv}`;
  switch (r.tipo) {
    case "prazo":
      return `Avisar ${r.diasAntes} ${r.diasAntes === 1 ? "dia" : "dias"} antes do vencimento das contas${doConvenio} — ${alcance}.`;
    case "sem-anexo":
      return `Avisar contas${doConvenio} sem nenhum anexo — ${alcance}.`;
    case "valor-convenio": {
      return r.modoValor === "conta"
        ? `Avisar contas de ${conv} com valor a partir de ${formatBRL(r.valorLimite)} — ${alcance}.`
        : `Avisar quando a soma das contas de ${conv} passar de ${formatBRL(r.valorLimite)} — ${alcance}.`;
    }
  }
}

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

/**
 * Disparos da regra. Com `responsavel`, só as contas dessa pessoa (o que ela recebe
 * no sino); sem ele, a esteira inteira (visão do Administrador).
 */
export function avaliarRegra(regra: RegraAlerta, contas: Conta[], responsavel?: string): Disparo[] {
  const base = contas.filter(
    (c) =>
      (!responsavel || c.assistente === responsavel) &&
      (regra.convenio === "todos" || c.convenio === regra.convenio) &&
      (regra.categoria === "todas" || c.categoria === regra.categoria),
  );

  switch (regra.tipo) {
    case "prazo":
      return base
        .filter((c) => diasParaPrazo(c) <= regra.diasAntes)
        .sort((a, b) => diasParaPrazo(a) - diasParaPrazo(b))
        .map((c) => ({
          chave: `${regra.id}:${c.id}`,
          titulo: `${c.id} — ${situacaoPrazo(c)}`,
          descricao: `Prazo ${c.prazo} · ${c.convenio} · ${formatBRL(c.valor)}`,
          contas: [c],
        }));

    case "sem-anexo":
      return base
        .filter((c) => c.anexos.length === 0)
        .map((c) => ({
          chave: `${regra.id}:${c.id}`,
          titulo: `${c.id} — conta sem anexo`,
          descricao: `${c.paciente} · ${c.convenio} · responsável ${c.assistente}`,
          contas: [c],
        }));

    case "valor-convenio": {
      const doConvenio = (conv: string) => base.filter((c) => c.convenio === conv);
      const convenios = regra.convenio === "todos" ? CONVENIOS : [regra.convenio];

      if (regra.modoValor === "conta") {
        return convenios
          .flatMap(doConvenio)
          .filter((c) => c.valor >= regra.valorLimite)
          .sort((a, b) => b.valor - a.valor)
          .map((c) => ({
            chave: `${regra.id}:${c.id}`,
            titulo: `${c.id} — ${c.convenio} acima do limite`,
            descricao: `${formatBRL(c.valor)} (limite ${formatBRL(regra.valorLimite)}) · ${c.paciente}`,
            contas: [c],
          }));
      }

      return convenios.flatMap((conv) => {
        const lista = doConvenio(conv);
        const total = lista.reduce((s, c) => s + c.valor, 0);
        if (lista.length === 0 || total < regra.valorLimite) return [];
        return [
          {
            chave: `${regra.id}:total:${conv}`,
            titulo: `${conv} — soma acima do limite`,
            descricao: `${plural(lista.length, "conta soma", "contas somam")} ${formatBRL(total)} (limite ${formatBRL(regra.valorLimite)})`,
            contas: lista,
          },
        ];
      });
    }
  }
}

export const REGRAS_INICIAIS: RegraAlerta[] = [
  {
    ...novaRegra(),
    id: "r1",
    nome: "Prazo de vencimento — 3 dias",
    tipo: "prazo",
    diasAntes: 3,
  },
  {
    ...novaRegra(),
    id: "r2",
    nome: "Contas sem documentação",
    tipo: "sem-anexo",
  },
  {
    ...novaRegra(),
    id: "r3",
    nome: "Unimed acima de R$ 15 mil",
    tipo: "valor-convenio",
    convenio: "Unimed",
    valorLimite: 15000,
    modoValor: "conta",
  },
];
